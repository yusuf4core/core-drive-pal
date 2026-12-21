// Reads for the weekly recap and Wrapped: the member's own finished workouts, XP events, daily 4 Cores and (for
// Wrapped) food logs. Read-only, from tables that row level security already limits to the member. The rules that
// turn them into cards, and keep Strava off every picture, are packages/core/src/recap.ts and wrapped.ts.
import type { LogEntry } from "@4core/core/log";
import type { RecapCoresRow, RecapWorkout, RecapXpRow } from "@4core/core/recap";
import { unwrap, type Db } from "./client";
import { rowsToWorkout, rowToFoodLog } from "./mappers";
import { listDailyProgress } from "./logs";

/** How many earlier workouts to look back over to tell a new best lift. */
export const RECAP_EARLIER_LIMIT = 200;
/** Rows per page for the period's reads, so a busy month is read in full rather than cut short at the server's cap. */
export const RECAP_PAGE = 1000;
/** Pages read at most: a month never comes near it, and a runaway read stops. */
const MAX_PAGES = 20;

export type RecapData = { workouts: RecapWorkout[]; earlier: RecapWorkout[]; xp: RecapXpRow[]; cores: RecapCoresRow[] };

/** Every row of a read, page by page, in a stable order. */
export async function readAllPages<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const rows = unwrap(await page(i * RECAP_PAGE, (i + 1) * RECAP_PAGE - 1));
    out.push(...rows);
    if (rows.length < RECAP_PAGE) break;
  }
  return out;
}

/** The period's finished workouts, each with the app it was imported from, so core can keep Strava off pictures. */
export async function listRecapWorkouts(db: Db, from: string, to: string): Promise<RecapWorkout[]> {
  const rows = await readAllPages((a, b) => db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)").not("finished_at", "is", null).gte("performed_on", from).lte("performed_on", to).order("performed_on").order("id").range(a, b));
  return rows.map(({ workout_sets, cardio_sessions, ...w }) => ({ ...rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null), importedFrom: w.imported_from }));
}

/** Finished workouts before a day, newest first, with their sets only: enough to tell an earlier best lift. */
export async function listWorkoutsBefore(db: Db, before: string, limit = RECAP_EARLIER_LIMIT): Promise<RecapWorkout[]> {
  const rows = unwrap(await db.from("workouts").select("*, workout_sets(*)").not("finished_at", "is", null).lt("performed_on", before).order("performed_on", { ascending: false }).limit(limit));
  return rows.map(({ workout_sets, ...w }) => ({ ...rowsToWorkout(w, workout_sets, null), importedFrom: w.imported_from }));
}

/** Everything a period's story needs, from `from` to `to` (YYYY-MM-DD, both counted). */
export async function getRecapData(db: Db, from: string, to: string): Promise<RecapData> {
  const [workouts, earlier, xp, cores] = await Promise.all([
    listRecapWorkouts(db, from, to),
    listWorkoutsBefore(db, from),
    readAllPages<RecapXpRow>((a, b) => db.from("xp_events").select("event_on, xp, type, event_key").gte("event_on", from).lte("event_on", to).order("event_on").order("id").range(a, b)),
    listDailyProgress(db, from, to),
  ]);
  return {
    workouts,
    earlier,
    xp,
    cores: cores.map((r) => ({ day: r.day, energy_pct: Number(r.energy_pct), performance_pct: Number(r.performance_pct), hydration_pct: Number(r.hydration_pct), recovery_pct: Number(r.recovery_pct) })),
  };
}

/** A month's story: the recap's reads plus the food logs, which stay on the member's own screen. */
export async function getWrappedData(db: Db, from: string, to: string): Promise<RecapData & { foods: LogEntry[] }> {
  const [data, foods] = await Promise.all([
    getRecapData(db, from, to),
    readAllPages((a, b) => db.from("food_logs").select("*").gte("logged_on", from).lte("logged_on", to).order("logged_on").order("logged_time").order("id").range(a, b)),
  ]);
  return { ...data, foods: foods.map(rowToFoodLog) };
}
