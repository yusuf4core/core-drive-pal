// POST with the user's access token. Recalculates the caller's XP, level, streak, freezes, badges, weekly league XP
// and muscle levels from their food, water, sleep and workout rows, using the rules in packages/core, and saves the result. The request body
// is ignored: nothing the client sends can change the outcome.
import { BADGES } from "../../../packages/core/src/game.ts";
import { challengeById, challengeProgress } from "../../../packages/core/src/challenges.ts";
import { replayGame, replayInputFromRows, type GameSnapshot, type ReplayRows, type XpEventRow } from "../../../packages/core/src/game-replay.ts";
import { adminClient, caller, corsHeaders, json } from "../_shared/http.ts";

const PLAN_COLUMNS = "programme_id, plan_sessions(day_id, day_label, plan_exercises(exercise_id, is_lower))";

type Admin = ReturnType<typeof adminClient>;
type ChallengeRow = { challenge_id: string; progress: number; finished_at: string | null; challenges: { challenge: string; starts_on: string; ends_on: string } };

/** A day's logs can still close a challenge the day after it ends, for late logs from the last evening. */
const GRACE_MS = 36 * 3_600_000;

/**
 * Each challenge's progress from the replay's days. A challenge reaching its target for the first time is finished
 * now, and its award goes into the next replay.
 */
function challengeUpdates(rows: ChallengeRow[], snapshot: GameSnapshot, nowMs: number) {
  return rows.flatMap((row) => {
    const c = challengeById(row.challenges.challenge);
    if (!c) return [];
    const progress = challengeProgress(c, row.challenges.starts_on, snapshot.days);
    const open = nowMs <= Date.parse(`${row.challenges.ends_on}T23:59:59Z`) + GRACE_MS;
    const finishes = !row.finished_at && open && progress >= c.target;
    if (progress === row.progress && !finishes) return [];
    return [{ id: row.challenge_id, progress: open || row.finished_at ? progress : row.progress, finished_at: finishes ? new Date(nowMs).toISOString() : row.finished_at, title: c.title }];
  });
}

