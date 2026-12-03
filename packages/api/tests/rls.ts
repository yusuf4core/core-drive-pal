// RLS check against the linked Supabase project.
//
// Creates two test users with the secret key, signs in as each with the publishable key, and proves that
// user A cannot read, update, delete or insert user B's rows in any table, while A can still read A's own.
// Deletes the test users (and with them every row) at the end, pass or fail.
//
// Usage: bun packages/api/tests/rls.ts
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = need("SUPABASE_URL");
const publishable = need("SUPABASE_PUBLISHABLE_KEY");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const today = new Date().toISOString().slice(0, 10);
const run = Date.now().toString(36);

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

type Row = Record<string, unknown> & { id: string };
type Ids = { user: string; plan: string; session: string; workout: string };

// One row per user table. Parents first. Rows created by sign-up (profile, settings, notification settings,
// game state) already exist and are looked up instead.
const ownedTables: Array<{ table: string; make?: (u: Ids) => Record<string, unknown> }> = [
  { table: "profiles" },
  { table: "settings" },
  { table: "notification_settings" },
  { table: "game_state" },
  { table: "consents", make: (u) => ({ user_id: u.user, kind: "terms", granted: true }) },
  { table: "devices", make: (u) => ({ user_id: u.user, push_token: `token-${run}-${u.user}`, platform: "ios" }) },
  { table: "food_logs", make: (u) => ({ user_id: u.user, logged_on: today, logged_time: "08:00", meal: "breakfast", name: "Porridge", serving_label: "1 bowl", kcal: 350 }) },
  { table: "water_logs", make: (u) => ({ user_id: u.user, logged_on: today, amount_ml: 500 }) },
  { table: "saved_foods", make: (u) => ({ user_id: u.user, name: "Oats", serving_label: "40 g", serving_grams: 40, per_100g: { kcal: 380 } }) },
  { table: "saved_meals", make: (u) => ({ user_id: u.user, name: "Breakfast", items: [] }) },
  { table: "sleep_logs", make: (u) => ({ user_id: u.user, slept_on: today, duration_min: 450 }) },
  { table: "daily_progress", make: (u) => ({ user_id: u.user, day: today, energy_pct: 50 }) },
  { table: "plans", make: (u) => ({ id: u.plan, user_id: u.user, source: "generated", programme_id: "tailored-upper-lower", name: "Upper/Lower", goal: "build", days_per_week: 4, is_active: true }) },
  { table: "plan_sessions", make: (u) => ({ id: u.session, user_id: u.user, plan_id: u.plan, position: 0, day_id: "tailored-upper-lower-0", day_label: "Mon", title: "Upper A" }) },
  { table: "plan_exercises", make: (u) => ({ user_id: u.user, session_id: u.session, position: 0, exercise_id: "bench-press", name: "Barbell Bench Press", sets: 3, reps: "6-10", target_rpe: 8, rest_sec: 150 }) },
  { table: "workouts", make: (u) => ({ id: u.workout, user_id: u.user, plan_id: u.plan, programme_id: "tailored-upper-lower", day_id: "tailored-upper-lower-0", title: "Upper A", performed_on: today }) },
  { table: "workout_sets", make: (u) => ({ user_id: u.user, workout_id: u.workout, exercise_position: 0, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell Bench Press", weight_kg: 80, reps: 8 }) },
  { table: "cardio_sessions", make: (u) => ({ user_id: u.user, performed_on: today, tracking_type: "cardio", distance_km: 5, duration_sec: 1500 }) },
  { table: "personal_records", make: (u) => ({ user_id: u.user, exercise_id: "bench-press", metric: "weight", value: 80, achieved_on: today }) },
  { table: "session_feedback", make: (u) => ({ user_id: u.user, workout_id: u.workout, day_id: "tailored-upper-lower-0", feedback_on: today, feeling: "right" }) },
  { table: "xp_events", make: (u) => ({ user_id: u.user, type: "workout_finished", xp: 50, event_on: today, week_key: "2026-W49", month_key: "2026-12" }) },
  { table: "user_badges", make: (u) => ({ user_id: u.user, badge_id: catalogue.badge }) },
  { table: "league_members", make: (u) => ({ user_id: u.user, league_id: catalogue.league }) },
  { table: "feedback", make: (u) => ({ user_id: u.user, comment: "Good plan" }) },
  { table: "error_logs", make: (u) => ({ user_id: u.user, message: "Test error" }) },
];

const catalogue = { badge: "", league: "" };
const results: Array<{ table: string; check: string; pass: boolean; detail?: string }> = [];
const record = (table: string, check: string, pass: boolean, detail?: string) => results.push({ table, check, pass, ...(detail ? { detail } : {}) });

async function createUser(label: string) {
  const email = `rls-${label}-${run}@example.com`;
  const password = `Rls-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: `Rls${label}`, date_of_birth: "1994-05-01" } });
  if (error || !data.user) throw new Error(`Could not create ${label}: ${error?.message}`);
  const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`Could not sign in as ${label}: ${signInError.message}`);
  return { id: data.user.id, client };
}

async function seed(ids: Ids): Promise<Record<string, Row>> {
  const rows: Record<string, Row> = {};
  for (const { table, make } of ownedTables) {
    const key = table === "profiles" ? "id" : "user_id";
    const query = make ? admin.from(table).insert(make(ids)).select().single() : admin.from(table).select().eq(key, ids.user).single();
    const { data, error } = await query;
    if (error || !data) throw new Error(`Seeding ${table} failed: ${error?.message}`);
    rows[table] = data as Row;
  }
  return rows;
}

async function main() {
  const { data: badge, error: badgeError } = await admin.from("badges").insert({ code: `rls-${run}`, name: "RLS test", family: "Explorer", how: "Test" }).select().single();
  if (badgeError) throw badgeError;
  catalogue.badge = badge.id;
  const { data: league, error: leagueError } = await admin.from("leagues").insert({ tier: "Bronze", week_key: "2026-W49", starts_at: new Date().toISOString(), ends_at: new Date(Date.now() + 7 * 864e5).toISOString() }).select().single();
  if (leagueError) throw leagueError;
  catalogue.league = league.id;

  const a = await createUser("a");
  const b = await createUser("b");
  users.push(a.id, b.id);
  const idsFor = (user: string): Ids => ({ user, plan: crypto.randomUUID(), session: crypto.randomUUID(), workout: crypto.randomUUID() });
  const idsB = idsFor(b.id);
  const rowsA = await seed(idsFor(a.id));
  const rowsB = await seed(idsB);

  for (const { table } of ownedTables) {
    const mine = rowsA[table]!;
    const theirs = rowsB[table]!;
    const ownerKey = table === "profiles" ? "id" : "user_id";

    // Positive control: A sees A's own row.
    const own = await a.client.from(table).select("id").eq("id", mine.id);
    record(table, "reads own row", !own.error && own.data?.length === 1, own.error?.message);

    // A cannot read B's row, directly or in a full scan.
    const read = await a.client.from(table).select("id").eq("id", theirs.id);
    record(table, "cannot read B", !read.error && read.data?.length === 0, read.error?.message);
    const scan = await a.client.from(table).select(ownerKey);
    record(table, "full scan shows only own rows", !scan.error && (scan.data ?? []).every((r) => (r as Record<string, unknown>)[ownerKey] === a.id), scan.error?.message);

    // A cannot update B's row.
    const update = await a.client.from(table).update({ created_at: "2000-01-01T00:00:00Z" }).eq("id", theirs.id).select("id");
    const afterUpdate = await admin.from(table).select("created_at").eq("id", theirs.id).single();
    record(table, "cannot update B", (update.error !== null || update.data?.length === 0) && afterUpdate.data?.created_at === theirs["created_at"], update.error?.message);

    // A cannot delete B's row.
    const del = await a.client.from(table).delete().eq("id", theirs.id).select("id");
    const afterDelete = await admin.from(table).select("id").eq("id", theirs.id);
    record(table, "cannot delete B", (del.error !== null || del.data?.length === 0) && afterDelete.data?.length === 1, del.error?.message);

    // A cannot write a row as B.
    const spec = ownedTables.find((t) => t.table === table)!;
    if (spec.make) {
      // Fresh ids for the row itself, B's real parents for children. Must fail on RLS (42501), not on a duplicate key.
      const fresh = { ...idsB, ...(table === "plans" ? { plan: crypto.randomUUID() } : {}), ...(table === "plan_sessions" ? { session: crypto.randomUUID() } : {}), ...(table === "workouts" ? { workout: crypto.randomUUID() } : {}) };
      const row = { ...spec.make(fresh), ...(table === "devices" ? { push_token: `token-${run}-forged` } : {}) };
      const insert = await a.client.from(table).insert(row).select("id");
      record(table, "cannot insert as B", insert.error?.code === "42501", insert.error ? `${insert.error.code} ${insert.error.message}` : "insert succeeded");
    }
  }

  // A cannot hang rows off B's workout, even when the row says it belongs to A.
  const crossSet = await a.client.from("workout_sets").insert({ user_id: a.id, workout_id: idsB.workout, exercise_position: 1, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell Bench Press" }).select("id");
  record("workout_sets", "cannot attach to B's workout", crossSet.error !== null);
  const crossSession = await a.client.from("plan_sessions").insert({ user_id: a.id, plan_id: idsB.plan, position: 5, day_id: "x", day_label: "Mon", title: "X" }).select("id");
  record("plan_sessions", "cannot attach to B's plan", crossSession.error !== null);

  // Catalogues: readable, never writable by users.
  for (const [table, id] of [["badges", catalogue.badge], ["leagues", catalogue.league]] as const) {
    const read = await a.client.from(table).select("id").eq("id", id);
    record(table, "catalogue readable", !read.error && read.data?.length === 1, read.error?.message);
    const update = await a.client.from(table).update({ created_at: "2000-01-01T00:00:00Z" }).eq("id", id).select("id");
    record(table, "catalogue not writable", update.error !== null || update.data?.length === 0);
    const del = await a.client.from(table).delete().eq("id", id).select("id");
    record(table, "catalogue not deletable", del.error !== null || del.data?.length === 0);
  }

  // public_profiles shows B's card to A, with only the public columns.
  const card = await a.client.from("public_profiles").select("*").eq("id", b.id).single();
  record("public_profiles", "shows B's public card", !card.error && card.data !== null, card.error?.message);
  record("public_profiles", "exposes only public columns", !card.error && JSON.stringify(Object.keys(card.data ?? {}).sort()) === JSON.stringify(["avatar_path", "first_name", "id", "level", "streak", "username"]));

  // Users cannot approve their own avatar.
  await a.client.from("profiles").update({ avatar_path: `${a.id}/avatar.jpg`, avatar_status: "approved" }).eq("id", a.id);
  const avatar = await admin.from("profiles").select("avatar_status").eq("id", a.id).single();
  record("profiles", "cannot self-approve avatar", avatar.data?.avatar_status === "pending");

  // Signed-out visitors see nothing.
  const anon = createClient(url, publishable, { auth: { persistSession: false } });
  for (const table of ["profiles", "food_logs", "workouts", "public_profiles"]) {
    const res = await anon.from(table).select("*").limit(1);
    record(table, "anon sees nothing", res.error !== null || res.data?.length === 0);
  }

  // Avatar files: A cannot read B's folder.
  await admin.storage.from("avatars").upload(`${b.id}/avatar.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }), { upsert: true });
  const file = await a.client.storage.from("avatars").download(`${b.id}/avatar.png`);
  record("storage.avatars", "cannot read B's avatar file", file.error !== null);
  const ownUpload = await a.client.storage.from("avatars").upload(`${a.id}/avatar.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }), { upsert: true });
  record("storage.avatars", "can upload to own folder", ownUpload.error === null, ownUpload.error?.message);
  const foreignUpload = await a.client.storage.from("avatars").upload(`${b.id}/evil.png`, new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }), { upsert: true });
  record("storage.avatars", "cannot upload to B's folder", foreignUpload.error !== null);
}

const users: string[] = [];
async function cleanUp() {
  for (const id of users) {
    const { data: files } = await admin.storage.from("avatars").list(id);
    if (files?.length) await admin.storage.from("avatars").remove(files.map((f) => `${id}/${f.name}`));
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error(`Could not delete test user ${id}: ${error.message}`);
  }
  if (catalogue.badge) await admin.from("badges").delete().eq("id", catalogue.badge);
  if (catalogue.league) await admin.from("leagues").delete().eq("id", catalogue.league);
  const left = await Promise.all(users.map((id) => admin.auth.admin.getUserById(id)));
  console.log(`Test users deleted: ${left.every((r) => r.data.user === null) ? "yes" : "NO"}`);
}

let failed = false;
try {
  await main();
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await cleanUp();
}

const byTable = new Map<string, typeof results>();
for (const r of results) byTable.set(r.table, [...(byTable.get(r.table) ?? []), r]);
for (const [table, checks] of byTable) {
  const bad = checks.filter((c) => !c.pass);
  console.log(`${bad.length ? "FAIL" : "PASS"}  ${table.padEnd(22)} ${checks.map((c) => c.check).join(", ")}`);
  for (const c of bad) console.log(`      failed: ${c.check}${c.detail ? ` (${c.detail})` : ""}`);
}
const failures = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failures}/${results.length} checks passed across ${byTable.size} tables.`);
if (failed || failures > 0) process.exit(1);
