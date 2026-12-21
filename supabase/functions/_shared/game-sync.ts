// Recalculates a member's XP, level, streak, freezes, badges, weekly league XP and muscle levels from their food,
// water, sleep and workout rows, using the rules in packages/core, and saves the result. Only rows read here count:
// nothing a client sends can change the outcome.
import { BADGES } from "../../../packages/core/src/game.ts";
import { challengeById, challengeProgress } from "../../../packages/core/src/challenges.ts";
import { oneOnOneScore, settlesAt, type OneOnOneDay, type OneOnOneMetric } from "../../../packages/core/src/one-on-one.ts";
import { togetherMinutes, workoutInSession, type TogetherWorkout } from "../../../packages/core/src/together.ts";
import { replayGame, replayInputFromRows, type GameSnapshot, type ReplayRows, type XpEventRow } from "../../../packages/core/src/game-replay.ts";
import type { adminClient } from "./http.ts";

const PLAN_COLUMNS = "programme_id, plan_sessions(day_id, day_label, plan_exercises(exercise_id, is_lower))";

type Admin = ReturnType<typeof adminClient>;
type ChallengeRow = { challenge_id: string; progress: number; finished_at: string | null; challenges: { challenge: string; starts_on: string; ends_on: string } };

type OneOnOneRow = {
  one_on_one_id: string; score: number;
  one_on_ones: { metric: OneOnOneMetric; status: string; starts_on: string | null; settled_at: string | null; winner_id: string | null };
};

/**
 * Each running 1v1's score from the replay's days, and steps from the member's health app. Scores stop moving once the
 * last day and its grace for late logs are over: the hourly job settles the result from what is saved then.
 */
function oneOnOneUpdates(rows: OneOnOneRow[], days: Record<string, OneOnOneDay>, nowMs: number) {
  return rows.flatMap((row) => {
    const x = row.one_on_ones;
    if (x.status !== "live" || !x.starts_on || nowMs >= settlesAt(x.starts_on)) return [];
    const score = oneOnOneScore(x.metric, x.starts_on, days);
    return score === row.score ? [] : [{ id: row.one_on_one_id, score }];
  });
}

/** Settled 1v1s, for their XP in the replay. A missing winner is a draw. */
function oneOnOneResults(rows: OneOnOneRow[], userId: string) {
  return rows.flatMap((r) => {
    const x = r.one_on_ones;
    if (x.status !== "settled" || !x.settled_at) return [];
    return [{ id: r.one_on_one_id, settled_at: x.settled_at, score: r.score, outcome: x.winner_id === null ? ("draw" as const) : x.winner_id === userId ? ("win" as const) : ("loss" as const) }];
  });
}

type TogetherRow = { session_id: string; workout_id: string; together_sessions: { created_at: string; closes_at: string } };
type LinkedWorkout = {
  id: string; performed_on: string; duration_min: number; started_at: string | null; created_at: string; finished_at: string | null;
  imported_from: string | null; cardio_sessions: Array<{ duration_sec: number; source: string }> | null;
};

/**
 * The member's workouts linked to training-together sessions, with the minutes each counts for. Only their own
 * workouts, and only one that started while the session was open (together.ts).
 */
function togetherWorkouts(rows: TogetherRow[], workouts: LinkedWorkout[]): TogetherWorkout[] {
  const byId = new Map(workouts.map((w) => [w.id, w]));
  return rows.flatMap((r) => {
    const w = byId.get(r.workout_id);
    if (!w) return [];
    const started = Date.parse(w.started_at ?? w.created_at);
    if (!workoutInSession(started, Date.parse(r.together_sessions.created_at), Date.parse(r.together_sessions.closes_at))) return [];
    const cardio = w.cardio_sessions?.[0] ?? null;
    const strava = (w.imported_from ?? "").toLowerCase() === "strava" || cardio?.source === "Strava";
    return [{ sessionId: r.session_id, workoutId: w.id, date: w.performed_on, minutes: togetherMinutes(w.duration_min, cardio?.duration_sec), finished: w.finished_at != null, strava, finishedAt: w.finished_at ? Date.parse(w.finished_at) : null }];
  });
}