async function allRows<T>(admin: Admin, table: string, columns: string, userId: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from(table).select(columns).eq("user_id", userId).order("created_at").order("id").range(from, from + 999);
    if (error) throw new Error(`Could not read ${table}: ${error.message}`);
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  const me = await caller(req);
  if (!me) return json({ error: "Sign in to update your progress." }, 401);
  const admin = adminClient();

  try {
    const nowMs = Date.now();
    const [profile, game, held, foods, water, workouts, exerciseMuscles, knownLifts, xpEvents, sleep, plan] = await Promise.all([
      admin.from("profiles").select("sex, height_cm, weight_kg, activity, diet, goal, training_days, date_of_birth, body_response, kcal_adjust, time_zone, time_zones").eq("id", me.id).maybeSingle(),
      admin.from("game_state").select("league_tier, level").eq("user_id", me.id).maybeSingle(),
      admin.from("user_badges").select("badges(code)").eq("user_id", me.id),
      allRows<ReplayRows["foods"][number]>(admin, "food_logs", "id, logged_on, meal, kind, protein, kcal, qty, created_at", me.id),
      allRows<ReplayRows["water"][number]>(admin, "water_logs", "id, logged_on, amount_ml, created_at", me.id),
      allRows<ReplayRows["workouts"][number]>(admin, "workouts", "id, performed_on, prs, volume_kg, created_at, finished_at, planned_sets, target_share, programme_id, day_id, workout_sets(done, set_type, exercise_id, exercise_name, weight_kg, reps)", me.id),
      // Custom exercises' muscle weights (built-in ones are in packages/core), and best lifts typed in at onboarding.
      allRows<NonNullable<ReplayRows["exerciseMuscles"]>[number]>(admin, "exercise_muscles", "exercise_id, region, weight", me.id),
      allRows<NonNullable<ReplayRows["knownLifts"]>[number]>(admin, "known_lifts", "lift, weight_kg, reps, entered_on", me.id),
      // What is already earned. The replay keeps it, whatever the rules are now.
      allRows<XpEventRow>(admin, "xp_events", "event_key, scoring_version, type, xp, everyday, event_on, week_key, month_key, workout_id, label, occurred_at", me.id),
      allRows<NonNullable<ReplayRows["sleep"]>[number]>(admin, "sleep_logs", "slept_on, duration_min, quality, updated_at", me.id),
      admin.from("plans").select(PLAN_COLUMNS).eq("user_id", me.id).eq("is_active", true).maybeSingle(),
    ]);
    const [challengeRows, leaderRows] = await Promise.all([
      admin.from("challenge_members").select("challenge_id, progress, finished_at, challenges(challenge, starts_on, ends_on)").eq("user_id", me.id).eq("status", "joined"),
      admin.from("group_leader_awards").select("id, window_end, group_name").eq("user_id", me.id),
    ]);
    if (challengeRows.error) throw new Error(challengeRows.error.message);
    if (leaderRows.error) throw new Error(leaderRows.error.message);
    const joined = challengeRows.data as unknown as ChallengeRow[];
    if (profile.error) throw new Error(profile.error.message);
    if (game.error) throw new Error(game.error.message);
    if (plan.error) throw new Error(plan.error.message);
    if (held.error) throw new Error(held.error.message);
    const badges = held.data.map((b) => (b.badges as unknown as { code: string }).code);

    const rows: ReplayRows = { profile: profile.data, leagueTier: game.data?.league_tier ?? null, level: game.data?.level ?? null, badges, foods, water, workouts, exerciseMuscles, knownLifts, xpEvents, sleep, plan: plan.data as ReplayRows["plan"], leaderAwards: leaderRows.data };
    const finishes = (list: ChallengeRow[]) => list.flatMap((r) => (r.finished_at ? [{ id: r.challenge_id, finished_at: r.finished_at, title: challengeById(r.challenges.challenge)?.title ?? null }] : []));
    let snapshot = replayGame(replayInputFromRows({ ...rows, challengeFinishes: finishes(joined) }, nowMs));

    // Challenge progress comes from the replay's days. A new finish means a second replay with its award.
    const updates = challengeUpdates(joined, snapshot, nowMs);
    if (updates.some((u) => u.finished_at && !joined.find((r) => r.challenge_id === u.id)?.finished_at)) {
      const after = joined.map((r) => ({ ...r, ...(updates.find((u) => u.id === r.challenge_id) ? { finished_at: updates.find((u) => u.id === r.challenge_id)!.finished_at } : {}) }));
      snapshot = replayGame(replayInputFromRows({ ...rows, challengeFinishes: finishes(after) }, nowMs));
    }
    for (const u of updates) {
      const { error: progressError } = await admin.from("challenge_members").update({ progress: u.progress, finished_at: u.finished_at }).eq("challenge_id", u.id).eq("user_id", me.id);
      if (progressError) throw new Error(progressError.message);
    }

    // Keep the badge catalogue in step with packages/core.
    const { error: catalogueError } = await admin.from("badges").upsert(BADGES.map((b) => ({ code: b.id, name: b.name, family: b.family, how: b.how })), { onConflict: "code" });
    if (catalogueError) throw new Error(catalogueError.message);

    // The days are only for challenge progress, not saved.
    const { days: _days, ...toSave } = snapshot;
    const { data: saved, error } = await admin.rpc("apply_game_sync", { target: me.id, snapshot: toSave });
    if (error) throw new Error(error.message);

    const { ledger, ...summary } = toSave;
    return json({ nowMs, ...summary, xpEvents: ledger.length, gameState: saved });
  } catch (error) {
    console.error(error);
    return json({ error: "Could not update your progress. Try again." }, 500);
  }
});
