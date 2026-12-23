import type { WorkoutEntry } from "@4core/core/programmes";
import type { CardioSummary } from "@4core/core/tracking";
import type { SessionFeedback, SessionFeeling } from "@4core/core/session-feedback";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Enums } from "./client";
import { cardioToRow, rowsToWorkout, workoutToRows } from "./mappers";
import { afterGameWrite, type GameWriteOptions } from "./game";
import { dropImportedDuplicates } from "./connections";

type WorkoutLinks = { planId?: string | null; planSessionId?: string | null };

/** Saves a finished workout with its sets and any cardio. Returns it with its database id. */
export async function saveWorkout(db: Db, entry: WorkoutEntry, opts: WorkoutLinks & GameWriteOptions = {}): Promise<WorkoutEntry> {
  const userId = await currentUserId(db);
  const rows = workoutToRows(entry, userId, { planId: opts.planId ?? null, planSessionId: opts.planSessionId ?? null });
  const workout = unwrap(await db.from("workouts").insert(rows.workout).select("*").single());
  const sets = rows.sets.length ? unwrap(await db.from("workout_sets").insert(rows.sets).select("*")) : [];
  const cardio = rows.cardio ? unwrap(await db.from("cardio_sessions").insert(rows.cardio).select("*").single()) : null;
  if (cardio) await dropImportedDuplicates(db, entry.date).catch(() => 0);
  await afterGameWrite(db, opts);
  return rowsToWorkout(workout, sets, cardio);
}

/** Writes a workout and replaces its sets. Used for both live saves and the finish, so either can replay safely. */
async function writeWorkout(db: Db, entry: WorkoutEntry, opts: WorkoutLinks & { live: boolean }): Promise<WorkoutEntry> {
  const userId = await currentUserId(db);
  const rows = workoutToRows(entry, userId, { id: entry.id, planId: opts.planId ?? null, planSessionId: opts.planSessionId ?? null, live: opts.live });
  if (opts.live) await closeOtherLiveWorkouts(db, rows.workout.id!);
  const workout = unwrap(await db.from("workouts").upsert(rows.workout, { onConflict: "id" }).select("*").single());
  unwrapMaybe(await db.from("workout_sets").delete().eq("workout_id", workout.id));
  const sets = rows.sets.length ? unwrap(await db.from("workout_sets").insert(rows.sets).select("*")) : [];
  // Cardio (a GPS run's distance, splits and route) is written with the finish, replaced so a replay stays one row.
  let cardio = null;
  if (!opts.live && rows.cardio) {
    unwrapMaybe(await db.from("cardio_sessions").delete().eq("workout_id", workout.id));
    cardio = unwrap(await db.from("cardio_sessions").insert({ ...rows.cardio, workout_id: workout.id }).select("*").single());
  }
  return rowsToWorkout(workout, sets, cardio);
}

/**
 * Saves a workout that is still going, with every set ticked so far. Call it after each tick: it replaces the
 * saved sets, so a replayed or repeated save never doubles a set. A live workout counts for nothing until finished.
 * entry.id must be a UUID made on the phone.
 */
export async function saveLiveWorkout(db: Db, entry: WorkoutEntry, opts: WorkoutLinks = {}): Promise<WorkoutEntry> {
  return writeWorkout(db, entry, { ...opts, live: true });
}

/**
 * Finishes a workout: saves it with its finish time and sets, then runs game-sync so Performance, XP, streak and
 * league points update. Works whether or not the live workout reached the server first.
 */
export async function finishWorkout(db: Db, entry: WorkoutEntry, opts: WorkoutLinks & GameWriteOptions = {}): Promise<WorkoutEntry> {
  const saved = await writeWorkout(db, entry, { ...opts, live: false });
  // 4Core's own recording wins: an imported copy of the same run (from a watch or Strava) is removed.
  if (saved.cardio) await dropImportedDuplicates(db, entry.date).catch(() => 0);
  await afterGameWrite(db, opts);
  return saved;
}

/** The XP a workout earned: the finish itself, its records and any new muscle levels. Read after a game-sync. */
export async function getWorkoutXp(db: Db, id: string): Promise<number> {
  const rows = unwrap(await db.from("xp_events").select("xp").eq("workout_id", id));
  return rows.reduce((sum, r) => sum + r.xp, 0);
}

/** Drops a live workout. A finished workout is never touched here. */
export async function discardLiveWorkout(db: Db, id: string): Promise<void> {
  unwrapMaybe(await db.from("workouts").delete().eq("id", id).is("finished_at", null));
}

/** The member's live workout on the server, if any. */
export async function getLiveWorkout(db: Db): Promise<WorkoutEntry | null> {
  const row = unwrapMaybe(await db.from("workouts").select("*, workout_sets(*)").is("finished_at", null).maybeSingle());
  if (!row) return null;
  const { workout_sets, ...w } = row;
  return rowsToWorkout(w, workout_sets, null);
}

/**
 * Only one workout can be live. A different live one left on the server (from another phone, or a phone that lost
 * its storage) is finished at its last set, or dropped when it has none.
 */
async function closeOtherLiveWorkouts(db: Db, keepId: string): Promise<void> {
  const others = unwrap(await db.from("workouts").select("id, started_at, workout_sets(completed_at)").is("finished_at", null).neq("id", keepId));
  for (const other of others) {
    const last = other.workout_sets.map((s) => s.completed_at).filter((t): t is string => t !== null).sort().at(-1);
    if (!last) unwrapMaybe(await db.from("workouts").delete().eq("id", other.id));
    else unwrapMaybe(await db.from("workouts").update({ finished_at: last, auto_finished: true }).eq("id", other.id));
  }
}

