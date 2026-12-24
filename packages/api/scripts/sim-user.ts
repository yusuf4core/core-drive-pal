// A throwaway member for simulator runs: seeded like Jake (two weeks of logs, an active plan), with a generated
// password, so a run never needs the shared demo password. The sign-in details go to apps/mobile/.env.sim-user
// (git-ignored), never to the console.
//
// Usage: bun run test:sim-user            creates a new member and replaces the previous one
//        bun run test:sim-user -- --two    creates two, Jake and Sam, for Squad
//        bun run test:sim-user -- --three  creates three, Jake, Sam and Alex, all friends, for groups and chats
//        bun run test:sim-user -- --delete removes every member this script made
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "./not-live";
import { createClient } from "@supabase/supabase-js";
import { writeFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { createFourCoreClient, syncGame } from "../src/index";
import { PHOTO_BUCKET } from "../src/progress";
import { env } from "./management";
import { seedMember } from "./seed-member";
import { TEST_DATA } from "@4core/core/moderation";

// The test project runner sets SIM_USER_FILE, so its members never replace the ones made for another back end.
const CREDENTIALS = resolve(import.meta.dir, "../../..", process.env["SIM_USER_FILE"] ?? "apps/mobile/.env.sim-user");
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

async function removeSimUsers(): Promise<number> {
  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    for (const u of data.users) if (u.user_metadata?.["sim_user"] === true) ids.push(u.id);
    if (data.users.length < 200) break;
  }
  for (const id of ids) {
    // Photos first: storage objects do not cascade from auth.users.
    for (const bucket of [PHOTO_BUCKET, "post-photos"]) {
      const { data: files, error } = await admin.storage.from(bucket).list(id, { limit: 1000 });
      if (error) throw error;
      if (files.length) {
        const removed = await admin.storage.from(bucket).remove(files.map((f) => `${id}/${f.name}`));
        if (removed.error) throw removed.error;
      }
    }
    await admin.auth.admin.deleteUser(id);
  }
  return ids.length;
}

function typeablePassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [0, 4, 8].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

/**
 * The plan began before this week, and this week's last session was never done: so This week has something behind,
 * something trained and something still to come.
 */
async function missLastSession(userId: string) {
  const began = await admin.from("plans").update({ created_at: new Date(Date.now() - 28 * 864e5).toISOString() }).eq("user_id", userId);
  if (began.error) throw began.error;
  const last = await admin.from("workouts").select("id").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).single();
  if (last.error) throw last.error;
  const gone = await admin.from("workouts").delete().eq("id", last.data.id);
  if (gone.error) throw gone.error;
}

async function createOne(firstName: string): Promise<{ email: string; password: string; id: string }> {
  const tag = crypto.randomUUID().slice(0, 8);
  const name = firstName.toLowerCase();
  const email = `sim.${name}.${tag}@example.com`;
  // Short enough to type on the simulator keyboard: three groups of four lowercase letters and digits, with no
  // look-alikes (0, o, 1, l, i), about 60 bits. The member is throwaway and deleted after the run.
  const password = typeablePassword();
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: TEST_DATA,
    user_metadata: { sim_user: true, first_name: firstName, date_of_birth: "1994-03-14" },
  });
  if (error || !created.user) throw new Error(`Could not create the simulator member: ${error?.message}`);
  const db = createFourCoreClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await db.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  // Its own username: jake_demo belongs to the shared demo member.
  // About 4 weeks of workouts, so the muscle map and This week have something to show.
  const seeded = await seedMember(admin, db, created.user.id, { username: `${name}_sim_${tag}`, days: 28 });
  // Seeding writes Jake's profile, name and all.
  const named = await admin.from("profiles").update({ first_name: firstName }).eq("id", created.user.id);
  if (named.error) throw named.error;
  await missLastSession(created.user.id);
  // The workout went with the secret key, so replay the game now: otherwise its XP stays until the next sync.
  await syncGame(db);
  console.log(`Seeded ${firstName}, ${email}: ${seeded.planName}, ${seeded.foodLogs} food logs, ${seeded.workouts} workouts.`);
  return { email, password, id: created.user.id };
}

/** One member, or with --two or --three more to be friends with. With --three, all three are friends already. */
async function create() {
  const removed = await removeSimUsers();
  if (removed) console.log(`Removed ${removed} previous simulator member${removed === 1 ? "" : "s"}.`);
  const lines: string[] = [];
  const three = process.argv.includes("--three");
  const names = three ? ["Jake", "Sam", "Alex"] : process.argv.includes("--two") ? ["Jake", "Sam"] : ["Jake"];
  const ids: string[] = [];
  for (const [i, name] of names.entries()) {
    const { email, password, id } = await createOne(name);
    ids.push(id);
    const prefix = i ? `SIM_USER_${i + 1}` : "SIM_USER";
    lines.push(`${prefix}_EMAIL=${email}`, `${prefix}_PASSWORD=${password}`);
  }
  if (three) {
    const now = new Date().toISOString();
    const pairs = ([[0, 1], [0, 2], [1, 2]] as const).map(([x, y]) => ({ requester_id: ids[x]!, addressee_id: ids[y]!, status: "accepted", accepted_at: now }));
    const { error } = await admin.from("friendships").insert(pairs);
    if (error) throw error;
    console.log("Jake, Sam and Alex are friends.");
  }
  writeFileSync(CREDENTIALS, `${lines.join("\n")}\n`, { mode: 0o600 });
  console.log(`Sign-in details are in ${process.env["SIM_USER_FILE"] ?? "apps/mobile/.env.sim-user"}. Remove with --delete when done.`);
}

if (process.argv.includes("--delete")) {
  const removed = await removeSimUsers();
  rmSync(CREDENTIALS, { force: true });
  console.log(`Removed ${removed} simulator member${removed === 1 ? "" : "s"}.`);
} else {
  await create();
}