/** Each day's steps from the member's health apps: the highest any of them saw, as one day can come from two. */
function stepsByDay(rows: Array<{ day: string; steps: number | null }>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.steps != null) out[r.day] = Math.max(out[r.day] ?? 0, r.steps);
  return out;
}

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

/** Replays one member's logs and saves their game rows. Used by game-sync for the caller, and by connections after an import. */
export async function runGameSync(admin: Admin, userId: string) {
  const nowMs = Date.now();
  const [profile, game, held, foods, water, workouts, exerciseMuscles, knownLifts, xpEvents, sleep, plan] = await Promise.all([
    admin.from("profiles").select("sex, height_cm, weight_kg, activity, diet, goal, training_days, date_of_birth, body_response, kcal_adjust, body_fat_pct, time_zone, time_zones").eq("id", userId).maybeSingle(),
    admin.from("game_state").select("league_tier, level").eq("user_id", userId).maybeSingle(),
    admin.from("user_badges").select("badges(code)").eq("user_id", userId),
    allRows<ReplayRows["foods"][number]>(admin, "food_logs", "id, logged_on, meal, kind, protein, kcal, qty, created_at", userId),
    allRows<ReplayRows["water"][number]>(admin, "water_logs", "id, logged_on, amount_ml, created_at", userId),
    allRows<ReplayRows["workouts"][number]>(admin, "workouts", "id, performed_on, prs, volume_kg, created_at, finished_at, imported_from, planned_sets, target_share, programme_id, day_id, workout_sets(done, set_type, exercise_id, exercise_name, weight_kg, reps), cardio_sessions(source, activity, calories)", userId),
    // Custom exercises' muscle weights (built-in ones are in packages/core), and best lifts typed in at onboarding.
    allRows<NonNullable<ReplayRows["exerciseMuscles"]>[number]>(admin, "exercise_muscles", "exercise_id, region, weight", userId),
    allRows<NonNullable<ReplayRows["knownLifts"]>[number]>(admin, "known_lifts", "lift, weight_kg, reps, entered_on, exercise_id", userId),
    // What is already earned. The replay keeps it, whatever the rules are now.
    allRows<XpEventRow>(admin, "xp_events", "event_key, scoring_version, type, xp, everyday, event_on, week_key, month_key, workout_id, label, occurred_at", userId),
    allRows<NonNullable<ReplayRows["sleep"]>[number]>(admin, "sleep_logs", "slept_on, duration_min, quality, updated_at", userId),
    admin.from("plans").select(PLAN_COLUMNS).eq("user_id", userId).eq("is_active", true).maybeSingle(),
  ]);
  const [challengeRows, leaderRows, oneOnOneRows, togetherRows] = await Promise.all([
    admin.from("challenge_members").select("challenge_id, progress, finished_at, challenges(challenge, starts_on, ends_on)").eq("user_id", userId).eq("status", "joined"),
    admin.from("group_leader_awards").select("id, window_end, group_name").eq("user_id", userId),
    admin.from("one_on_one_scores").select("one_on_one_id, score, one_on_ones!inner(metric, status, starts_on, settled_at, winner_id)").eq("user_id", userId).in("one_on_ones.status", ["live", "settled"]),
    admin.from("together_members").select("session_id, workout_id, together_sessions!inner(created_at, closes_at)").eq("user_id", userId).eq("removed", false).not("workout_id", "is", null),
  ]);
  if (togetherRows.error) throw new Error(togetherRows.error.message);
  const linked = togetherRows.data as unknown as TogetherRow[];
  const linkedWorkouts = linked.length
    ? await admin.from("workouts").select("id, performed_on, duration_min, started_at, created_at, finished_at, imported_from, cardio_sessions(duration_sec, source)").eq("user_id", userId).in("id", linked.map((r) => r.workout_id))
    : { data: [], error: null };
  if (linkedWorkouts.error) throw new Error(linkedWorkouts.error.message);
  if (challengeRows.error) throw new Error(challengeRows.error.message);
  if (leaderRows.error) throw new Error(leaderRows.error.message);
  if (oneOnOneRows.error) throw new Error(oneOnOneRows.error.message);
  const oneOnOnes = oneOnOneRows.data as unknown as OneOnOneRow[];
  const joined = challengeRows.data as unknown as ChallengeRow[];
  if (profile.error) throw new Error(profile.error.message);
  if (game.error) throw new Error(game.error.message);
  if (plan.error) throw new Error(plan.error.message);
  if (held.error) throw new Error(held.error.message);
  const badges = held.data.map((b) => (b.badges as unknown as { code: string }).code);

  const rows: ReplayRows = {
    profile: profile.data, leagueTier: game.data?.league_tier ?? null, level: game.data?.level ?? null, badges, foods, water, workouts, exerciseMuscles, knownLifts, xpEvents, sleep,
    plan: plan.data as ReplayRows["plan"], leaderAwards: leaderRows.data, oneOnOneResults: oneOnOneResults(oneOnOnes, userId),
    togetherWorkouts: togetherWorkouts(linked, linkedWorkouts.data as unknown as LinkedWorkout[]),
  };
  const finishes = (list: ChallengeRow[]) => list.flatMap((r) => (r.finished_at ? [{ id: r.challenge_id, finished_at: r.finished_at, title: challengeById(r.challenges.challenge)?.title ?? null }] : []));
  let snapshot = replayGame(replayInputFromRows({ ...rows, challengeFinishes: finishes(joined) }, nowMs));

  // Challenge progress comes from the replay's days. A new finish means a second replay with its award.
  const updates = challengeUpdates(joined, snapshot, nowMs);
  if (updates.some((u) => u.finished_at && !joined.find((r) => r.challenge_id === u.id)?.finished_at)) {
    const after = joined.map((r) => ({ ...r, ...(updates.find((u) => u.id === r.challenge_id) ? { finished_at: updates.find((u) => u.id === r.challenge_id)!.finished_at } : {}) }));
    snapshot = replayGame(replayInputFromRows({ ...rows, challengeFinishes: finishes(after) }, nowMs));
  }
  for (const u of updates) {
    const { error: progressError } = await admin.from("challenge_members").update({ progress: u.progress, finished_at: u.finished_at }).eq("challenge_id", u.id).eq("user_id", userId);
    if (progressError) throw new Error(progressError.message);
  }

  // 1v1 scores: the same days, with steps only read when a running 1v1 counts them.
  const countsSteps = oneOnOnes.some((r) => r.one_on_ones.status === "live" && r.one_on_ones.metric === "steps");
  const steps = countsSteps ? stepsByDay(await allRows<{ day: string; steps: number | null }>(admin, "daily_health", "day, steps", userId)) : {};
  const days: Record<string, OneOnOneDay> = { ...snapshot.days };
  for (const [day, n] of Object.entries(steps)) days[day] = { ...(days[day] ?? { cores: [], workouts: 0 }), steps: n };
  for (const u of oneOnOneUpdates(oneOnOnes, days, nowMs)) {
    const { error: scoreError } = await admin.from("one_on_one_scores").update({ score: u.score, updated_at: new Date(nowMs).toISOString() }).eq("one_on_one_id", u.id).eq("user_id", userId);
    if (scoreError) throw new Error(scoreError.message);
  }

  // Keep the badge catalogue in step with packages/core.
  const { error: catalogueError } = await admin.from("badges").upsert(BADGES.map((b) => ({ code: b.id, name: b.name, family: b.family, how: b.how })), { onConflict: "code" });
  if (catalogueError) throw new Error(catalogueError.message);

  // The days are only for challenge and 1v1 scores, not saved.
  const { days: _days, ...toSave } = snapshot;
  const { data: saved, error } = await admin.rpc("apply_game_sync", { target: userId, snapshot: toSave });
  if (error) throw new Error(error.message);

  const { ledger, ...summary } = toSave;
  return { nowMs, ...summary, xpEvents: ledger.length, gameState: saved };
}