/** Finished workouts between two days, newest first. Live workouts are left out. */
export async function listWorkouts(db: Db, from: string, to: string): Promise<WorkoutEntry[]> {
  const rows = unwrap(await db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)").not("finished_at", "is", null).gte("performed_on", from).lte("performed_on", to).order("performed_on", { ascending: false }));
  return rows.map(({ workout_sets, cardio_sessions, ...w }) => rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null));
}

/** The most recent finished workouts, newest first: Train's history, previous weights and PRs. */
export async function listWorkoutHistory(db: Db, limit = 200): Promise<WorkoutEntry[]> {
  return (await listWorkoutHistoryPage(db, { limit })).workouts;
}

/** One of the member's finished workouts by id, or null (row level security: only their own). */
export async function getWorkout(db: Db, id: string): Promise<WorkoutEntry | null> {
  const row = unwrapMaybe(await db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)").eq("id", id).not("finished_at", "is", null).maybeSingle());
  if (!row) return null;
  const { workout_sets, cardio_sessions, ...w } = row;
  return rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null);
}

/**
 * Where a page of history ended: the last workout's day, finish time and id, exactly as the database holds them (a
 * finish time read back as milliseconds could fall between two workouts finished in the same millisecond).
 */
export type HistoryCursor = { performedOn: string; finishedAt: string; id: string };

export type WorkoutHistoryPage = {
  workouts: WorkoutEntry[];
  /** Where the next page starts, or null when this page reached the first workout ever finished. */
  next: HistoryCursor | null;
  /** Every finished workout the member has. Counted on the first page only. */
  total: number | null;
};

/**
 * One page of finished workouts, newest first, in the order listWorkoutHistory reads them (day, then finish time, then
 * id, so two workouts with the same day and finish time always come in the same order). A page starts strictly after
 * `after`, so a workout saved while the member reads never repeats a row or pushes one out of the next page.
 */
export async function listWorkoutHistoryPage(db: Db, opts: { after?: HistoryCursor | null; limit?: number } = {}): Promise<WorkoutHistoryPage> {
  const limit = opts.limit ?? 200;
  const after = opts.after ?? null;
  let query = db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)", after ? undefined : { count: "exact" }).not("finished_at", "is", null);
  if (after) {
    // Values are quoted: a timestamp holds the "." and ":" PostgREST reads as separators.
    const [day, done, id] = [after.performedOn, after.finishedAt, after.id].map((v) => `"${v}"`);
    query = query.or(`performed_on.lt.${day},and(performed_on.eq.${day},finished_at.lt.${done}),and(performed_on.eq.${day},finished_at.eq.${done},id.lt.${id})`);
  }
  // One more than the page, so the last page knows it is the last without another request.
  const { data, error, count } = await query.order("performed_on", { ascending: false }).order("finished_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
  const rows = unwrap({ data, error });
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    workouts: page.map(({ workout_sets, cardio_sessions, ...w }) => rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null)),
    next: rows.length > limit && last ? { performedOn: last.performed_on, finishedAt: last.finished_at!, id: last.id } : null,
    total: after ? null : (count ?? null),
  };
}

export async function deleteWorkout(db: Db, id: string, opts: GameWriteOptions = {}): Promise<void> {
  unwrapMaybe(await db.from("workouts").delete().eq("id", id));
  await afterGameWrite(db, opts);
}

/** Cardio logged on its own, outside a strength workout. */
export async function saveCardio(db: Db, cardio: CardioSummary, performedOn: string, activity = "run") {
  const userId = await currentUserId(db);
  return unwrap(await db.from("cardio_sessions").insert(cardioToRow(cardio, userId, performedOn, null, activity)).select("*").single());
}

export async function savePersonalRecord(db: Db, pr: { exerciseId: string; metric: Enums<"progress_metric">; value: number; reps?: number; workoutId?: string; achievedOn: string }) {
  const userId = await currentUserId(db);
  return unwrap(await db.from("personal_records").insert({ user_id: userId, exercise_id: pr.exerciseId, metric: pr.metric, value: pr.value, reps: pr.reps ?? null, workout_id: pr.workoutId ?? null, achieved_on: pr.achievedOn }).select("*").single());
}

export async function listPersonalRecords(db: Db, exerciseId?: string) {
  const query = db.from("personal_records").select("*").order("achieved_on", { ascending: false });
  return unwrap(await (exerciseId ? query.eq("exercise_id", exerciseId) : query));
}

/** "How did that feel?" One answer per workout: answering again replaces it. */
export async function saveSessionFeedback(db: Db, feedback: { workoutId?: string; dayId: string; date: string; feeling: SessionFeeling; painExerciseId?: string }) {
  const userId = await currentUserId(db);
  const row = { user_id: userId, workout_id: feedback.workoutId ?? null, day_id: feedback.dayId, feedback_on: feedback.date, feeling: feedback.feeling, pain_exercise_id: feedback.painExerciseId ?? null };
  if (!feedback.workoutId) return unwrap(await db.from("session_feedback").insert(row).select("*").single());
  return unwrap(await db.from("session_feedback").upsert(row, { onConflict: "workout_id" }).select("*").single());
}

/** Session feedback as packages/core reads it, oldest first, for the progression rules. */
export async function listSessionFeedback(db: Db, limit = 100): Promise<SessionFeedback[]> {
  const rows = unwrap(await db.from("session_feedback").select("*").order("feedback_on", { ascending: false }).order("created_at", { ascending: false }).limit(limit));
  return rows.reverse().map((r) => ({ id: r.id, workoutId: r.workout_id ?? "", dayId: r.day_id, date: r.feedback_on, feeling: r.feeling, ...(r.pain_exercise_id ? { painExerciseId: r.pain_exercise_id } : {}) }));
}
