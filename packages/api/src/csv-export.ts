// Read-only, paged reads of the member's own logs for the spreadsheet export (packages/core/src/csv.ts builds the
// file). Own rows only: every read is limited to the signed-in member as well as by row level security. Nothing is
// written and nothing leaves the phone except these reads.
import type { LogEntry } from "@4core/core/log";
import type { WorkoutEntry } from "@4core/core/programmes";
import type { WaterRow } from "@4core/core/csv";
import { currentUserId, unwrap, type Db } from "./client";
import { rowsToWorkout, rowToFoodLog } from "./mappers";

/** Rows per request: under PostgREST's cap of 1,000, so a full page is never cut short. */
export const EXPORT_PAGE = 500;
/** A stop for a runaway loop: 200 pages of 500 is 100,000 rows. */
const MAX_PAGES = 200;

/** Reads page after page until one comes back short. `onPage` hears the running total. */
export async function readAllPages<T>(page: (from: number, to: number) => Promise<T[]>, onPage?: (total: number) => void): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const rows = await page(i * EXPORT_PAGE, (i + 1) * EXPORT_PAGE - 1);
    all.push(...rows);
    onPage?.(all.length);
    if (rows.length < EXPORT_PAGE) return all;
  }
  return all;
}

/** Finished workouts between two days, with sets and cardio, oldest first. Live workouts are left out. */
export async function exportWorkouts(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<WorkoutEntry[]> {
  const uid = await currentUserId(db);
  return readAllPages(async (a, b) => {
    const rows = unwrap(
      await db.from("workouts").select("*, workout_sets(*), cardio_sessions(*)").eq("user_id", uid).not("finished_at", "is", null)
        .gte("performed_on", from).lte("performed_on", to).order("performed_on").order("id").range(a, b),
    );
    return rows.map(({ workout_sets, cardio_sessions, ...w }) => rowsToWorkout(w, workout_sets, cardio_sessions[0] ?? null));
  }, onPage);
}

/** Food logged between two days, oldest first. */
export async function exportFoodLogs(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<LogEntry[]> {
  const uid = await currentUserId(db);
  return readAllPages(async (a, b) => {
    const rows = unwrap(await db.from("food_logs").select("*").eq("user_id", uid).gte("logged_on", from).lte("logged_on", to).order("logged_on").order("logged_time").order("id").range(a, b));
    return rows.map(rowToFoodLog);
  }, onPage);
}

/** Water logged between two days, oldest first, with the moment each glass was logged. */
export async function exportWater(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<WaterRow[]> {
  const uid = await currentUserId(db);
  return readAllPages(async (a, b) => {
    const rows = unwrap(await db.from("water_logs").select("logged_on, logged_at, amount_ml").eq("user_id", uid).gte("logged_on", from).lte("logged_on", to).order("logged_at").order("id").range(a, b));
    return rows.map((r) => ({ date: r.logged_on, ml: r.amount_ml, loggedAt: r.logged_at ? Date.parse(r.logged_at) : null }));
  }, onPage);
}
