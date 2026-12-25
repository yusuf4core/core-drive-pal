// RLS check against the linked Supabase project.
//
// Creates two test users with the secret key, signs in as each with the publishable key, and proves that
// user A cannot read, update, delete or insert user B's rows in any table, while A can still read A's own. Game rows
// (game_state, xp_events, user_badges, league_members, muscle_levels) are read-only even for their owner: only
// game-sync writes them. Progress photos are checked in storage too: a member's folder is theirs alone.
// Deletes the test users (and with them every row) at the end, pass or fail.
//
// Usage: bun packages/api/tests/rls.ts
import "../scripts/not-live";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { socialDefaults } from "@4core/core/squad";
import { promisePlayFair } from "../src/play-fair";

const url = need("SUPABASE_URL");
const publishable = need("SUPABASE_PUBLISHABLE_KEY");
const admin = createClient(url, need("SUPABASE_SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const today = new Date().toISOString().slice(0, 10);
/** Monday of this week (UTC), for plan_checkins.week_of. */
const monday = new Date(Date.now() - ((new Date().getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
const run = Date.now().toString(36);

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

type Row = Record<string, unknown> & { id: string };
type Ids = { user: string; plan: string; session: string; workout: string; post: string };

// One row per user table. Parents first. Rows created by sign-up (profile, settings, notification settings,
// game state) already exist and are looked up instead.
const ownedTables: Array<{ table: string; make?: (u: Ids) => Record<string, unknown> }> = [
  { table: "profiles" },
  { table: "settings" },
  { table: "notification_settings" },
  { table: "game_state" },
  { table: "consents", make: (u) => ({ user_id: u.user, kind: "terms", granted: true }) },
  { table: "devices", make: (u) => ({ user_id: u.user, push_token: `token-${run}-${u.user}`, platform: "ios" }) },
  { table: "food_logs", make: (u) => ({ user_id: u.user, logged_on: today, logged_time: "08:00", meal: "breakfast", name: "Porridge", serving_label: "1 bowl", serving_grams: 80, kcal: 350 }) },
  { table: "water_logs", make: (u) => ({ user_id: u.user, logged_on: today, amount_ml: 500 }) },
  { table: "saved_foods", make: (u) => ({ user_id: u.user, name: "Oats", serving_label: "40 g", serving_grams: 40, per_100g: { kcal: 380 } }) },
  { table: "saved_meals", make: (u) => ({ user_id: u.user, name: "Breakfast", items: [] }) },
  { table: "sleep_logs", make: (u) => ({ user_id: u.user, slept_on: today, duration_min: 450 }) },
  { table: "daily_progress", make: (u) => ({ user_id: u.user, day: today, energy_pct: 50 }) },
  { table: "weigh_ins", make: (u) => ({ user_id: u.user, weighed_on: today, weight_kg: 80 }) },
  { table: "calorie_adjustments", make: (u) => ({ user_id: u.user, adjusted_on: today, kcal: 100, message: "Test" }) },
  { table: "body_measurements", make: (u) => ({ user_id: u.user, measured_on: today, body_fat_pct: 20, muscle_pct: 40, waist_cm: 84 }) },
  { table: "plan_checkins", make: (u) => ({ user_id: u.user, kind: "nutrition", week_of: monday, decision: "kept", reason: "Test", change_kcal: null, estimate_kcal: 2500 }) },
  { table: "plans", make: (u) => ({ id: u.plan, user_id: u.user, source: "generated", programme_id: "tailored-upper-lower", name: "Upper/Lower", goal: "build", days_per_week: 4, is_active: true, goal_type: "hybrid-race", event_date: "2027-02-27", phase: "base" }) },
  { table: "plan_sessions", make: (u) => ({ id: u.session, user_id: u.user, plan_id: u.plan, position: 0, day_id: "tailored-upper-lower-0", day_label: "Mon", title: "Upper A" }) },
  { table: "plan_exercises", make: (u) => ({ user_id: u.user, session_id: u.session, position: 0, exercise_id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", target_rpe: 8, rest_sec: 150 }) },
  { table: "workouts", make: (u) => ({ id: u.workout, user_id: u.user, plan_id: u.plan, programme_id: "tailored-upper-lower", day_id: "tailored-upper-lower-0", title: "Upper A", performed_on: today }) },
  { table: "workout_sets", make: (u) => ({ user_id: u.user, workout_id: u.workout, exercise_position: 0, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell bench press", weight_kg: 80, reps: 8 }) },
  { table: "cardio_sessions", make: (u) => ({ user_id: u.user, performed_on: today, tracking_type: "cardio", distance_km: 5, duration_sec: 1500 }) },
  { table: "personal_records", make: (u) => ({ user_id: u.user, exercise_id: "bench-press", metric: "weight", value: 80, achieved_on: today }) },
  { table: "session_feedback", make: (u) => ({ user_id: u.user, workout_id: u.workout, day_id: "tailored-upper-lower-0", feedback_on: today, feeling: "right" }) },
  { table: "xp_events", make: (u) => ({ user_id: u.user, type: "workout_finished", xp: 50, event_on: today, week_key: "2026-W49", month_key: "2026-12" }) },
  { table: "user_badges", make: (u) => ({ user_id: u.user, badge_id: catalogue.badge }) },
  { table: "league_members", make: (u) => ({ user_id: u.user, league_id: catalogue.league }) },
  { table: "custom_exercises", make: (u) => ({ user_id: u.user, name: `Sled push ${u.user.slice(0, 6)}`, primary_muscles: ["quadriceps"], secondary_muscles: ["gluteal"], equipment: "machine", kind: "weight_reps" }) },
  { table: "workout_templates", make: (u) => ({ user_id: u.user, name: "Push day", exercises: [{ id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] }] }) },
  { table: "progress_photos", make: (u) => ({ user_id: u.user, taken_on: today, pose: "front", storage_path: `${u.user}/${crypto.randomUUID()}.jpg`, local_only: false, bodyweight_kg: 80 }) },
  { table: "known_lifts", make: (u) => ({ user_id: u.user, lift: "squat", weight_kg: 100, reps: 5 }) },
  { table: "music_preferences", make: (u) => ({ user_id: u.user, session_type: "leg-day", provider: "spotify", playlist_id: "leg-day" }) },
  { table: "muscle_levels", make: (u) => ({ user_id: u.user, region: "quadriceps", level: "intermediate", score: 2.4, basis: "strength", status: "level" }) },
  // Squad. The two members are not friends here, so each sees only their own. Friends and blocks are checked below.
  { table: "posts", make: (u) => ({ id: u.post, user_id: u.user, workout_id: u.workout, title: "Upper A", workout: {} }) },
  { table: "post_photos", make: (u) => ({ user_id: u.user, post_id: u.post, position: 0, path: `${u.user}/${crypto.randomUUID()}.jpg`, width: 80, height: 60 }) },
  { table: "post_likes", make: (u) => ({ user_id: u.user, post_id: u.post }) },
  { table: "post_comments", make: (u) => ({ user_id: u.user, post_id: u.post, body: "Good one" }) },
  { table: "hidden_items", make: (u) => ({ user_id: u.user, post_id: u.post }) },
  { table: "blocks", make: (u) => ({ user_id: u.user, blocked_id: catalogue.third }) },
  { table: "nudges", make: (u) => ({ user_id: u.user, to_id: catalogue.third }) },
  { table: "reports", make: (u) => ({ user_id: u.user, kind: "member", subject_id: catalogue.third, reason: "spam" }) },
  { table: "notification_queue", make: (u) => ({ user_id: u.user, kind: "nudge" }) },
  { table: "feedback", make: (u) => ({ user_id: u.user, comment: "Good plan" }) },
  { table: "error_logs", make: (u) => ({ user_id: u.user, message: "Test error" }) },
  // Health imports. Strava and Google Health rows are written by the connections edge function only.
  { table: "health_connections", make: (u) => ({ user_id: u.user, provider: "strava", external_user_id: `athlete-${u.user.slice(0, 8)}` }) },
  { table: "bug_reports", make: (u) => ({ user_id: u.user, kind: "bug", body: "RLS test report" }) },
  { table: "daily_health", make: (u) => ({ user_id: u.user, day: today, source: "google_health", steps: 8000, resting_hr: 56 }) },
  // The AI coach. Both are written by the coach edge function only.
  { table: "ai_uses", make: (u) => ({ user_id: u.user, kind: "coach", used_on: today }) },
  { table: "coach_messages", make: (u) => ({ user_id: u.user, role: "coach", body: "RLS test reply", plan_changes: [] }) },
  // Route suggestions: the use counter, written by the routes edge function only. Who and when, never where.
  { table: "route_uses", make: (u) => ({ user_id: u.user, used_on: today }) },
  // The Fuel waitlist: join and leave, adults only. Checked further below.
  { table: "fuel_waitlist", make: (u) => ({ user_id: u.user }) },
  // Public share links: made and deleted by the squad function only; the public reads through public_share_link.
  { table: "share_links", make: (u) => { const id = linkId(); return { id, user_id: u.user, kind: "league", card: "league", title: "Gold league", image_path: `${id}.jpg`, width: 1080, height: 1920 }; } },
  { table: "share_link_attempts", make: (u) => ({ user_id: u.user }) },
];

/** A share link id: 22 letters and digits. */
function linkId(): string {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(22)), (b) => abc[b % 62]).join("");
}

const catalogue = { badge: "", league: "", extraBadge: "", third: "" };
const results: Array<{ table: string; check: string; pass: boolean; detail?: string }> = [];
const record = (table: string, check: string, pass: boolean, detail?: string) => results.push({ table, check, pass, ...(detail ? { detail } : {}) });

async function createUser(label: string, dateOfBirth = "1994-05-01") {
  const email = `rls-${label}-${run}@example.com`;
  const password = `Rls-${run}-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: `Rls${label}`, date_of_birth: dateOfBirth } });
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
  const c = await createUser("c");
  users.push(a.id, b.id, c.id);
  catalogue.third = c.id;
  const idsFor = (user: string): Ids => ({ user, plan: crypto.randomUUID(), session: crypto.randomUUID(), workout: crypto.randomUUID(), post: crypto.randomUUID() });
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

  // The AI coach: uses and the chat are written by the coach function. A member may mark a suggestion applied and clear
  // their chat, nothing more, so the cap cannot be reset and the model never sees a reply the member wrote.
  const ownUse = await a.client.from("ai_uses").insert({ user_id: a.id, kind: "coach", used_on: today }).select("id");
  record("ai_uses", "a member cannot add their own uses", ownUse.error !== null, ownUse.error?.message ?? "insert allowed");
  const clearUses = await a.client.from("ai_uses").delete().eq("user_id", a.id).select("id");
  const usesLeft = await admin.from("ai_uses").select("id").eq("user_id", a.id);
  record("ai_uses", "a member cannot clear their own uses", (clearUses.error !== null || (clearUses.data ?? []).length === 0) && (usesLeft.data ?? []).length === 1, clearUses.error?.message);
  const ownRoute = await a.client.from("route_uses").insert({ user_id: a.id, used_on: today }).select("id");
  record("route_uses", "a member cannot add their own uses", ownRoute.error !== null, ownRoute.error?.message ?? "insert allowed");
  const clearRoutes = await a.client.from("route_uses").delete().eq("user_id", a.id).select("id");
  const routesLeft = await admin.from("route_uses").select("id").eq("user_id", a.id);
  record("route_uses", "a member cannot clear their own uses", (clearRoutes.error !== null || (clearRoutes.data ?? []).length === 0) && (routesLeft.data ?? []).length === 1, clearRoutes.error?.message);
  const claimRoute = await a.client.rpc("claim_route_use", { p_user: a.id, p_cap: 1000, p_per_minute: 1000 });
  record("route_uses", "a member cannot call claim_route_use", claimRoute.error !== null, claimRoute.error?.message ?? "called");
  const ownReply = await a.client.from("coach_messages").insert({ user_id: a.id, role: "coach", body: "Forged reply" }).select("id");
  record("coach_messages", "a member cannot write a coach reply", ownReply.error !== null, ownReply.error?.message ?? "insert allowed");
  const mineMsg = rowsA["coach_messages"]!;
  const rewrite = await a.client.from("coach_messages").update({ body: "Rewritten" }).eq("id", mineMsg.id).select("id");
  record("coach_messages", "a member cannot rewrite a reply", rewrite.error !== null, rewrite.error?.message ?? "updated");
  const applied = await a.client.from("coach_messages").update({ applied: [0] }).eq("id", mineMsg.id).select("applied");
  record("coach_messages", "a member can mark a suggestion applied", !applied.error && JSON.stringify(applied.data?.[0]?.applied) === "[0]", applied.error?.message);
  const clearChat = await a.client.from("coach_messages").delete().eq("id", mineMsg.id).select("id");
  record("coach_messages", "a member can clear their own chat", !clearChat.error && clearChat.data?.length === 1, clearChat.error?.message);

  // Game rows are worked out by the game-sync edge function. A can read them but cannot change A's own.
  // Health imports: tokens and sign-in states are server only, and only Health Connect rows are the member's to write.
  await admin.from("health_tokens").insert({ user_id: a.id, provider: "strava", access_token: `rls-${run}`, refresh_token: `rls-${run}` });
  const tokens = await a.client.from("health_tokens").select("user_id");
  record("health_tokens", "a member cannot read even their own tokens", tokens.error !== null || (tokens.data ?? []).length === 0, tokens.error?.message);
  const tokenWrite = await a.client.from("health_tokens").insert({ user_id: a.id, provider: "google_health", access_token: "x" }).select("user_id");
  record("health_tokens", "a member cannot write tokens", tokenWrite.error !== null || (tokenWrite.data ?? []).length === 0, tokenWrite.error?.message ?? "insert allowed");
  // The refresh mark (a refusal while it is set never counts towards removing Strava data): every new row starts with
  // it set, whatever wrote it, and it is server only too.
  const fresh = (await admin.from("health_tokens").select("refresh_unsure_at").eq("user_id", a.id).eq("provider", "strava").maybeSingle()).data as { refresh_unsure_at: string | null } | null;
  record("health_tokens", "a new token row starts with the refresh mark set", !!fresh?.refresh_unsure_at, JSON.stringify(fresh));
  await admin.from("health_tokens").update({ refresh_unsure_at: new Date().toISOString() }).eq("user_id", a.id).eq("provider", "strava");
  const markClear = await a.client.from("health_tokens").update({ refresh_unsure_at: null, refresh_attempt: null }).eq("user_id", a.id).select("user_id");
  const markKept = (await admin.from("health_tokens").select("refresh_unsure_at").eq("user_id", a.id).eq("provider", "strava").maybeSingle()).data as { refresh_unsure_at: string | null } | null;
  record("health_tokens", "a member cannot clear or set the refresh mark on their tokens", (markClear.error !== null || (markClear.data ?? []).length === 0) && !!markKept?.refresh_unsure_at, markClear.error?.message ?? "update allowed");
  // A write that changes the refresh token without clearing the mark keeps it: nothing in the database clears it (code
  // that does not know the mark, or a reconnect, must never leave a token unmarked).
  await admin.from("health_tokens").update({ refresh_token: `rls-new-${run}` }).eq("user_id", a.id).eq("provider", "strava");
  const markStays = (await admin.from("health_tokens").select("refresh_unsure_at").eq("user_id", a.id).eq("provider", "strava").maybeSingle()).data as { refresh_unsure_at: string | null } | null;
  record("health_tokens", "a new refresh token written without clearing the refresh mark keeps it", !!markStays?.refresh_unsure_at, JSON.stringify(markStays));
  // push_messages: server only. A member can't read the pushes sent to them, or write any.
  const pushRead = await a.client.from("push_messages").select("id");
  record("push_messages", "a member cannot read pushes, even their own", pushRead.error !== null || (pushRead.data ?? []).length === 0, pushRead.error?.message);
  const pushWrite = await a.client.from("push_messages").insert({ queue_id: crypto.randomUUID(), device_id: crypto.randomUUID(), user_id: a.id, title: "x", body: "x", link: "/" }).select("id");
  record("push_messages", "a member cannot write pushes", pushWrite.error !== null || (pushWrite.data ?? []).length === 0, pushWrite.error?.message ?? "insert allowed");
  const lease = await a.client.rpc("push_lease", { n: 1 });
  record("push_messages", "a member cannot run the sender's steps", lease.error !== null, lease.error?.message ?? "push_lease allowed");
  const finishRemoval = await a.client.rpc("strava_finish_removal", { p_user: a.id, p_connection: rowsA["health_connections"]!.id });
  record("health_connections", "a member cannot run the Strava removal", finishRemoval.error !== null, finishRemoval.error?.message ?? "strava_finish_removal allowed");
  await admin.from("strava_deauthorise_budget").insert({ pool: `rls-${run}`, kind: "check_webhook" });
  const budgetRead = await a.client.from("strava_deauthorise_budget").select("id");
  record("strava_deauthorise_budget", "a member cannot read the Strava check budget", budgetRead.error !== null || (budgetRead.data ?? []).length === 0, budgetRead.error?.message);
  const budgetWrite = await a.client.from("strava_deauthorise_budget").insert({ pool: "live", kind: "brake" }).select("id");
  record("strava_deauthorise_budget", "a member cannot write to the Strava check budget (or trip the brake)", budgetWrite.error !== null || (budgetWrite.data ?? []).length === 0, budgetWrite.error?.message ?? "insert allowed");
  const budgetTake = await a.client.rpc("strava_deauthorise_allow", { p_pool: "live", p_kind: "check_webhook", p_limit: 1000, p_hold_seconds: 0 });
  record("strava_deauthorise_budget", "a member cannot take from the Strava check budget", budgetTake.error !== null, budgetTake.error?.message ?? "strava_deauthorise_allow allowed");
  await admin.from("strava_deauthorise_budget").delete().eq("pool", `rls-${run}`);
  // Activity events past a limit, queued for the sweep: server only, even the member's own.
  const missedConn = rowsA["health_connections"]!.id;
  const queued = await admin.from("strava_missed_activities").insert({ connection_id: missedConn, activity_id: "123456789" });
  const missedRead = await a.client.from("strava_missed_activities").select("activity_id");
  record("strava_missed_activities", "a member cannot read the queue of missed Strava events, even their own", !queued.error && (missedRead.error !== null || (missedRead.data ?? []).length === 0), queued.error?.message ?? missedRead.error?.message);
  const missedWrite = await a.client.from("strava_missed_activities").insert({ connection_id: missedConn, activity_id: "987654321" }).select("activity_id");
  record("strava_missed_activities", "a member cannot add to the queue", missedWrite.error !== null || (missedWrite.data ?? []).length === 0, missedWrite.error?.message ?? "insert allowed");
  const missedDelete = await a.client.from("strava_missed_activities").delete().eq("connection_id", missedConn).select("activity_id");
  const missedKept = (await admin.from("strava_missed_activities").select("activity_id").eq("connection_id", missedConn)).data ?? [];
  record("strava_missed_activities", "a member cannot take from the queue", (missedDelete.error !== null || (missedDelete.data ?? []).length === 0) && missedKept.length === 1, missedDelete.error?.message ?? "delete allowed");
  const missedRpc = await a.client.rpc("strava_queue_missed", { p_connection: missedConn, p_activity: "555555555", p_limit: 30 });
  const missedAfterRpc = (await admin.from("strava_missed_activities").select("activity_id").eq("connection_id", missedConn)).data ?? [];
  record("strava_missed_activities", "a member cannot queue through strava_queue_missed", missedRpc.error !== null && missedAfterRpc.length === 1, missedRpc.error?.message ?? "strava_queue_missed allowed");
  await admin.from("strava_missed_activities").delete().eq("connection_id", missedConn);
  const stateWrite = await a.client.from("oauth_states").insert({ state: `rls-state-${run}-${"x".repeat(32)}`, user_id: a.id, provider: "strava" }).select("state");
  record("oauth_states", "a member cannot write sign-in states", stateWrite.error !== null || (stateWrite.data ?? []).length === 0, stateWrite.error?.message ?? "insert allowed");
  const fakeStrava = await a.client.from("health_connections").update({ external_user_id: "someone-else" }).eq("id", rowsA["health_connections"]!.id).select("id");
  record("health_connections", "a member cannot change their Strava connection", fakeStrava.error !== null || (fakeStrava.data ?? []).length === 0, fakeStrava.error?.message);
  const ownHc = await a.client.from("health_connections").insert({ user_id: a.id, provider: "health_connect" }).select("id");
  record("health_connections", "a member can add Health Connect", !ownHc.error && ownHc.data?.length === 1, ownHc.error?.message);
  const fakeDay = await a.client.from("daily_health").insert({ user_id: a.id, day: today, source: "google_health", steps: 99999 }).select("id");
  record("daily_health", "a member cannot write Google Health figures", fakeDay.error !== null || (fakeDay.data ?? []).length === 0, fakeDay.error?.message ?? "insert allowed");
  const ownDay = await a.client.from("daily_health").insert({ user_id: a.id, day: today, source: "health_connect", steps: 9000 }).select("id");
  record("daily_health", "a member can write Health Connect figures", !ownDay.error && ownDay.data?.length === 1, ownDay.error?.message);

  // Bug reports: a member adds their own, can't mark one as emailed, and is rate limited.
  const ownReport = await a.client.from("bug_reports").insert({ kind: "idea", body: "RLS own report" }).select("id");
  record("bug_reports", "a member can send a report", !ownReport.error && ownReport.data?.length === 1, ownReport.error?.message);
  const sentReport = await a.client.from("bug_reports").insert({ kind: "bug", body: "x", emailed_at: new Date().toISOString() }).select("id");
  record("bug_reports", "a member cannot mark a report as emailed", sentReport.error !== null, sentReport.error?.message ?? "insert allowed");
  let limited = false;
  for (let i = 0; i < 6 && !limited; i++) limited = (await a.client.from("bug_reports").insert({ kind: "bug", body: `RLS flood ${i}` })).error !== null;
  record("bug_reports", "reports are rate limited", limited, "six more reports in an hour were all accepted");
  // A bio is saved only after the squad function's checks: a direct write keeps the old one.
  await a.client.from("profiles").update({ bio: "RLS direct bio" }).eq("id", a.id);
  const bio = await a.client.from("profiles").select("bio").eq("id", a.id).single();
  record("profiles", "a member cannot write their bio directly", bio.data?.bio !== "RLS direct bio", "bio saved without checks");
  // The Play fair pledge: the member sets their own once, by the server clock; it cannot be unset, moved or set by anyone else.
  const pledgeXpBefore = JSON.stringify((await admin.from("game_state").select("xp, level, weekly_xp").eq("user_id", a.id).single()).data);
  const otherPledge = await b.client.from("profiles").update({ play_fair_at: new Date().toISOString() }).eq("id", a.id).select("id");
  record("profiles", "another member cannot promise for them", !otherPledge.error && otherPledge.data.length === 0, otherPledge.error?.message ?? "updated");
  const promised = await promisePlayFair(a.client);
  const pledgeSeen = await a.client.from("profiles").select("play_fair_at").eq("id", a.id).single();
  record("profiles", "a member can promise play fair and read it back", promised !== null && pledgeSeen.data?.play_fair_at === promised, pledgeSeen.error?.message);
  record("profiles", "the promise is dated by the server", promised !== null && Math.abs(Date.parse(promised) - Date.now()) < 60_000, promised ?? "none");
  await a.client.from("profiles").update({ play_fair_at: null }).eq("id", a.id);
  await a.client.from("profiles").update({ play_fair_at: "2020-01-01T00:00:00Z" }).eq("id", a.id);
  const kept = await admin.from("profiles").select("play_fair_at").eq("id", a.id).single();
  record("profiles", "the promise cannot be unset or moved", kept.data?.play_fair_at !== null && Date.parse(kept.data?.play_fair_at ?? "") === Date.parse(promised ?? ""), kept.data?.play_fair_at ?? "unset");
  const theirs = await b.client.from("profiles").select("play_fair_at").eq("id", a.id);
  record("profiles", "another member cannot read the promise", !theirs.error && theirs.data.length === 0, theirs.error?.message);
  const pledgeXpAfter = JSON.stringify((await admin.from("game_state").select("xp, level, weekly_xp").eq("user_id", a.id).single()).data);
  record("profiles", "the promise changes no XP or level", pledgeXpBefore === pledgeXpAfter, `${pledgeXpBefore} -> ${pledgeXpAfter}`);
  const shot = await a.client.storage.from("bug-screenshots").upload(`${b.id}/${crypto.randomUUID()}.jpg`, new Uint8Array([255, 216, 255]), { contentType: "image/jpeg" });
  record("bug-screenshots", "cannot upload into another member's folder", shot.error !== null, "upload allowed");

  const game = async () => (await admin.from("game_state").select("xp, level, weekly_xp, streak_days, best_streak, freezes").eq("user_id", a.id).single()).data;
  const gameBefore = await game();
  const xpWrite = await a.client.from("game_state").update({ xp: 999_999, level: 99, weekly_xp: 99_999 }).eq("user_id", a.id).select("id");
  const xpAfter = await game();
  record("game_state", "cannot change own XP", xpWrite.error?.code === "42501" && xpAfter?.xp === gameBefore?.xp && xpAfter?.level === gameBefore?.level && xpAfter?.weekly_xp === gameBefore?.weekly_xp, xpWrite.error?.message ?? "update allowed");
  const streakWrite = await a.client.from("game_state").update({ streak_days: 365, best_streak: 365, freezes: 2 }).eq("user_id", a.id).select("id");
  const streakAfter = await game();
  record("game_state", "cannot change own streak or freezes", streakWrite.error?.code === "42501" && streakAfter?.streak_days === gameBefore?.streak_days && streakAfter?.freezes === gameBefore?.freezes, streakWrite.error?.message ?? "update allowed");
  const gameUpsert = await a.client.from("game_state").upsert({ user_id: a.id, xp: 999_999 }, { onConflict: "user_id" }).select("id");
  record("game_state", "cannot upsert own game state", gameUpsert.error?.code === "42501" && (await game())?.xp === gameBefore?.xp, gameUpsert.error?.message ?? "upsert allowed");
  const gameDelete = await a.client.from("game_state").delete().eq("user_id", a.id).select("id");
  record("game_state", "cannot delete own game state", gameDelete.error?.code === "42501" && (await game()) !== null, gameDelete.error?.message ?? "delete allowed");

  const myEvent = rowsA["xp_events"]!;
  const eventInsert = await a.client.from("xp_events").insert({ user_id: a.id, type: "demo_grant", xp: 100_000, event_on: today, week_key: "2026-W49", month_key: "2026-12" }).select("id");
  record("xp_events", "cannot award self XP", eventInsert.error?.code === "42501", eventInsert.error?.message ?? "insert allowed");
  const eventUpdate = await a.client.from("xp_events").update({ xp: 100_000 }).eq("id", myEvent.id).select("id");
  const eventAfter = await admin.from("xp_events").select("xp").eq("id", myEvent.id).single();
  record("xp_events", "cannot change own XP event", eventUpdate.error?.code === "42501" && eventAfter.data?.xp === myEvent["xp"], eventUpdate.error?.message ?? "update allowed");
  const eventDelete = await a.client.from("xp_events").delete().eq("id", myEvent.id).select("id");
  record("xp_events", "cannot delete own XP event", eventDelete.error?.code === "42501" && (await admin.from("xp_events").select("id").eq("id", myEvent.id)).data?.length === 1, eventDelete.error?.message ?? "delete allowed");

  const myBadge = rowsA["user_badges"]!;
  const { data: extraBadge } = await admin.from("badges").insert({ code: `rls-extra-${run}`, name: "RLS extra", family: "Explorer", how: "Test" }).select().single();
  catalogue.extraBadge = extraBadge?.id ?? "";
  const badgeInsert = await a.client.from("user_badges").insert({ user_id: a.id, badge_id: catalogue.extraBadge }).select("id");
  record("user_badges", "cannot award self a badge", badgeInsert.error?.code === "42501", badgeInsert.error?.message ?? "insert allowed");
  const badgeUpdate = await a.client.from("user_badges").update({ count: 50 }).eq("id", myBadge.id).select("id");
  const badgeAfter = await admin.from("user_badges").select("count").eq("id", myBadge.id).single();
  record("user_badges", "cannot change own badge count", badgeUpdate.error?.code === "42501" && badgeAfter.data?.count === myBadge["count"], badgeUpdate.error?.message ?? "update allowed");
  const badgeDelete = await a.client.from("user_badges").delete().eq("id", myBadge.id).select("id");
  record("user_badges", "cannot delete own badge", badgeDelete.error?.code === "42501", badgeDelete.error?.message ?? "delete allowed");

  const myMember = rowsA["league_members"]!;
  const leagueUpdate = await a.client.from("league_members").update({ weekly_xp: 99_999, rank: 1 }).eq("id", myMember.id).select("id");
  const leagueAfter = await admin.from("league_members").select("weekly_xp").eq("id", myMember.id).single();
  record("league_members", "cannot change own league XP", leagueUpdate.error?.code === "42501" && leagueAfter.data?.weekly_xp === myMember["weekly_xp"], leagueUpdate.error?.message ?? "update allowed");
  const leagueDelete = await a.client.from("league_members").delete().eq("id", myMember.id).select("id");
  record("league_members", "cannot leave own league row", leagueDelete.error?.code === "42501", leagueDelete.error?.message ?? "delete allowed");

  const rpc = await a.client.rpc("apply_game_sync", { target: a.id, snapshot: { xp: 999_999 } });
  record("apply_game_sync", "members cannot call it", rpc.error !== null && (await game())?.xp === gameBefore?.xp, rpc.error?.message ?? "call allowed");

  // Logs are stamped with the server's time, so a member cannot backdate one to earn XP for a past day.
  const stamped = await a.client.from("food_logs").insert({ user_id: a.id, logged_on: today, logged_time: "07:00", meal: "breakfast", name: "Toast", serving_label: "1 slice", created_at: "2000-01-01T00:00:00Z" }).select("id, created_at").single();
  record("food_logs", "insert cannot set created_at", !stamped.error && Date.now() - Date.parse(stamped.data?.created_at ?? "2000-01-01") < 600_000, stamped.error?.message ?? stamped.data?.created_at);
  const restamp = await a.client.from("food_logs").update({ created_at: "2000-01-01T00:00:00Z" }).eq("id", stamped.data?.id ?? "").select("created_at").single();
  record("food_logs", "update cannot change created_at", !restamp.error && restamp.data?.created_at === stamped.data?.created_at, restamp.error?.message ?? restamp.data?.created_at);

  // A cannot hang rows off B's workout, even when the row says it belongs to A.
  const crossSet = await a.client.from("workout_sets").insert({ user_id: a.id, workout_id: idsB.workout, exercise_position: 1, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell bench press" }).select("id");
  record("workout_sets", "cannot attach to B's workout", crossSet.error !== null);
  const crossSession = await a.client.from("plan_sessions").insert({ user_id: a.id, plan_id: idsB.plan, position: 5, day_id: "x", day_label: "Mon", title: "X" }).select("id");
  record("plan_sessions", "cannot attach to B's plan", crossSession.error !== null);

  // Event plans: the weekly rebuild runs as the member, so it reaches only their own plan.
  const week = [{ id: "easy-run", dayLabel: "Mon", title: "Easy run", estMinutes: 30, load: "low", exercises: [{ id: "run-minutes", name: "Run for Time", sets: 1, reps: "30", targetRpe: 5, restSec: 0, isLower: false }] }];
  const goalWeek = (target_plan: string) => ({ target_plan, new_phase: "build", new_summary: "Forged", new_details: {}, new_sessions: week });
  const planB = () => admin.from("plans").select("phase, summary, plan_sessions(id)").eq("id", idsB.plan).single();
  const beforeGoal = JSON.stringify((await planB()).data);
  const crossGoal = await a.client.rpc("apply_goal_week", goalWeek(idsB.plan));
  record("apply_goal_week", "cannot rebuild B's plan", crossGoal.error !== null && JSON.stringify((await planB()).data) === beforeGoal, crossGoal.error?.message ?? "call allowed");
  const signedOut = await createClient(url, publishable, { auth: { persistSession: false } }).rpc("apply_goal_week", goalWeek(idsB.plan));
  record("apply_goal_week", "signed out cannot call it", signedOut.error !== null && JSON.stringify((await planB()).data) === beforeGoal, signedOut.error?.message ?? "call allowed");
  const ownGoal = await a.client.rpc("apply_goal_week", goalWeek(rowsA["plans"]!.id));
  const ownWeek = await a.client.from("plans").select("phase, plan_sessions(title, plan_exercises(exercise_id))").eq("id", rowsA["plans"]!.id).single();
  record("apply_goal_week", "rebuilds own plan", ownGoal.error === null && ownWeek.data?.phase === "build" && JSON.stringify(ownWeek.data?.plan_sessions) === JSON.stringify([{ title: "Easy run", plan_exercises: [{ exercise_id: "run-minutes" }] }]), ownGoal.error?.message ?? JSON.stringify(ownWeek.data));
  const half = await a.client.from("plans").update({ event_date: null }).eq("id", rowsA["plans"]!.id).select("id");
  record("plans", "an event plan needs its date", half.error?.code === "23514", half.error?.message ?? "update allowed");

  // Catalogues: readable, never writable by users.
  for (const [table, id] of [["badges", catalogue.badge], ["leagues", catalogue.league], ["foods", "uk-banana"]] as const) {
    const read = await a.client.from(table).select("id").eq("id", id);
    record(table, "catalogue readable", !read.error && read.data?.length === 1, read.error?.message);
    const update = await a.client.from(table).update({ created_at: "2000-01-01T00:00:00Z" }).eq("id", id).select("id");
    record(table, "catalogue not writable", update.error !== null || update.data?.length === 0);
    const del = await a.client.from(table).delete().eq("id", id).select("id");
    record(table, "catalogue not deletable", del.error !== null || del.data?.length === 0);
  }

  const foodInsert = await a.client.from("foods").insert({ id: `rls-${run}`, name: "Fake", serving_label: "1", serving_grams: 1, per_100g: {} }).select("id");
  record("foods", "catalogue not insertable", foodInsert.error !== null || foodInsert.data?.length === 0);

  // Fuel logging columns: A can log a copied, edited entry with its portion, and keep an own version of a shared food.
  const copied = await a.client.from("food_logs").insert({ user_id: a.id, logged_on: today, logged_time: "08:30", meal: "breakfast", name: "Oats", serving_label: "60 g", source: "copy", edited: true, food_id: "uk-porridge-oats", unit: "g", amount: 60, kcal: 225 }).select("source, edited, unit, amount").single();
  record("food_logs", "logs source, edited flag and portion", !copied.error && copied.data?.source === "copy" && copied.data?.edited === true && copied.data?.unit === "g", copied.error?.message);
  const ownVersion = await a.client.from("saved_foods").insert({ user_id: a.id, name: "Banana, large", serving_label: "1 large", serving_grams: 150, per_100g: { kcal: 89 }, based_on: "uk-banana" }).select("based_on").single();
  record("saved_foods", "keeps own version of a shared food", !ownVersion.error && ownVersion.data?.based_on === "uk-banana", ownVersion.error?.message);
  const shared = await admin.from("foods").select("serving_grams").eq("id", "uk-banana").single();
  record("foods", "shared item unchanged by own version", Number(shared.data?.serving_grams) === 120, shared.error?.message);

  // Workout logger: A saves a live workout set by set, with timing and warm-ups, and only A can see or finish it.
  const liveA = crypto.randomUUID();
  const live = await a.client.from("workouts").insert({ id: liveA, user_id: a.id, programme_id: "tailored-upper-lower", day_id: "tailored-upper-lower-0", title: "Upper A", performed_on: today, started_at: new Date(Date.now() - 600_000).toISOString(), finished_at: null }).select("finished_at").single();
  record("workouts", "saves a live workout", !live.error && live.data?.finished_at === null, live.error?.message);
  const second = await a.client.from("workouts").insert({ user_id: a.id, programme_id: "x", day_id: "x", title: "Second", performed_on: today, finished_at: null }).select("id");
  record("workouts", "one live workout at a time", second.error !== null);
  const startedAt = new Date(Date.now() - 300_000).toISOString();
  const timed = await a.client.from("workout_sets").insert([
    { user_id: a.id, workout_id: liveA, exercise_position: 0, set_position: 0, exercise_id: "bench-press", exercise_name: "Barbell bench press", weight_kg: 40, reps: 10, set_type: "warmup", completed_at: startedAt },
    { user_id: a.id, workout_id: liveA, exercise_position: 0, set_position: 1, exercise_id: "bench-press", exercise_name: "Barbell bench press", weight_kg: 80, reps: 8, set_type: "working", started_at: startedAt, completed_at: new Date(Date.now() - 260_000).toISOString(), rest_seconds: 95 },
  ]).select("is_warmup, rest_seconds, started_at");
  record("workout_sets", "saves set timing and warm-ups", !timed.error && timed.data?.[0]?.is_warmup === true && timed.data?.[1]?.is_warmup === false && timed.data?.[1]?.rest_seconds === 95, timed.error?.message);
  const backwards = await a.client.from("workout_sets").insert({ user_id: a.id, workout_id: liveA, exercise_position: 0, set_position: 2, exercise_id: "bench-press", exercise_name: "Barbell bench press", started_at: today + "T10:00:00Z", completed_at: today + "T09:00:00Z" }).select("id");
  record("workout_sets", "a set cannot end before it starts", backwards.error !== null);
  const forgedWarmup = await a.client.from("workout_sets").update({ is_warmup: true } as never).eq("workout_id", liveA).eq("set_position", 1).select("id");
  record("workout_sets", "is_warmup follows set_type", forgedWarmup.error !== null);
  const peek = await b.client.from("workouts").select("id").eq("id", liveA);
  record("workouts", "B cannot see A's live workout", !peek.error && peek.data?.length === 0, peek.error?.message);
  const hijack = await b.client.from("workouts").update({ finished_at: new Date().toISOString(), auto_finished: true }).eq("id", liveA).select("id");
  record("workouts", "B cannot finish A's live workout", hijack.error !== null || hijack.data?.length === 0);
  const sneak = await b.client.from("workout_sets").insert({ user_id: b.id, workout_id: liveA, exercise_position: 1, set_position: 0, exercise_id: "squat", exercise_name: "Squat" }).select("id");
  record("workout_sets", "B cannot add a set to A's live workout", sneak.error !== null);
  const finished = await a.client.from("workouts").update({ finished_at: new Date(Date.now() - 200_000).toISOString(), auto_finished: true }).eq("id", liveA).select("auto_finished").single();
  record("workouts", "A can auto-finish own workout", !finished.error && finished.data?.auto_finished === true, finished.error?.message);
  const feedback = await a.client.from("session_feedback").upsert({ user_id: a.id, workout_id: liveA, day_id: "tailored-upper-lower-0", feedback_on: today, feeling: "hard" }, { onConflict: "workout_id" }).select("id");
  const again = await a.client.from("session_feedback").upsert({ user_id: a.id, workout_id: liveA, day_id: "tailored-upper-lower-0", feedback_on: today, feeling: "easy" }, { onConflict: "workout_id" }).select("feeling").single();
  const count = await admin.from("session_feedback").select("id").eq("workout_id", liveA);
  record("session_feedback", "one answer per workout", !feedback.error && !again.error && again.data?.feeling === "easy" && count.data?.length === 1, feedback.error?.message ?? again.error?.message);
  const foreignFeedback = await b.client.from("session_feedback").upsert({ user_id: b.id, workout_id: liveA, day_id: "x", feedback_on: today, feeling: "easy" }, { onConflict: "workout_id" }).select("id");
  record("session_feedback", "B cannot answer for A's workout", foreignFeedback.error !== null);

  // public_profiles is a friend's card: until they are friends, A sees only their own.
  const card = await a.client.from("public_profiles").select("id");
  record("public_profiles", "shows no one but friends", !card.error && card.data.length === 1 && card.data[0]?.id === a.id, card.error?.message);

  // Muscle weights: built-in rows for every member, a custom exercise's rows for its owner only, written only by the
  // trigger on custom_exercises. Members cannot write any row, their own included.
  const customA = rowsA["custom_exercises"]!;
  const customB = rowsB["custom_exercises"]!;
  const musclesOf = (client: SupabaseClient, id: string) => client.from("exercise_muscles").select("id, region, weight, user_id").eq("custom_exercise_id", id).order("region");
  const ownMuscles = await musclesOf(a.client, customA.id);
  record("exercise_muscles", "reads own custom rows, weighted by the trigger", !ownMuscles.error && JSON.stringify(ownMuscles.data?.map((r) => [r.region, r.weight])) === JSON.stringify([["gluteal", 0.5], ["quadriceps", 1]]), ownMuscles.error?.message ?? JSON.stringify(ownMuscles.data));
  const theirMuscles = await musclesOf(a.client, customB.id);
  const theirCount = (await musclesOf(admin, customB.id)).data?.length ?? 0;
  record("exercise_muscles", "cannot read B", !theirMuscles.error && theirMuscles.data?.length === 0 && theirCount === 2, theirMuscles.error?.message);
  const muscleScan = await a.client.from("exercise_muscles").select("user_id").not("user_id", "is", null);
  record("exercise_muscles", "full scan shows only own custom rows", !muscleScan.error && (muscleScan.data ?? []).length > 0 && (muscleScan.data ?? []).every((r) => r.user_id === a.id), muscleScan.error?.message);
  const builtIn = await a.client.from("exercise_muscles").select("region, weight").eq("exercise_id", "bench-press").order("weight", { ascending: false });
  record("exercise_muscles", "reads built-in rows", !builtIn.error && builtIn.data?.[0]?.region === "chest" && builtIn.data?.[0]?.weight === 1, builtIn.error?.message);
  const muscleInsert = await a.client.from("exercise_muscles").insert({ exercise_id: `custom-${customA.id}`, custom_exercise_id: customA.id, user_id: a.id, region: "biceps", weight: 1 }).select("id");
  record("exercise_muscles", "cannot insert own rows", muscleInsert.error?.code === "42501", muscleInsert.error?.message ?? "insert allowed");
  const muscleInsertB = await a.client.from("exercise_muscles").insert({ exercise_id: `custom-${customB.id}`, custom_exercise_id: customB.id, user_id: b.id, region: "biceps", weight: 1 }).select("id");
  record("exercise_muscles", "cannot insert as B", muscleInsertB.error?.code === "42501", muscleInsertB.error?.message ?? "insert allowed");
  const builtInInsert = await a.client.from("exercise_muscles").insert({ exercise_id: "bench-press", region: "calves", weight: 1 }).select("id");
  record("exercise_muscles", "cannot add built-in rows", builtInInsert.error?.code === "42501", builtInInsert.error?.message ?? "insert allowed");
  const ownRowId = ownMuscles.data?.[0]?.id ?? "";
  const muscleUpdate = await a.client.from("exercise_muscles").update({ weight: 1 }).eq("id", ownRowId).select("id");
  const ownAfter = await admin.from("exercise_muscles").select("weight").eq("id", ownRowId).single();
  record("exercise_muscles", "cannot change own rows", muscleUpdate.error?.code === "42501" && ownAfter.data?.weight === 0.5, muscleUpdate.error?.message ?? "update allowed");
  const builtInUpdate = await a.client.from("exercise_muscles").update({ weight: 0.5 }).eq("exercise_id", "bench-press").eq("region", "chest").select("id");
  const chestAfter = await admin.from("exercise_muscles").select("weight").eq("exercise_id", "bench-press").eq("region", "chest").single();
  record("exercise_muscles", "cannot change built-in rows", builtInUpdate.error?.code === "42501" && chestAfter.data?.weight === 1, builtInUpdate.error?.message ?? "update allowed");
  const muscleDelete = await a.client.from("exercise_muscles").delete().eq("id", ownRowId).select("id");
  const builtInDelete = await a.client.from("exercise_muscles").delete().eq("exercise_id", "bench-press").select("id");
  const benchLeft = (await admin.from("exercise_muscles").select("id").eq("exercise_id", "bench-press")).data?.length ?? 0;
  record("exercise_muscles", "cannot delete own or built-in rows", muscleDelete.error?.code === "42501" && builtInDelete.error?.code === "42501" && (await musclesOf(admin, customA.id)).data?.length === 2 && benchLeft === 3, `${muscleDelete.error?.message ?? "delete allowed"} / ${builtInDelete.error?.message ?? "delete allowed"}`);
  // Editing the exercise's muscles rewrites its rows; a name that is not a region is refused.
  await a.client.from("custom_exercises").update({ primary_muscles: ["trapezius"], secondary_muscles: ["forearm", "trapezius"] }).eq("id", customA.id);
  const edited = await musclesOf(a.client, customA.id);
  record("exercise_muscles", "follows the exercise's muscles", JSON.stringify(edited.data?.map((r) => [r.region, r.weight])) === JSON.stringify([["trapezius", 1], ["forearm", 0.5]]), JSON.stringify(edited.data));
  const badRegion = await a.client.from("custom_exercises").update({ primary_muscles: ["quads"] }).eq("id", customA.id).select("id");
  record("custom_exercises", "muscles must be body regions", badRegion.error?.code === "23514", badRegion.error?.message ?? "update allowed");

  // Muscle levels come only from game-sync.
  const levelA = rowsA["muscle_levels"]!;
  const levelWrite = await a.client.from("muscle_levels").update({ level: "elite", score: 4 }).eq("id", levelA.id).select("id");
  const levelAfter = await admin.from("muscle_levels").select("level").eq("id", levelA.id).single();
  record("muscle_levels", "cannot change own level", levelWrite.error?.code === "42501" && levelAfter.data?.level === "intermediate", levelWrite.error?.message ?? "update allowed");
  const levelInsert = await a.client.from("muscle_levels").insert({ user_id: a.id, region: "chest", level: "elite", score: 4, basis: "strength", status: "level" }).select("id");
  record("muscle_levels", "cannot add own level", levelInsert.error?.code === "42501", levelInsert.error?.message ?? "insert allowed");

  // Strength standards: every member reads the whole table, nobody writes it.
  const standards = await a.client.from("strength_standards").select("*", { count: "exact", head: true });
  record("strength_standards", "members read every row", !standards.error && standards.count === 1296, standards.error?.message ?? String(standards.count));
  const standardWrite = await a.client.from("strength_standards").update({ elite: 0.1 }).eq("lift", "squat").select("id");
  record("strength_standards", "members cannot change it", standardWrite.error?.code === "42501", standardWrite.error?.message ?? "update allowed");

  // A progress photo row can only point into its owner's folder.
  const pathIntoB = await a.client.from("progress_photos").insert({ user_id: a.id, taken_on: today, pose: "side", storage_path: `${b.id}/x.jpg`, local_only: false }).select("id");
  record("progress_photos", "storage path must be in own folder", pathIntoB.error?.code === "23514", pathIntoB.error?.message ?? "insert allowed");
  const localWithPath = await a.client.from("progress_photos").insert({ user_id: a.id, taken_on: today, pose: "side", storage_path: `${a.id}/x.jpg`, local_only: true }).select("id");
  record("progress_photos", "a phone-only photo has no server file", localWithPath.error?.code === "23514", localWithPath.error?.message ?? "insert allowed");

  // Users cannot approve their own avatar.
  await a.client.from("profiles").update({ avatar_path: `${a.id}/avatar.jpg`, avatar_status: "approved" }).eq("id", a.id);
  const avatar = await admin.from("profiles").select("avatar_status").eq("id", a.id).single();
  record("profiles", "cannot self-approve avatar", avatar.data?.avatar_status === "pending");

  // Signed-out visitors see nothing.
  const anon = createClient(url, publishable, { auth: { persistSession: false } });
  for (const table of ["profiles", "food_logs", "workouts", "public_profiles", "foods", "exercise_muscles", "progress_photos", "known_lifts", "music_preferences", "muscle_levels", "strength_standards", "posts", "post_photos", "post_likes", "post_comments", "friendships", "blocks", "reports"]) {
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

  // Progress photos: private bucket, own folder only, short-lived signed links only for the owner.
  const jpeg = () => new Blob([new Uint8Array([255, 216, 255, 224])], { type: "image/jpeg" });
  await admin.storage.from("progress-photos").upload(`${b.id}/b.jpg`, jpeg(), { upsert: true });
  const photoOfB = await a.client.storage.from("progress-photos").download(`${b.id}/b.jpg`);
  record("storage.progress-photos", "cannot read B's photo", photoOfB.error !== null);
  const signB = await a.client.storage.from("progress-photos").createSignedUrl(`${b.id}/b.jpg`, 60);
  record("storage.progress-photos", "cannot sign a link to B's photo", signB.error !== null || !signB.data?.signedUrl);
  const listB = await a.client.storage.from("progress-photos").list(b.id);
  record("storage.progress-photos", "cannot list B's folder", (listB.data ?? []).length === 0);
  const ownPhoto = await a.client.storage.from("progress-photos").upload(`${a.id}/a.jpg`, jpeg(), { upsert: true });
  record("storage.progress-photos", "can upload to own folder", ownPhoto.error === null, ownPhoto.error?.message);
  const signOwn = await a.client.storage.from("progress-photos").createSignedUrl(`${a.id}/a.jpg`, 60);
  record("storage.progress-photos", "can sign a short link to own photo", !signOwn.error && Boolean(signOwn.data?.signedUrl) && (await fetch(signOwn.data!.signedUrl)).ok, signOwn.error?.message);
  const intoB = await a.client.storage.from("progress-photos").upload(`${b.id}/evil.jpg`, jpeg(), { upsert: true });
  record("storage.progress-photos", "cannot upload to B's folder", intoB.error !== null);
  const deleteB = await a.client.storage.from("progress-photos").remove([`${b.id}/b.jpg`]);
  const stillThere = await admin.storage.from("progress-photos").list(b.id);
  record("storage.progress-photos", "cannot delete B's photo", (deleteB.data ?? []).length === 0 && (stillThere.data ?? []).some((f) => f.name === "b.jpg"));
  const publicUrl = admin.storage.from("progress-photos").getPublicUrl(`${a.id}/a.jpg`).data.publicUrl;
  record("storage.progress-photos", "no public link works", !(await fetch(publicUrl)).ok);
  const anonPhoto = await createClient(url, publishable, { auth: { persistSession: false } }).storage.from("progress-photos").download(`${a.id}/a.jpg`);
  record("storage.progress-photos", "signed-out visitors cannot read photos", anonPhoto.error !== null);

  await squad(a, b, c, rowsB);
  await squadPartTwo();
  await dateOfBirth();
  await youthBody();
}

/**
 * Under 18s on the profile itself, as core's checkTarget and checkEntry have it: no weight target below their current
 * weight (or with a lose goal), and no body fat. Clearing either is always allowed, and adults are not affected.
 */
async function youthBody() {
  const teen = await createUser("youth-body", `${new Date().getUTCFullYear() - 17}-01-01`);
  const adult = await createUser("adult-body");
  users.push(teen.id, adult.id);
  const profile = async (id: string) => (await admin.from("profiles").select("target_weight_kg, body_fat_pct").eq("id", id).single()).data;
  for (const m of [teen, adult]) {
    await m.client.from("profiles").update({ goal: "build", weight_kg: 70 }).eq("id", m.id);
    await m.client.from("weigh_ins").insert({ user_id: m.id, weighed_on: today, weight_kg: 60 });
  }

  const down = await teen.client.from("profiles").update({ target_weight_kg: 55 }).eq("id", teen.id).select("id");
  record("profiles", "under 18s cannot set a target below their weight", down.error !== null && (await profile(teen.id))?.target_weight_kg === null, down.error?.message ?? "saved");
  const up = await teen.client.from("profiles").update({ target_weight_kg: 63, target_date: "2027-12-01" }).eq("id", teen.id).select("id");
  record("profiles", "under 18s can aim to gain", !up.error && Number((await profile(teen.id))?.target_weight_kg) === 63, up.error?.message);
  const steady = await teen.client.from("profiles").update({ target_weight_kg: 60, target_date: null }).eq("id", teen.id).select("id");
  record("profiles", "under 18s can aim to keep steady", !steady.error && Number((await profile(teen.id))?.target_weight_kg) === 60, steady.error?.message);
  const lose = await teen.client.from("profiles").update({ goal: "lose", target_weight_kg: 61 }).eq("id", teen.id).select("id");
  record("profiles", "under 18s cannot hold a target with a lose goal", lose.error !== null && Number((await profile(teen.id))?.target_weight_kg) === 60, lose.error?.message ?? "saved");
  const clear = await teen.client.from("profiles").update({ target_weight_kg: null, target_date: null }).eq("id", teen.id).select("id");
  record("profiles", "under 18s can clear a target", !clear.error && (await profile(teen.id))?.target_weight_kg === null, clear.error?.message);
  const adultDown = await adult.client.from("profiles").update({ goal: "lose", target_weight_kg: 57 }).eq("id", adult.id).select("id");
  record("profiles", "adults can aim to lose", !adultDown.error && Number((await profile(adult.id))?.target_weight_kg) === 57, adultDown.error?.message);

  const fat = await teen.client.from("profiles").update({ body_fat_pct: 15 }).eq("id", teen.id).select("id");
  record("profiles", "under 18s cannot write body fat on the profile", fat.error !== null && (await profile(teen.id))?.body_fat_pct === null, fat.error?.message ?? "saved");
  const muscle = await teen.client.from("body_measurements").insert({ user_id: teen.id, measured_on: today, muscle_pct: 40 }).select("id");
  record("profiles", "under 18s still save skeletal muscle", !muscle.error, muscle.error?.message);
  // A support correction can make someone under 18 who has body fat saved: it stays, and clearing it still works.
  const corrected = await createUser("corrected");
  users.push(corrected.id);
  await admin.from("body_measurements").insert({ user_id: corrected.id, measured_on: today, body_fat_pct: 20 });
  await admin.from("profiles").update({ date_of_birth: `${new Date().getUTCFullYear() - 17}-01-01` }).eq("id", corrected.id);
  const held = (await profile(corrected.id))?.body_fat_pct;
  const kept = await corrected.client.from("profiles").update({ first_name: "Kept" }).eq("id", corrected.id).select("id");
  const stillThere = (await profile(corrected.id))?.body_fat_pct;
  const cleared = await corrected.client.from("profiles").update({ body_fat_pct: null }).eq("id", corrected.id).select("id");
  record("profiles", "a saved body fat is left alone, and can be cleared", Number(held) === 20 && !kept.error && Number(stillThere) === 20 && !cleared.error && (await profile(corrected.id))?.body_fat_pct === null, kept.error?.message ?? cleared.error?.message ?? `${held} ${stillThere}`);
  const fatAgain = await admin.from("profiles").update({ body_fat_pct: 22 }).eq("id", corrected.id).select("id");
  record("profiles", "nor can an import write it for an under 18", fatAgain.error !== null, fatAgain.error?.message ?? "saved");
  const adultFat = await adult.client.from("body_measurements").insert({ user_id: adult.id, measured_on: today, body_fat_pct: 18 }).select("id");
  record("profiles", "adults' body fat still reaches the profile", !adultFat.error && Number((await profile(adult.id))?.body_fat_pct) === 18, adultFat.error?.message);
}

/**
 * The date of birth is set once, at sign-up or by start_profile, and every age rule on the server trusts it. A member
 * cannot change, clear or backdate it, or delete their profile to make it again: only the service role corrects it.
 */
async function dateOfBirth() {
  const born = `${new Date().getUTCFullYear() - 17}-01-01`;
  const teen = await createUser("dob", born);
  users.push(teen.id);
  const dob = async () => (await admin.from("profiles").select("date_of_birth, age_band").eq("id", teen.id).single()).data;

  const older = await teen.client.from("profiles").update({ date_of_birth: "1990-01-01" }).eq("id", teen.id).select("id");
  record("profiles", "a member cannot change their date of birth", older.error?.hint === "date_of_birth_locked" && (await dob())?.date_of_birth === born, older.error?.message ?? "changed");
  const join = await teen.client.from("fuel_waitlist").insert({ user_id: teen.id }).select("id");
  record("profiles", "an under 18 who tried is still treated as under 18", join.error !== null && (await dob())?.age_band === "16-17", join.error?.code ?? "joined the 18+ waitlist");
  const cleared = await teen.client.from("profiles").update({ date_of_birth: null as unknown as string }).eq("id", teen.id).select("id");
  record("profiles", "a member cannot clear their date of birth", cleared.error?.hint === "date_of_birth_locked" && (await dob())?.date_of_birth === born, cleared.error?.message ?? "cleared");
  const younger = await teen.client.from("profiles").update({ date_of_birth: `${new Date().getUTCFullYear() - 10}-01-01` }).eq("id", teen.id).select("id");
  record("profiles", "a member cannot set one under 16", younger.error !== null && (await dob())?.date_of_birth === born, younger.error?.message ?? "changed");
  const upsert = await teen.client.from("profiles").upsert({ id: teen.id, date_of_birth: "1990-01-01", age_band: "18+" }).select("id");
  record("profiles", "nor by an upsert", upsert.error !== null && (await dob())?.date_of_birth === born, upsert.error?.message ?? "changed");
  const removed = await teen.client.from("profiles").delete().eq("id", teen.id).select("id");
  const remade = await teen.client.rpc("start_profile", { p_date_of_birth: "1990-01-01", p_first_name: "Again", p_marketing_consent: false });
  record("profiles", "a member cannot delete their profile to make it again", (removed.error !== null || removed.data?.length === 0) && (await dob())?.date_of_birth === born, `${removed.error?.message ?? `${removed.data?.length} deleted`} / ${remade.error?.message ?? String(remade.data)}`);

  const fixed = await admin.from("profiles").update({ date_of_birth: "2000-01-01" }).eq("id", teen.id).select("date_of_birth, age_band").single();
  record("profiles", "the service role can correct it", !fixed.error && fixed.data?.date_of_birth === "2000-01-01" && fixed.data?.age_band === "18+", fixed.error?.message);
  const other = await teen.client.from("profiles").update({ first_name: "Still works" }).eq("id", teen.id).select("first_name");
  record("profiles", "other profile changes still save", !other.error && other.data?.[0]?.first_name === "Still works", other.error?.message);
}

type Member = Awaited<ReturnType<typeof createUser>>;

/** Squad: what friends see, what they never see, and that a block hides both people from each other. */
async function squad(a: Member, b: Member, c: Member, rowsB: Record<string, Row>) {
  const seen = async (who: Member, table: string, id: string) => ((await who.client.from(table).select("id").eq("id", id)).data ?? []).length === 1;
  const rpc = async (who: Member, name: string, args: Record<string, unknown> = {}) => (await who.client.rpc(name, args)).data as Array<Record<string, unknown>> | null;
  const post = rowsB["posts"]!.id;
  const photoPath = String(rowsB["post_photos"]!["path"]);
  const jpeg = () => new Blob([new Uint8Array([255, 216, 255, 224])], { type: "image/jpeg" });
  const bucket = (who: Member) => who.client.storage.from("post-photos");
  await admin.storage.from("post-photos").upload(photoPath, jpeg());
  const unopened = `${b.id}/${crypto.randomUUID()}.jpg`;
  await admin.storage.from("post-photos").upload(unopened, jpeg());
  await admin.from("post_photos").insert({ user_id: b.id, post_id: post, position: 1, path: unopened, width: 80, height: 60 });
  await admin.storage.from("post-photos").upload(`${b.id}/in-${crypto.randomUUID()}.jpg`, jpeg());
  const hidden = (await admin.from("posts").insert({ user_id: b.id, title: "Only me", workout: {}, visibility: "private" }).select().single()).data as Row;
  // The seeded hidden item was on B's own post, for B. It would hide it from nobody else.
  await admin.from("hidden_items").delete().eq("user_id", b.id);

  // Strangers.
  record("squad", "a stranger cannot like", (await a.client.from("post_likes").insert({ post_id: post })).error?.code === "42501");
  record("squad", "a stranger cannot read a photo", (await bucket(a).download(photoPath)).error !== null);
  record("squad", "a stranger's feed is their own", (await rpc(a, "squad_feed"))?.every((p) => p["user_id"] === a.id) === true);
  record("friendships", "cannot be made by hand", (await a.client.from("friendships").insert({ requester_id: b.id, addressee_id: a.id, status: "accepted" })).error?.code === "42501");

  // A request, and what it shows.
  const asked = await a.client.rpc("send_friend_request", { target: b.id });
  record("friendships", "a request is sent", asked.data === "pending", asked.error?.message);
  record("friendships", "cannot accept your own request", (await a.client.rpc("accept_friend_request", { requester: b.id })).data === false && (await a.client.rpc("accept_friend_request", { requester: a.id })).data === false);
  record("friendships", "cannot be marked accepted by hand", (await a.client.from("friendships").update({ status: "accepted" }).eq("requester_id", a.id)).error?.code === "42501");
  const request = (await rpc(b, "squad_people"))?.find((p) => p["id"] === a.id);
  record("friendships", "a request shows no level, streak or XP", request?.["relation"] === "incoming" && request["level"] === null && request["streak"] === null && request["weekly_xp"] === null, JSON.stringify(request));
  record("posts", "a request does not open a post", !(await seen(a, "posts", post)));
  record("friendships", "others cannot see a request", ((await c.client.from("friendships").select("id")).data ?? []).length === 0);
  record("friendships", "is accepted", (await b.client.rpc("accept_friend_request", { requester: a.id })).data === true);

  // Friends.
  record("posts", "friends see a friends post", await seen(a, "posts", post));
  record("posts", "friends cannot see an Only me post", !(await seen(a, "posts", hidden.id)) && await seen(b, "posts", hidden.id));
  record("posts", "nor with its id in the feed", (await rpc(a, "squad_feed", { only_post: hidden.id }))?.length === 0);
  record("post_photos", "friends see its photos", !(await bucket(a).download(photoPath)).error);
  const uploads = await admin.storage.from("post-photos").list(b.id);
  const raw = uploads.data?.find((f) => f.name.startsWith("in-"))?.name;
  record("post_photos", "never the photo as it was uploaded", raw !== undefined && (await bucket(a).download(`${b.id}/${raw}`)).error !== null && (await bucket(b).download(`${b.id}/${raw}`)).error !== null);
  record("post_photos", "cannot upload to a friend's folder", (await bucket(a).upload(`${b.id}/in-${crypto.randomUUID()}.jpg`, jpeg())).error !== null);
  record("post_photos", "can upload for checking, but not as if checked", !(await bucket(a).upload(`${a.id}/in-${crypto.randomUUID()}.jpg`, jpeg())).error && (await bucket(a).upload(`${a.id}/${crypto.randomUUID()}.jpg`, jpeg())).error !== null);
  record("post_comments", "friends see comments", (await rpc(a, "squad_comments", { post }))?.length === 1);
  record("post_likes", "friends can like, once", !(await a.client.from("post_likes").insert({ post_id: post })).error && (await a.client.from("post_likes").insert({ post_id: post })).error?.code === "23505");
  record("post_likes", "nobody likes as someone else", (await a.client.from("post_likes").insert({ post_id: post, user_id: b.id })).error?.code === "42501");
  record("post_comments", "cannot skip the words filter", (await a.client.from("post_comments").insert({ post_id: post, user_id: a.id, body: "hi" })).error?.code === "42501");
  record("posts", "cannot skip the words filter", (await a.client.from("posts").insert({ user_id: a.id, title: "x", workout: {} })).error?.code === "42501" && (await a.client.from("posts").update({ caption: "x" }).eq("user_id", a.id)).error?.code === "42501");
  const card = await a.client.from("public_profiles").select("*").eq("id", b.id).single();
  record("public_profiles", "a friend's card has only the public columns", !card.error && JSON.stringify(Object.keys(card.data ?? {}).sort()) === JSON.stringify(["avatar_path", "first_name", "id", "level", "streak", "username"]), card.error?.message);
  for (const table of ["profiles", "settings", "game_state", "food_logs", "water_logs", "weigh_ins", "sleep_logs", "progress_photos", "daily_progress", "workouts", "workout_sets", "muscle_levels", "calorie_adjustments", "body_measurements", "plan_checkins"]) record(table, "a friend still cannot read it", !(await seen(a, table, rowsB[table]!.id)));

  // Reports and hiding.
  const comment = rowsB["post_comments"]!.id;
  const reported = await a.client.rpc("report_item", { what: "comment", subject: comment, why: "bullying" });
  record("reports", "a report is saved, and hides the comment from the reporter", !reported.error && (await rpc(a, "squad_comments", { post }))?.length === 0 && (await rpc(b, "squad_comments", { post }))?.length === 1, reported.error?.message);
  record("reports", "the person reported cannot see it", ((await b.client.from("reports").select("id").eq("subject_id", comment)).data ?? []).length === 0);
  record("reports", "cannot be written by hand", (await a.client.from("reports").insert({ kind: "post", subject_id: post, reason: "spam" })).error?.code === "42501");
  await admin.from("posts").update({ removed_at: new Date().toISOString() }).eq("id", post);
  record("posts", "a post taken down is gone for friends", !(await seen(a, "posts", post)));
  await admin.from("posts").update({ removed_at: null }).eq("id", post);

  // Switches.
  await b.client.from("settings").update({ posts_on: false }).eq("user_id", b.id);
  record("posts", "posts off hides them from friends", !(await seen(a, "posts", post)));
  await b.client.from("settings").update({ posts_on: true, squad_on: false }).eq("user_id", b.id);
  record("squad", "Squad off hides the member", !(await seen(a, "posts", post)) && (await rpc(a, "squad_people"))?.length === 0);
  await b.client.from("settings").update({ squad_on: true }).eq("user_id", b.id);

  // Blocks. C was blocked by both at the start.
  record("blocks", "someone blocked sees no post, and finds nobody", !(await seen(c, "posts", post)) && (await rpc(c, "squad_feed"))?.length === 0 && (await rpc(c, "squad_people"))?.length === 0);
  const toNobody = await c.client.rpc("send_friend_request", { target: crypto.randomUUID() });
  const toBlocker = await c.client.rpc("send_friend_request", { target: a.id });
  record("blocks", "a block cannot be told from nobody being there", toBlocker.error !== null && toBlocker.error.message === toNobody.error?.message, toBlocker.error?.message);
  const blocked = await b.client.from("blocks").insert({ user_id: b.id, blocked_id: a.id });
  record("blocks", "a friend can be blocked", !blocked.error, blocked.error?.message);
  const aPost = (await admin.from("posts").select("id").eq("user_id", a.id).limit(1).single()).data!.id;
  for (const [who, other, theirs] of [[a, b, post], [b, a, aPost]] as const) {
    const side = who === a ? "the one blocked" : "the one who blocked";
    record("blocks", `${side} sees no post, photo, comment, like or card`, !(await seen(who, "posts", theirs)) && (await rpc(who, "squad_comments", { post: theirs }))?.length === 0 && ((await who.client.from("post_likes").select("id").eq("post_id", theirs)).data ?? []).length === 0 && ((await who.client.from("public_profiles").select("id").eq("id", other.id)).data ?? []).length === 0);
    record("blocks", `${side} cannot find or ask the other`, (await rpc(who, "squad_people"))?.length === 0 && (await who.client.rpc("send_friend_request", { target: other.id })).error !== null);
  }
  // By a new link, as the app does, and for a photo they never opened: storage may still have a copy of one they did.
  record("blocks", "the one blocked cannot open a photo", Boolean((await bucket(a).createSignedUrl(photoPath, 60)).error) && (await bucket(a).download(unopened)).error !== null && !(await bucket(b).download(unopened)).error);
  record("blocks", "the one blocked cannot see the block", ((await a.client.from("blocks").select("id").eq("user_id", b.id)).data ?? []).length === 0);
  await b.client.from("blocks").delete().eq("blocked_id", a.id);
  record("blocks", "unblocking does not make them friends again", !(await seen(a, "posts", post)) && (await rpc(a, "squad_people"))?.length === 0);

  // Under 18s start private.
  const young = await createUser("young", `${new Date().getUTCFullYear() - 17}-01-01`);
  users.push(young.id);
  // The Online Safety Act defaults, as core has them (socialDefaults).
  const SOCIAL = "squad_on, posts_on, messages_on, findable, hide_in_leagues";
  const theirSettings = (await young.client.from("settings").select(SOCIAL).single()).data;
  record("settings", "under 18s start with Squad, posts and messages off, not findable, hidden in leagues", JSON.stringify(theirSettings) === JSON.stringify(socialDefaults(17)), JSON.stringify(theirSettings));
  const adult = (await admin.from("settings").select(SOCIAL).eq("user_id", c.id).single()).data;
  record("settings", "adults start as core says", JSON.stringify(adult) === JSON.stringify(socialDefaults(30)), JSON.stringify(adult));
  record("squad", "with Squad off, nobody can ask them", (await a.client.rpc("send_friend_request", { target: young.id })).error !== null);
  record("leagues", "members cannot run the Monday reset", (await a.client.rpc("run_league_week")).error !== null);

  // The Fuel waitlist: an adult leaves and joins again with no admin help, an under 18 cannot join, and the row
  // holds no email or anything to change.
  const left = await a.client.from("fuel_waitlist").delete().eq("user_id", a.id).select("id");
  record("fuel_waitlist", "a member can leave", !left.error && left.data?.length === 1, left.error?.message);
  const rejoined = await a.client.from("fuel_waitlist").insert({ user_id: a.id }).select("user_id, created_at");
  record("fuel_waitlist", "a member can join again", !rejoined.error && rejoined.data?.length === 1, rejoined.error?.message);
  const moved = await a.client.from("fuel_waitlist").update({ created_at: "2020-01-01T00:00:00Z" }).eq("user_id", a.id).select("id");
  record("fuel_waitlist", "a member cannot change their place", moved.error !== null || (moved.data ?? []).length === 0, moved.error?.message);
  const youngJoin = await young.client.from("fuel_waitlist").insert({ user_id: young.id }).select("id");
  record("fuel_waitlist", "under 18s cannot join", youngJoin.error?.code === "42501", youngJoin.error ? youngJoin.error.code : "joined");

  // 4Core Plus: only the revenuecat webhook writes plus_entitlements. A member reads their own row and nobody else's,
  // and can never give themselves Plus, change its end, or remove it. The cap and event functions are server only.
  const end = new Date(Date.now() + 30 * 864e5).toISOString();
  const seededPlus = await admin.from("plus_entitlements").insert([
    { user_id: a.id, active: true, product: "plus:monthly", period_end: end, store: "play_store" },
    { user_id: b.id, active: true, product: "plus:annual", period_end: end, store: "app_store" },
  ]);
  record("plus_entitlements", "seeded by the server", !seededPlus.error, seededPlus.error?.message);
  const ownPlus = await a.client.from("plus_entitlements").select("user_id, active");
  record("plus_entitlements", "reads own row, and only that", !ownPlus.error && ownPlus.data?.length === 1 && ownPlus.data[0]?.user_id === a.id, ownPlus.error?.message ?? JSON.stringify(ownPlus.data));
  const theirPlus = await a.client.from("plus_entitlements").select("user_id").eq("user_id", b.id);
  record("plus_entitlements", "cannot read B", !theirPlus.error && theirPlus.data?.length === 0, theirPlus.error?.message);
  const selfGrant = await c.client.from("plus_entitlements").insert({ user_id: c.id, active: true, period_end: end }).select("user_id");
  record("plus_entitlements", "a member cannot give themselves Plus", selfGrant.error !== null, selfGrant.error ? selfGrant.error.code : "inserted");
  const extend = await a.client.from("plus_entitlements").update({ period_end: "2099-01-01T00:00:00Z" }).eq("user_id", a.id).select("user_id");
  const afterExtend = (await admin.from("plus_entitlements").select("period_end").eq("user_id", a.id).single()).data;
  record("plus_entitlements", "a member cannot change their own row", (extend.error !== null || (extend.data ?? []).length === 0) && Date.parse(afterExtend?.period_end ?? "") === Date.parse(end), extend.error?.message);
  const stopRenew = await a.client.from("plus_entitlements").update({ will_renew: false }).eq("user_id", a.id).select("user_id");
  const afterStop = (await admin.from("plus_entitlements").select("will_renew").eq("user_id", a.id).single()).data;
  record("plus_entitlements", "a member cannot change whether it renews", (stopRenew.error !== null || (stopRenew.data ?? []).length === 0) && afterStop?.will_renew === true, stopRenew.error?.message);
  const dropPlus = await a.client.from("plus_entitlements").delete().eq("user_id", a.id).select("user_id");
  const afterDrop = (await admin.from("plus_entitlements").select("user_id").eq("user_id", a.id)).data ?? [];
  record("plus_entitlements", "a member cannot delete their row", (dropPlus.error !== null || (dropPlus.data ?? []).length === 0) && afterDrop.length === 1, dropPlus.error?.message);
  for (const [fn, args] of [["ai_daily_cap", { p_user: a.id }], ["apply_plus_event", { p_user: a.id, p_active: true, p_product: "x", p_period_end: end, p_store: "other", p_event_at: new Date().toISOString() }], ["claim_ai_use", { p_user: a.id, p_kind: "coach", p_cap: 1000, p_per_minute: 1000 }]] as const) {
    const called = await a.client.rpc(fn as "ai_daily_cap", args as { p_user: string });
    record("plus_entitlements", `members cannot call ${fn}`, called.error !== null, called.error ? called.error.code : "called");
  }
  // The cap, on the server: 40 for an adult on Plus, 10 when it has ended, and 10 for an under 18 whatever the row says.
  const capA = (await admin.rpc("ai_daily_cap", { p_user: a.id })).data;
  record("plus_entitlements", "an adult on Plus gets 40 a day", capA === 40, String(capA));
  const capC = (await admin.rpc("ai_daily_cap", { p_user: c.id })).data;
  record("plus_entitlements", "an adult without Plus gets 10 a day", capC === 10, String(capC));
  await admin.from("plus_entitlements").insert({ user_id: young.id, active: true, product: "plus:monthly", period_end: end, store: "play_store" });
  const capYoung = (await admin.rpc("ai_daily_cap", { p_user: young.id })).data;
  record("plus_entitlements", "an under 18 gets 10 a day, whatever the row says", capYoung === 10, String(capYoung));
  await admin.from("plus_entitlements").update({ period_end: new Date(Date.now() - 1000).toISOString() }).eq("user_id", b.id);
  const capB = (await admin.rpc("ai_daily_cap", { p_user: b.id })).data;
  record("plus_entitlements", "an ended period gives 10 again", capB === 10, String(capB));
  // Events: newer wins, a repeat or an older one changes nothing, an unknown member is reported.
  const at = (ms: number) => new Date(ms).toISOString();
  const t0 = Date.now();
  const applyEvent = (active: boolean, eventAt: string, user = c.id) => admin.rpc("apply_plus_event", { p_user: user, p_active: active, p_product: "plus:monthly", p_period_end: end, p_store: "play_store", p_event_at: eventAt });
  record("plus_entitlements", "an event is applied", (await applyEvent(true, at(t0))).data === "applied");
  record("plus_entitlements", "the same event again changes nothing", (await applyEvent(true, at(t0))).data === "older");
  record("plus_entitlements", "an older event arriving late changes nothing", (await applyEvent(false, at(t0 - 60_000))).data === "older" && (await admin.from("plus_entitlements").select("active").eq("user_id", c.id).single()).data?.active === true);
  record("plus_entitlements", "a newer event wins", (await applyEvent(false, at(t0 + 60_000))).data === "applied" && (await admin.from("plus_entitlements").select("active").eq("user_id", c.id).single()).data?.active === false);
  record("plus_entitlements", "an unknown member is reported, nothing written", (await applyEvent(true, at(t0), crypto.randomUUID())).data === "unknown");

  // Plus records (for a dispute): what each member was shown when they tapped Subscribe, and the store events applied.
  // A member writes their own purchase record only through record_plus_purchase, which takes them from the session.
  // Nobody can write one for someone else, change one, or delete their own. The events are the webhook's alone.
  const plusShown = { p_copy_version: "test", p_product: "plus:annual", p_price_shown: "£37.99", p_price: 37.99, p_currency: "GBP", p_store: "play_store" };
  const ownRecord = await a.client.rpc("record_plus_purchase", plusShown);
  record("plus_purchase_records", "a member records what they were shown", !ownRecord.error && typeof ownRecord.data === "string", ownRecord.error?.message);
  const readOwn = await a.client.from("plus_purchase_records").select("id, user_id, price_shown");
  record("plus_purchase_records", "reads own records, and only those", !readOwn.error && (readOwn.data ?? []).length === 1 && readOwn.data![0]!.user_id === a.id, readOwn.error?.message ?? JSON.stringify(readOwn.data));
  const readTheirs = await b.client.from("plus_purchase_records").select("id").eq("user_id", a.id);
  record("plus_purchase_records", "cannot read A's", !readTheirs.error && (readTheirs.data ?? []).length === 0, readTheirs.error?.message);
  const plusForged = await b.client.from("plus_purchase_records").insert({ user_id: a.id, copy_version: "x", product: "plus:annual", price_shown: "£0", store: "play_store" }).select("id");
  record("plus_purchase_records", "cannot write a record for someone else", plusForged.error !== null, plusForged.error ? plusForged.error.code : "inserted");
  const direct = await a.client.from("plus_purchase_records").insert({ user_id: a.id, copy_version: "x", product: "plus:annual", price_shown: "£0", store: "play_store" }).select("id");
  record("plus_purchase_records", "cannot write their own except through the function", direct.error !== null, direct.error ? direct.error.code : "inserted");
  const changed = await a.client.from("plus_purchase_records").update({ price_shown: "£0" }).eq("user_id", a.id).select("id");
  const afterChange = (await admin.from("plus_purchase_records").select("price_shown").eq("user_id", a.id)).data ?? [];
  record("plus_purchase_records", "cannot change their own", (changed.error !== null || (changed.data ?? []).length === 0) && afterChange.every((r) => r.price_shown === "£37.99"), changed.error?.message);
  const removed = await a.client.from("plus_purchase_records").delete().eq("user_id", a.id).select("id");
  const afterRemove = (await admin.from("plus_purchase_records").select("id").eq("user_id", a.id)).data ?? [];
  record("plus_purchase_records", "cannot delete their own", (removed.error !== null || (removed.data ?? []).length === 0) && afterRemove.length === 1, removed.error?.message);
  const youngRecord = await young.client.rpc("record_plus_purchase", plusShown);
  record("plus_purchase_records", "an under 18 cannot record a purchase (never offered)", youngRecord.error !== null, youngRecord.error ? youngRecord.error.code : "recorded");
  const badProduct = await a.client.rpc("record_plus_purchase", { ...plusShown, p_product: "free_stuff" });
  record("plus_purchase_records", "only a Plus product", badProduct.error !== null, badProduct.error ? badProduct.error.code : "recorded");

  const event = { event_id: "rls-test-event", type: "INITIAL_PURCHASE", product: "plus:monthly", store: "play_store", price: 4.99, currency: "GBP", event_at: new Date().toISOString() };
  const seededEvent = await admin.from("plus_events").insert({ ...event, user_id: a.id });
  record("plus_events", "seeded by the server", !seededEvent.error, seededEvent.error?.message);
  const ownEvents = await a.client.from("plus_events").select("event_id, user_id");
  record("plus_events", "reads own events, and only those", !ownEvents.error && (ownEvents.data ?? []).length === 1 && ownEvents.data![0]!.user_id === a.id, ownEvents.error?.message);
  const theirEvents = await b.client.from("plus_events").select("event_id").eq("user_id", a.id);
  record("plus_events", "cannot read A's", !theirEvents.error && (theirEvents.data ?? []).length === 0, theirEvents.error?.message);
  const fakeEvent = await b.client.from("plus_events").insert({ ...event, event_id: "forged", user_id: b.id }).select("event_id");
  record("plus_events", "a member cannot add an event", fakeEvent.error !== null, fakeEvent.error ? fakeEvent.error.code : "inserted");
  const editEvent = await a.client.from("plus_events").update({ price: 0 }).eq("user_id", a.id).select("event_id");
  record("plus_events", "a member cannot change an event", editEvent.error !== null || (editEvent.data ?? []).length === 0, editEvent.error?.message);
  const dropEvent = await a.client.from("plus_events").delete().eq("user_id", a.id).select("event_id");
  const eventsLeft = (await admin.from("plus_events").select("event_id").eq("user_id", a.id)).data ?? [];
  record("plus_events", "a member cannot delete an event", (dropEvent.error !== null || (dropEvent.data ?? []).length === 0) && eventsLeft.length === 1, dropEvent.error?.message);

  // Body metrics: under 18s track weight and skeletal muscle only, never body fat or waist. The profile keeps the
  // latest body fat for targets.
  const youngFat = await young.client.from("body_measurements").insert({ user_id: young.id, measured_on: today, body_fat_pct: 15 }).select("id");
  record("body_measurements", "under 18s cannot save body fat", youngFat.error !== null, youngFat.error ? youngFat.error.code : "saved");
  const youngWaist = await young.client.from("body_measurements").insert({ user_id: young.id, measured_on: today, waist_cm: 70 }).select("id");
  record("body_measurements", "under 18s cannot save a waist", youngWaist.error !== null, youngWaist.error ? youngWaist.error.code : "saved");
  const youngMuscle = await young.client.from("body_measurements").insert({ user_id: young.id, measured_on: today, muscle_pct: 40 }).select("id");
  record("body_measurements", "under 18s can save skeletal muscle", !youngMuscle.error && youngMuscle.data?.length === 1, youngMuscle.error?.message);
  const fat = (await a.client.from("profiles").select("body_fat_pct").eq("id", a.id).single()).data;
  record("profiles", "the profile keeps the latest body fat", Number(fat?.body_fat_pct) === 20, JSON.stringify(fat));
  const empty = await a.client.from("body_measurements").insert({ user_id: a.id, measured_on: "2026-01-01" }).select("id");
  record("body_measurements", "a reading needs at least one value", empty.error !== null, empty.error?.code);
  // Public share links: a member reads their own, but cannot make, change or delete one by hand (only the squad
  // function, after its checks). Only the share-page function (service role) reads a live link through
  // public_share_link, and nothing of a deleted one. The pictures are private: only the owner may read their own.
  const link = (await admin.from("share_links").select("id").eq("user_id", a.id).single()).data as Row;
  const forged = linkId();
  const ownLink = await a.client.from("share_links").insert({ id: forged, user_id: a.id, kind: "league", card: "league", image_path: `${forged}.jpg`, width: 1080, height: 1920 }).select("id");
  record("share_links", "a member cannot make a link by hand", ownLink.error?.code === "42501", ownLink.error ? ownLink.error.code : "inserted");
  const retitled = await a.client.from("share_links").update({ title: "Changed", deleted_at: null }).eq("id", link.id).select("id");
  record("share_links", "a member cannot change a link by hand", retitled.error !== null || (retitled.data ?? []).length === 0, retitled.error?.message);
  const anon = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const anonTable = await anon.from("share_links").select("id").eq("id", link.id);
  record("share_links", "the public cannot read the table", anonTable.error !== null || (anonTable.data ?? []).length === 0, anonTable.error?.message);
  const anonRead = await anon.rpc("public_share_link", { link_id: link.id });
  record("share_links", "the public cannot call public_share_link itself (only share-page)", anonRead.error !== null || (anonRead.data ?? []).length === 0, anonRead.error?.code ?? JSON.stringify(anonRead.data));
  const memberRead = await b.client.rpc("public_share_link", { link_id: link.id });
  record("share_links", "nor can a signed-in member", memberRead.error !== null || (memberRead.data ?? []).length === 0, memberRead.error?.code ?? JSON.stringify(memberRead.data));
  const anonPicture = await anon.storage.from("share-cards").download(`${link.id}.jpg`);
  record("share_links", "the public cannot read a picture from storage", anonPicture.error !== null, anonPicture.error?.message ?? "read");
  const otherPicture = await b.client.storage.from("share-cards").createSignedUrl(`${link.id}.jpg`, 60);
  record("share_links", "another member cannot sign a link to someone's picture", otherPicture.error !== null || !otherPicture.data?.signedUrl, otherPicture.error?.message ?? "signed");
  const listed = await a.client.storage.from("share-cards").list("");
  record("share_links", "nobody can list the bucket's other pictures", (listed.data ?? []).every((f) => f.name === `${link.id}.jpg`), JSON.stringify(listed.data?.map((f) => f.name)));
  const publicRead = await admin.rpc("public_share_link", { link_id: link.id });
  const shown = (publicRead.data ?? [])[0] as Record<string, unknown> | undefined;
  record("share_links", "share-page reads a live link, its public fields only", !publicRead.error && shown?.["title"] === "Gold league" && !("user_id" in (shown ?? {})) && !("id" in (shown ?? {})), publicRead.error?.message ?? JSON.stringify(shown));
  record("share_links", "the public link carries the friend code for Join 4Core", typeof shown?.["friend_code"] === "string", JSON.stringify(shown));
  await admin.from("settings").update({ findable: false }).eq("user_id", a.id);
  const unfindable = ((await admin.rpc("public_share_link", { link_id: link.id })).data ?? [])[0] as Record<string, unknown> | undefined;
  record("share_links", "no friend code once they cannot be found", unfindable !== undefined && unfindable["friend_code"] === null, JSON.stringify(unfindable));
  await admin.from("settings").update({ findable: true }).eq("user_id", a.id);
  // A suspended member's links show nothing while the pause lasts.
  await admin.from("squad_suspensions").upsert({ user_id: a.id, until: new Date(Date.now() + 3_600_000).toISOString(), reason: "Test" });
  const paused = await admin.rpc("public_share_link", { link_id: link.id });
  record("share_links", "a suspended member's link shows nothing", !paused.error && (paused.data ?? []).length === 0, paused.error?.message ?? JSON.stringify(paused.data));
  await admin.from("squad_suspensions").delete().eq("user_id", a.id);
  const back = await admin.rpc("public_share_link", { link_id: link.id });
  record("share_links", "it shows again once the pause ends", (back.data ?? []).length === 1, back.error?.message);
  // Attempts are counted by claim_share_link only: a member cannot add or clear their own, and cannot call it.
  const ownTry = await a.client.from("share_link_attempts").insert({ user_id: a.id }).select("id");
  record("share_link_attempts", "a member cannot add an attempt", ownTry.error !== null, ownTry.error?.message ?? "insert allowed");
  const clearTries = await a.client.from("share_link_attempts").delete().eq("user_id", a.id).select("id");
  const triesLeft = await admin.from("share_link_attempts").select("id").eq("user_id", a.id);
  record("share_link_attempts", "a member cannot clear their attempts", (clearTries.error !== null || (clearTries.data ?? []).length === 0) && (triesLeft.data ?? []).length === 1, clearTries.error?.message);
  const claimed = await a.client.rpc("claim_share_link", { p_user: a.id, p_per_minute: 99, p_per_day: 99, p_live_max: 999 });
  record("share_link_attempts", "a member cannot claim an attempt directly", claimed.error !== null, claimed.error?.code ?? "claimed");
  await admin.from("share_links").update({ deleted_at: new Date().toISOString() }).eq("id", link.id);
  const gone = await admin.rpc("public_share_link", { link_id: link.id });
  record("share_links", "a deleted link shows nothing", !gone.error && (gone.data ?? []).length === 0, gone.error?.message);
  const unknown = await admin.rpc("public_share_link", { link_id: "%" });
  record("share_links", "a pattern is not a link", !unknown.error && (unknown.data ?? []).length === 0, unknown.error?.message);

  const notMonday = await a.client.from("plan_checkins").insert({ user_id: a.id, kind: "fewer-days", week_of: today === monday ? new Date(Date.now() + 86_400_000).toISOString().slice(0, 10) : today, decision: "kept", reason: "Test" }).select("id");
  record("plan_checkins", "a check-in is for a Monday-based week", notMonday.error !== null, notMonday.error?.code);
}

/**
 * Squad part 2: groups, chats, challenges and the moderation queue. Members only read the chats and groups they are
 * in, blocked members never reach each other, and nobody but an admin reads the queue.
 */
async function squadPartTwo() {
  const [d, e, f, g] = [await createUser("d"), await createUser("e"), await createUser("f"), await createUser("g")];
  users.push(d.id, e.id, f.id, g.id);
  const rows = async (who: Member, table: string, column: string, value: string) => (await who.client.from(table).select("*").eq(column, value)).data ?? [];
  const rpc = async (who: Member, name: string, args: Record<string, unknown> = {}) => who.client.rpc(name, args);
  const denied = (r: { error: { code?: string } | null; data?: unknown }) => r.error?.code === "42501" || (Array.isArray(r.data) && r.data.length === 0);
  // D and E are friends, and so are D and G. F knows nobody. E blocks G.
  await admin.from("friendships").insert([{ requester_id: d.id, addressee_id: e.id, status: "accepted", accepted_at: new Date().toISOString() }, { requester_id: d.id, addressee_id: g.id, status: "accepted", accepted_at: new Date().toISOString() }]);

  // Groups. Made by the squad edge function after its checks, never by hand.
  record("groups", "cannot be made by hand", (await d.client.from("groups").insert({ name: "Mine", invite_code: "AAAAAAAA" })).error?.code === "42501");
  const group = (await admin.from("groups").insert({ name: `RLS ${run}`, created_by: d.id }).select().single()).data as Row & { invite_code: string };
  await admin.from("group_members").insert({ group_id: group.id, user_id: d.id, role: "owner" });
  record("group_members", "cannot be joined by hand", (await e.client.from("group_members").insert({ group_id: group.id, user_id: e.id })).error?.code === "42501");
  record("groups", "outsiders cannot read a group", (await rows(e, "groups", "id", group.id)).length === 0 && (await rows(f, "groups", "id", group.id)).length === 0);
  record("groups", "the owner cannot rename it by hand", denied(await d.client.from("groups").update({ name: "Renamed" }).eq("id", group.id).select()));
  const invited = await rpc(d, "invite_to_group", { g: group.id, friend: f.id });
  record("group_invites", "only friends can be invited", invited.error !== null);
  record("group_invites", "a friend can be invited, and sees the group", !(await rpc(d, "invite_to_group", { g: group.id, friend: e.id })).error && (await rows(e, "groups", "id", group.id)).length === 1);
  record("group_invites", "others cannot see the invite", (await rows(f, "group_invites", "group_id", group.id)).length === 0);
  const joined = await rpc(e, "accept_group_invite", { g: group.id });
  record("group_members", "an invite is accepted", joined.data === true, joined.error?.message);
  const byCode = await rpc(g, "join_group_by_code", { code: group.invite_code });
  record("group_members", "joins by code", byCode.data === group.id, byCode.error?.message);
  record("group_members", "members see each other, outsiders see nobody", (await rows(d, "group_members", "group_id", group.id)).length === 3 && (await rows(f, "group_members", "group_id", group.id)).length === 0);
  await admin.from("blocks").insert({ user_id: e.id, blocked_id: g.id });
  record("group_members", "blocked members do not see each other", (await rows(e, "group_members", "group_id", group.id)).every((m) => m["user_id"] !== g.id) && (await rows(g, "group_members", "group_id", group.id)).every((m) => m["user_id"] !== e.id));
  record("group_members", "only the owner removes members", (await rpc(e, "remove_group_member", { g: group.id, member: g.id })).error?.code === "42501");

  // Chats. Messages are written only by the squad edge function.
  const chat = (await admin.from("chats").select("id").eq("group_id", group.id).single()).data!.id as string;
  record("chats", "a group's members are in its chat, nobody else", (await rows(e, "chats", "id", chat)).length === 1 && (await rows(f, "chats", "id", chat)).length === 0);
  record("messages", "cannot be sent by hand", (await d.client.from("messages").insert({ chat_id: chat, user_id: d.id, body: "hi" })).error?.code === "42501");
  const [fromD, fromG] = (await admin.from("messages").insert([{ chat_id: chat, user_id: d.id, body: "Morning all" }, { chat_id: chat, user_id: g.id, body: "From G" }]).select("id")).data!.map((m) => m.id as string) as [string, string];
  record("messages", "members read the chat, outsiders read nothing", (await rows(e, "messages", "chat_id", chat)).some((m) => m["id"] === fromD) && (await rows(f, "messages", "chat_id", chat)).length === 0);
  record("messages", "a blocked member's messages never arrive", !(await rows(e, "messages", "chat_id", chat)).some((m) => m["id"] === fromG) && (await rows(g, "messages", "id", fromD)).length === 1);
  const unread = ((await rpc(e, "my_chats")).data as Array<Record<string, unknown>> | null)?.find((x) => x["id"] === chat)?.["unread"];
  record("chat_members", "unread counts leave out blocked members", unread === 1, String(unread));
  record("chat_members", "marked read", !(await rpc(e, "mark_chat_read", { chat })).error && ((await rpc(e, "my_chats")).data as Array<Record<string, unknown>>).find((x) => x["id"] === chat)?.["unread"] === 0);
  record("chat_members", "cannot mark someone else's read", denied(await e.client.from("chat_members").update({ muted: true }).eq("user_id", d.id).eq("chat_id", chat).select()));
  record("message_reactions", "members react", !(await rpc(e, "react_to_message", { message: fromD, reaction: "fire" })).error && (await rows(d, "message_reactions", "message_id", fromD)).length === 1);
  record("message_reactions", "outsiders cannot react or see them", (await f.client.from("message_reactions").insert({ message_id: fromD, reaction: "fire" })).error?.code === "42501" && (await rows(f, "message_reactions", "message_id", fromD)).length === 0);
  record("message_reactions", "blocked members do not see each other's", (await rows(g, "message_reactions", "message_id", fromD)).length === 0);
  record("message_reactions", "nobody reacts as someone else", (await f.client.from("message_reactions").insert({ message_id: fromD, reaction: "love", user_id: e.id })).error?.code === "42501");
  const direct = await rpc(d, "open_direct_chat", { friend: e.id });
  record("chats", "friends open a direct chat; strangers cannot", typeof direct.data === "string" && (await rpc(f, "open_direct_chat", { friend: d.id })).error !== null, direct.error?.message);
  record("chats", "blocked members cannot open one", (await rpc(e, "open_direct_chat", { friend: g.id })).error !== null);
  await admin.from("messages").insert({ chat_id: direct.data, user_id: d.id, body: "Just us" });
  record("messages", "a direct chat is for its two members", (await rows(e, "messages", "chat_id", direct.data as string)).length === 1 && (await rows(g, "messages", "chat_id", direct.data as string)).length === 0 && (await rows(f, "chats", "id", direct.data as string)).length === 0);
  const reportedMessage = await rpc(e, "report_item", { what: "message", subject: fromD, why: "bullying" });
  record("reports", "a reported message is hidden from the reporter", !reportedMessage.error && !(await rows(e, "messages", "chat_id", chat)).some((m) => m["id"] === fromD) && (await rows(d, "messages", "id", fromD)).length === 1, reportedMessage.error?.message);
  record("reports", "outsiders cannot report a message they cannot see", (await rpc(f, "report_item", { what: "message", subject: fromD, why: "spam" })).error !== null);

  // Challenges. Progress is written by game-sync only.
  const started = await rpc(d, "start_challenge", { what: "workouts-3", g: group.id });
  record("challenges", "a member starts one for their group", typeof started.data === "string", started.error?.message);
  record("challenges", "steps waits for health data", (await rpc(d, "start_challenge", { what: "steps-10k", g: group.id })).error !== null);
  record("challenges", "cannot be made by hand", (await d.client.from("challenges").insert({ challenge: "workouts-3", starts_on: today, ends_on: today })).error?.code === "42501");
  record("challenges", "group members see it, outsiders do not", (await rows(e, "challenges", "id", started.data as string)).length === 1 && (await rows(f, "challenges", "id", started.data as string)).length === 0 && (await rows(f, "challenge_members", "challenge_id", started.data as string)).length === 0);
  record("challenge_members", "nobody writes their own progress", denied(await d.client.from("challenge_members").update({ progress: 3 }).eq("user_id", d.id).select()));
  record("challenge_members", "joins", (await rpc(e, "join_challenge", { c: started.data })).data === true);
  record("challenges", "only friends are challenged", (await rpc(d, "start_challenge", { what: "hydration-5", friends: [f.id] })).error !== null);

  // 1v1s: the two people in one read it and both scores, nobody else. Scores are written by game-sync only.
  const duel = await rpc(d, "start_one_on_one", { friend: e.id, what: "cores" });
  record("one_on_ones", "a friend is challenged", typeof duel.data === "string", duel.error?.message);
  record("one_on_ones", "only friends are challenged", (await rpc(d, "start_one_on_one", { friend: f.id, what: "cores" })).error !== null);
  record("one_on_ones", "cannot be made by hand", (await d.client.from("one_on_ones").insert({ metric: "cores", challenger_id: d.id, opponent_id: e.id })).error?.code === "42501");
  const duelId = duel.data as string;
  record("one_on_ones", "the pair see it, nobody else", (await rows(d, "one_on_ones", "id", duelId)).length === 1 && (await rows(e, "one_on_ones", "id", duelId)).length === 1 && (await rows(f, "one_on_ones", "id", duelId)).length === 0 && (await rows(g, "one_on_ones", "id", duelId)).length === 0);
  record("one_on_one_scores", "the pair see both scores, nobody else", (await rows(e, "one_on_one_scores", "one_on_one_id", duelId)).length === 2 && (await rows(f, "one_on_one_scores", "one_on_one_id", duelId)).length === 0 && (await rows(g, "one_on_one_scores", "one_on_one_id", duelId)).length === 0);
  record("one_on_one_scores", "nobody writes their own score", denied(await d.client.from("one_on_one_scores").update({ score: 99 }).eq("user_id", d.id).select()));
  record("one_on_ones", "nobody answers for the other side", (await rpc(d, "answer_one_on_one", { c: duelId, accept: true })).error !== null && (await rpc(f, "answer_one_on_one", { c: duelId, accept: true })).error !== null);
  record("one_on_ones", "nobody accepts by hand", denied(await e.client.from("one_on_ones").update({ status: "live" }).eq("id", duelId).select()));
  record("one_on_ones", "members cannot run the hourly job", (await rpc(d, "run_one_on_ones")).error !== null);
  record("one_on_ones", "blocked members cannot challenge each other", (await rpc(e, "start_one_on_one", { friend: g.id, what: "cores" })).error !== null);

  // Training together: only members of a session see it and its live strip. Every write goes through the functions.
  const tog = await rpc(d, "start_together", { what: "strength" });
  const togRow = (tog.data as Array<{ id: string; code: string }> | null)?.[0];
  const togId = togRow?.id ?? "";
  record("together_sessions", "a member starts one", togId !== "", tog.error?.message);
  record("together_sessions", "cannot be made by hand", (await d.client.from("together_sessions").insert({ host_id: d.id, code: "ABCDEF" })).error?.code === "42501");
  record("together_members", "a friend joins with the code", (await rpc(e, "join_together", { join_code: togRow?.code, what: "row" })).data === togId);
  record("together_members", "a stranger cannot join", (await rpc(f, "join_together", { join_code: togRow?.code, what: "run" })).error !== null);
  record("together_members", "blocked members cannot join", (await rpc(g, "join_together", { join_code: togRow?.code, what: "run" })).error !== null);
  record("together_sessions", "members see it, nobody else", (await rows(d, "together_sessions", "id", togId)).length === 1 && (await rows(e, "together_sessions", "id", togId)).length === 1 && (await rows(f, "together_sessions", "id", togId)).length === 0 && (await rows(g, "together_sessions", "id", togId)).length === 0);
  record("together_members", "only members see the live strip", (await rows(e, "together_members", "session_id", togId)).length === 2 && (await rows(f, "together_members", "session_id", togId)).length === 0 && (await rows(g, "together_members", "session_id", togId)).length === 0 && ((await rpc(f, "together_session", { s: togId })).data as unknown[] | null)?.length === 0);
  record("together_members", "nobody writes the strip by hand", denied(await e.client.from("together_members").update({ sets: 99 }).eq("session_id", togId).select()) && (await f.client.from("together_members").insert({ session_id: togId, user_id: f.id, activity: "run" })).error?.code === "42501");
  record("together_members", "each member writes only their own line", !(await rpc(e, "together_live", { s: togId, sets_done: 3 })).error && (await rpc(f, "together_live", { s: togId, sets_done: 3 })).error !== null);
  record("together_invites", "nobody invites by hand", (await d.client.from("together_invites").insert({ session_id: togId, user_id: f.id, invited_by: d.id })).error?.code === "42501");
  record("together_members", "nobody links someone else's workout", (await rpc(f, "link_together_workout", { s: togId, w: crypto.randomUUID() })).error !== null);
  await rpc(d, "leave_together", { s: togId, end_for_all: true });

  // The moderation queue: admins only.
  await admin.from("held_items").insert({ kind: "message", user_id: g.id, target_id: chat, content: { body: "held" }, reasons: ["harassment"] });
  for (const table of ["admins", "held_items", "moderation_actions"]) record(table, "members cannot read it", denied(await d.client.from(table).select("*")));
  record("admins", "nobody makes themselves an admin", (await d.client.from("admins").insert({ user_id: d.id })).error?.code === "42501");
  record("squad_suspensions", "nobody lifts or sets a pause", (await d.client.from("squad_suspensions").insert({ user_id: g.id, until: new Date().toISOString() })).error?.code === "42501");
  record("held_items", "the queue is refused to members", (await rpc(d, "moderation_queue")).error?.code === "42501" && (await rpc(d, "moderate", { source: "held", item: crypto.randomUUID(), action: "dismiss" })).error?.code === "42501");
  await admin.from("admins").insert({ user_id: d.id });
  const queue = await rpc(d, "moderation_queue");
  const item = (queue.data as Array<Record<string, unknown>> | null)?.find((x) => x["source"] === "report" && x["kind"] === "message");
  record("held_items", "an admin reads the queue", Boolean(item) && (queue.data as Array<Record<string, unknown>>).some((x) => x["source"] === "held"), queue.error?.message);
  const warned = await rpc(d, "moderate", { source: "report", item: item?.["id"], action: "warn", note: "RLS check" });
  record("moderation_actions", "an action is logged", !warned.error && ((await rpc(d, "moderation_log")).data as unknown[]).length >= 1, warned.error?.message);
  record("member_warnings", "only the member sees their warning", (await rows(d, "member_warnings", "user_id", d.id)).length === 1 && (await rows(e, "member_warnings", "user_id", d.id)).length === 0);
  await admin.from("admins").delete().eq("user_id", d.id);

  // Leaving: ownership passes on, and the last one out closes the group.
  await rpc(d, "leave_group", { g: group.id });
  const owner = (await admin.from("group_members").select("user_id").eq("group_id", group.id).eq("role", "owner").single()).data?.user_id;
  record("group_members", "the longest-standing member takes over", owner === e.id, String(owner));
  record("chats", "leaving the group leaves its chat", (await rows(d, "chats", "id", chat)).length === 0);
  await rpc(e, "leave_group", { g: group.id });
  await rpc(g, "leave_group", { g: group.id });
  record("groups", "the last one out closes it", ((await admin.from("groups").select("id").eq("id", group.id)).data ?? []).length === 0);
}

const users: string[] = [];
async function cleanUp() {
  for (const id of users) {
    for (const bucket of ["avatars", "progress-photos", "post-photos"]) {
      const { data: files } = await admin.storage.from(bucket).list(id);
      if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${id}/${f.name}`));
    }
    // Reports, held items and the moderation log outlive their member, so this run's go first.
    await admin.from("reports").delete().eq("user_id", id);
    await admin.from("held_items").delete().eq("user_id", id);
    await admin.from("moderation_actions").delete().eq("admin_id", id);
    await admin.from("challenges").delete().eq("created_by", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error(`Could not delete test user ${id}: ${error.message}`);
  }
  if (catalogue.badge) await admin.from("badges").delete().eq("id", catalogue.badge);
  if (catalogue.extraBadge) await admin.from("badges").delete().eq("id", catalogue.extraBadge);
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
