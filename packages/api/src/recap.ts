// Reads for the weekly recap and Wrapped: the member's own finished workouts, XP events, daily 4 Cores and (for
// Wrapped) food logs. Read-only, from tables that row level security already limits to the member. The rules that
// turn them into cards are packages/core/src/recap.ts and wrapped.ts.
import type { WorkoutEntry } from "@4core/core/programmes";
import type { LogEntry } from "@4core/core/log";
import type { RecapCoresRow, RecapXpRow } from "@4core/core/recap";
import { unwrap, type Db } from "./client";
import { rowsToWorkout } from "./mappers";
import { listWorkouts } from "./workouts";
import { listDailyProgress, listFoodLogs } from "./logs";

/** How many earlier workouts to look back over to tell a new best lift. */
export const RECAP_EARLIER_LIMIT = 200;

export type RecapData = { workouts: WorkoutEntry[]; earlier: WorkoutEntry[]; xp: RecapXpRow[]; cores: RecapCoresRow[] };

/** Finished workouts before a day, newest first. */
export async function listWorkoutsBefore(db: Db, before: string, limit = RECAP_EARLIER_LIMIT): Promise<WorkoutEntry[]> {
  const rows = unwrap(await db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)").not("finished_at", "is", null).lt("performed_on", before).order("performed_on", { ascending: false }).limit(limit));
  return rows.map(({ workout_sets, cardio_sessions, ...w }) => rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null));
}

/** Everything a period's story needs, from `from` to `to` (YYYY-MM-DD, both counted). */
export async function getRecapData(db: Db, from: string, to: string): Promise<RecapData> {
  const [workouts, earlier, xp, cores] = await Promise.all([
    listWorkouts(db, from, to),
    listWorkoutsBefore(db, from),
    db.from("xp_events").select("event_on, xp, type").gte("event_on", from).lte("event_on", to),
    listDailyProgress(db, from, to),
  ]);
  return {
    workouts,
    earlier,
    xp: unwrap(xp),
    cores: cores.map((r) => ({ day: r.day, energy_pct: Number(r.energy_pct), performance_pct: Number(r.performance_pct), hydration_pct: Number(r.hydration_pct), recovery_pct: Number(r.recovery_pct) })),
  };
}

/** A month's story: the recap's reads plus the food logs, which stay on the member's own screen. */
export async function getWrappedData(db: Db, from: string, to: string): Promise<RecapData & { foods: LogEntry[] }> {
  const [data, foods] = await Promise.all([getRecapData(db, from, to), listFoodLogs(db, from, to)]);
  return { ...data, foods };
}
