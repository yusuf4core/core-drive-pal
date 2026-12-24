// Seeds the shared demo member like Jake: profile, the active Upper/Lower plan from packages/core, and two weeks of
// food, water, sleep, 4 Cores progress and workouts, dated relative to now. The seeding itself is in seed-member.ts.
//
// Usage: bun packages/api/scripts/seed.ts
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, and optionally SEED_EMAIL and SEED_PASSWORD.
// Re-running replaces the previous seed user (only a user this script created, marked seed: true).
import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createFourCoreClient } from "../src/index";
import { env } from "./management";
import { SEED_DAYS, seedMember } from "./seed-member";

const SEED_FILE_NAME = "apps/mobile/.env.seed-user";
const SEED_FILE = resolve(import.meta.dir, "../../..", SEED_FILE_NAME);
const email = process.env["SEED_EMAIL"] ?? "jake.demo@example.com";
const password = process.env["SEED_PASSWORD"] ?? `Demo-${crypto.randomUUID()}`;
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

async function removePreviousSeed() {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const previous = data.users.find((u) => u.email === email);
    if (previous) {
      if (previous.user_metadata?.["seed"] !== true) throw new Error(`${email} exists and was not made by this script. Set SEED_EMAIL to another address.`);
      await admin.auth.admin.deleteUser(previous.id);
      console.log(`Removed the previous seed user.`);
      return;
    }
    if (data.users.length < 200) return;
  }
}

async function main() {
  await removePreviousSeed();
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { seed: true, first_name: "Jake", date_of_birth: "1994-03-14" },
  });
  if (error || !created.user) throw new Error(`Could not create the demo user: ${error?.message}`);
  const db = createFourCoreClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await db.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;

  const seeded = await seedMember(admin, db, created.user.id);
  const game = seeded.game;

  console.log(`Seeded ${email}.`);
  console.log(`  Plan: ${seeded.planName}, ${seeded.sessions} sessions, active`);
  console.log(`  ${seeded.workouts} workouts, ${seeded.foodLogs} food logs, ${SEED_DAYS} days of water, sleep and 4 Cores`);
  console.log(`  Level ${game.level}, ${game.xp} XP, ${game.weeklyXp} XP this week, ${game.streakDays}-day streak, ${game.freezes} freezes`);
  console.log(`  Badges: ${game.badges.join(", ") || "none"}`);
  // A password is never printed. A generated one goes to a git-ignored file, like the simulator members' details.
  if (!process.env["SEED_PASSWORD"]) {
    writeFileSync(SEED_FILE, `SEED_EMAIL=${email}\nSEED_PASSWORD=${password}\n`, { mode: 0o600 });
    console.log(`  Sign-in details are in ${SEED_FILE_NAME} (set SEED_PASSWORD to choose the password).`);
  }
}

await main();
