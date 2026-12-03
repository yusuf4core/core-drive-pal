import type { WorkoutEntry } from "@4core/core/programmes";
import type { CardioSummary } from "@4core/core/tracking";
import type { SessionFeeling } from "@4core/core/session-feedback";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Enums } from "./client";
import { cardioToRow, rowsToWorkout, workoutToRows } from "./mappers";
import { afterGameWrite, type GameWriteOptions } from "./game";

/** Saves a finished workout with its sets and any cardio. Returns it with its database id. */
export async function saveWorkout(db: Db, entry: WorkoutEntry, opts: { planId?: string | null } & GameWriteOptions = {}): Promise<WorkoutEntry> {
  const userId = await currentUserId(db);
  const rows = workoutToRows(entry, userId, { planId: opts.planId ?? null });
  const workout = unwrap(await db.from("workouts").insert(rows.workout).select("*").single());
  const sets = rows.sets.length ? unwrap(await db.from("workout_sets").insert(rows.sets).select("*")) : [];
  const cardio = rows.cardio ? unwrap(await db.from("cardio_sessions").insert(rows.cardio).select("*").single()) : null;
  await afterGameWrite(db, opts);
  return rowsToWorkout(workout, sets, cardio);
}

export async function listWorkouts(db: Db, from: string, to: string): Promise<WorkoutEntry[]> {
  const rows = unwrap(await db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)").gte("performed_on", from).lte("performed_on", to).order("performed_on", { ascending: false }));
  return rows.map(({ workout_sets, cardio_sessions, ...w }) => rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null));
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

export async function saveSessionFeedback(db: Db, feedback: { workoutId?: string; dayId: string; date: string; feeling: SessionFeeling; painExerciseId?: string }) {
  const userId = await currentUserId(db);
  return unwrap(await db.from("session_feedback").insert({ user_id: userId, workout_id: feedback.workoutId ?? null, day_id: feedback.dayId, feedback_on: feedback.date, feeling: feedback.feeling, pain_exercise_id: feedback.painExerciseId ?? null }).select("*").single());
}
