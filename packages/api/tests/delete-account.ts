// Deletes accounts through the delete-account edge function, round after round, and checks each is fully gone.
// Each round: a member with a profile, a food log, a workout, an avatar and a 4Core Plus row, then a new Google-style account with no
// profile (as Sign in and onboarding make), and a 4Core Plus row. Prints each call's time. Makes and deletes its own users.
//
// Usage: bun packages/api/tests/delete-account.ts [--rounds 20]
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
import "../scripts/not-live";
import { createClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { createFourCoreClient, deleteMyAccount, hasProfile } from "../src/index";

const url = need("SUPABASE_URL");
const publishable = need("SUPABASE_PUBLISHABLE_KEY");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const roundsArg = process.argv.indexOf("--rounds");
const rounds = roundsArg > 0 ? Number(process.argv[roundsArg + 1]) : 3;
const made = new Set<string>();
const failures: string[] = [];
const times: number[] = [];

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function signedIn(email: string, password: string) {
  const db = createFourCoreClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return db;
}

/** True when nothing of the account is left: no auth user, no profile, no food log, no avatar. */
async function goneCompletely(id: string): Promise<string | null> {
  const { data } = await admin.auth.admin.getUserById(id);
  if (data?.user) return "auth user still there";
  for (const [table, owner] of [["profiles", "id"], ["food_logs", "user_id"], ["workouts", "user_id"], ["plus_entitlements", "user_id"], ["plus_purchase_records", "user_id"], ["plus_events", "user_id"]] as const) {
    const { count } = await admin.from(table).select("*", { count: "exact", head: true }).eq(owner, id);
    if (count) return `rows left in ${table}`;
  }
  const { data: files } = await admin.storage.from("avatars").list(id);
  if (files?.length) return "avatar left";
  return null;
}

async function timedDelete(label: string, db: Awaited<ReturnType<typeof signedIn>>, id: string) {
  const started = performance.now();
  try {
    await deleteMyAccount(db);
  } catch (error) {
    failures.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    return;
  } finally {
    times.push(Math.round(performance.now() - started));
  }
  const left = await goneCompletely(id);
  if (left) failures.push(`${label}: ${left}`);
  else made.delete(id);
}

for (let round = 1; round <= rounds; round++) {
  const run = `${Date.now().toString(36)}${round}`;
  const password = `Da-${run}-${crypto.randomUUID()}`;

  // A member with a profile, rows and a file.
  const email = `del-${run}@example.com`;
  const { data: m, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: "Del", date_of_birth: "1995-05-05" } });
  if (error) throw error;
  made.add(m.user.id);
  const member = await signedIn(email, password);
  await member.from("food_logs").insert({ user_id: m.user.id, logged_on: "2026-12-12", logged_time: "09:00", meal: "breakfast", name: "Oats", serving_label: "1 bowl" });
  const w = await member.from("workouts").insert({ user_id: m.user.id, performed_on: "2026-12-12", programme_id: "own", day_id: "own", title: "Push" });
  const f = await member.from("food_logs").select("id", { count: "exact", head: true }).eq("user_id", m.user.id);
  if (w.error || !f.count) throw new Error(`seeding round ${round}: ${w.error?.message ?? "no food log"}`);
  // A Plus row, as the revenuecat webhook writes it: it goes with the account.
  await admin.from("plus_entitlements").insert({ user_id: m.user.id, active: true, product: "plus:monthly", period_end: new Date(Date.now() + 864e5).toISOString(), store: "play_store" });
  // The Plus records (what they were shown, and a store event): they go with the account too.
  const rec = await member.rpc("record_plus_purchase", { p_copy_version: "test", p_product: "plus:monthly", p_price_shown: "£4.99", p_price: 4.99, p_currency: "GBP", p_store: "play_store" });
  const evt = await admin.from("plus_events").insert({ event_id: `del-${run}`, user_id: m.user.id, type: "INITIAL_PURCHASE", product: "plus:monthly", store: "play_store", event_at: new Date().toISOString() });
  if (rec.error || evt.error) throw new Error(`seeding Plus records round ${round}: ${rec.error?.message ?? evt.error?.message}`);
  await member.storage.from("avatars").upload(`${m.user.id}/avatar.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }));
  await timedDelete(`round ${round} member`, member, m.user.id);

  // A new Google-style account with no profile (made by phone, then given an email, as in social-sign-in).
  const google = `del-g-${run}@example.com`;
  const { data: g, error: gError } = await admin.auth.admin.createUser({ phone: `4477${Date.now().toString().slice(-7)}`, password, phone_confirm: true, app_metadata: TEST_DATA, user_metadata: { full_name: "Del Google" } });
  if (gError) throw gError;
  made.add(g.user.id);
  const up = await admin.auth.admin.updateUserById(g.user.id, { email: google, email_confirm: true, password });
  if (up.error) throw up.error;
  const fresh = await signedIn(google, password);
  if (await hasProfile(fresh)) failures.push(`round ${round} google: had a profile`);
  await timedDelete(`round ${round} google`, fresh, g.user.id);

  console.log(`round ${round}/${rounds}: ${times.slice(-2).map((t) => `${t} ms`).join(", ")}${failures.length ? `  (${failures.length} failed so far)` : ""}`);
}

for (const id of made) {
  for (const bucket of ["avatars", "progress-photos", "post-photos"]) {
    const { data } = await admin.storage.from(bucket).list(id);
    if (data?.length) await admin.storage.from(bucket).remove(data.map((f) => `${id}/${f.name}`));
  }
  await admin.auth.admin.deleteUser(id).catch(() => {});
}
const sorted = [...times].sort((a, b) => a - b);
console.log(`\n${times.length - failures.length}/${times.length} deletions finished. Time: median ${sorted[Math.floor(sorted.length / 2)]} ms, slowest ${sorted.at(-1)} ms.`);
for (const f of failures) console.log(`FAIL  ${f}`);
if (failures.length) process.exit(1);
