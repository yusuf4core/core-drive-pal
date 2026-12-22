// Read-only, paged reads of the member's own logs for the spreadsheet export (packages/core/src/csv.ts builds the
// file). Own rows only: every read is limited to the signed-in member as well as by row level security. Only the
// columns the file uses are read: never a GPS route, splits or heart rate. Nothing is written.
//
// Paging is by id (keyset), not by offset, so an import or clean-up running during the export cannot shift a row
// across a page and repeat or skip it. Core sorts the rows by date for the file.
import type { ExportLoneCardio, ExportWorkout, WaterRow } from "@4core/core/csv";
import { currentExerciseName } from "@4core/core/exercises";
import { currentSavedText } from "@4core/core/i18n";
import type { LogEntry } from "@4core/core/log";
import { currentUserId, unwrap, type Db } from "./client";
import { rowToFoodLog } from "./mappers";

/** Rows per request: under PostgREST's cap of 1,000, so a full page is never cut short. */
export const EXPORT_PAGE = 500;
/** 200 pages of 500 is 100,000 rows: far past any real member, and still a file a phone can hold. */
export const MAX_PAGES = 200;

/** More rows than one file should hold. The screen asks for fewer dates rather than make a short file. */
export class ExportTooLargeError extends Error {
  constructor() {
    // A code, not copy: the screen shows its own line (export:screen.tooMany).
    super("export_too_large");
    this.name = "ExportTooLargeError";
  }
}

/**
 * Reads page after page, each after the last id seen, until one comes back short. `onPage` hears the running total.
 * Throws ExportTooLargeError rather than stop quietly at MAX_PAGES.
 */
export async function readExportPages<T extends { id: string }>(page: (afterId: string | null) => Promise<T[]>, onPage?: (total: number) => void): Promise<T[]> {
  const all: T[] = [];
  let after: string | null = null;
  for (let i = 0; i < MAX_PAGES; i++) {
    const rows = await page(after);
    all.push(...rows);
    onPage?.(all.length);
    if (rows.length < EXPORT_PAGE) return all;
    after = rows[rows.length - 1]!.id;
  }
  throw new ExportTooLargeError();
}

const WORKOUT_COLUMNS =
  "id, performed_on, title, duration_min, started_at, imported_from, workout_sets(exercise_position, set_position, exercise_id, exercise_name, weight_kg, reps, done, set_type), cardio_sessions(source, activity, distance_km, duration_sec)";

type WorkoutRow = {
  id: string;
  performed_on: string;
  title: string;
  duration_min: number;
  started_at: string | null;
  imported_from: string | null;
  workout_sets: Array<{ exercise_position: number; set_position: number; exercise_id: string; exercise_name: string; weight_kg: number | string; reps: number; done: boolean; set_type: "working" | "warmup" }>;
  cardio_sessions: Array<{ source: string; activity: string; distance_km: number | string; duration_sec: number }>;
};

/** A workout row with its sets and cardio, as the export needs it. imported_from is kept: it marks Strava. */
export function rowToExportWorkout(w: WorkoutRow): ExportWorkout {
  const exercises = new Map<number, { exerciseId: string; name: string; sets: ExportWorkout["exercises"][number]["sets"][number][] }>();
  for (const s of [...w.workout_sets].sort((a, b) => a.exercise_position - b.exercise_position || a.set_position - b.set_position)) {
    const ex = exercises.get(s.exercise_position) ?? { exerciseId: s.exercise_id, name: currentExerciseName(s.exercise_id, s.exercise_name), sets: [] };
    ex.sets.push({ weightKg: Number(s.weight_kg), reps: s.reps, done: s.done, setType: s.set_type });
    exercises.set(s.exercise_position, ex);
  }
  const c = w.cardio_sessions[0];
  return {
    id: w.id,
    date: w.performed_on,
    title: currentSavedText(w.title),
    durationMin: w.duration_min,
    exercises: [...exercises.values()],
    ...(c ? { cardio: { source: c.source, activity: c.activity, distanceKm: Number(c.distance_km), durationSec: c.duration_sec } } : {}),
    ...(w.started_at ? { startedAt: Date.parse(w.started_at) } : {}),
    importedFrom: w.imported_from,
  };
}

/** Finished workouts between two days, with sets and cardio. Live workouts are left out. */
export async function exportWorkouts(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<ExportWorkout[]> {
  const uid = await currentUserId(db);
  return readExportPages(async (after) => {
    let q = db.from("workouts").select(WORKOUT_COLUMNS).eq("user_id", uid).not("finished_at", "is", null).gte("performed_on", from).lte("performed_on", to);
    if (after) q = q.gt("id", after);
    const rows = unwrap(await q.order("id").limit(EXPORT_PAGE)) as unknown as WorkoutRow[];
    return rows.map(rowToExportWorkout);
  }, onPage);
}

/** Older cardio saved on its own (no workout) between two days. Core leaves out Strava's. */
export async function exportLoneCardio(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<ExportLoneCardio[]> {
  const uid = await currentUserId(db);
  return readExportPages(async (after) => {
    let q = db.from("cardio_sessions").select("id, performed_on, started_at, source, activity, distance_km, duration_sec").eq("user_id", uid).is("workout_id", null).gte("performed_on", from).lte("performed_on", to);
    if (after) q = q.gt("id", after);
    const rows = unwrap(await q.order("id").limit(EXPORT_PAGE));
    return rows.map((c) => ({ id: c.id, date: c.performed_on, source: c.source, activity: c.activity, distanceKm: Number(c.distance_km), durationSec: c.duration_sec, ...(c.started_at ? { startedAt: Date.parse(c.started_at) } : {}) }));
  }, onPage);
}

/** Food logged between two days. */
export async function exportFoodLogs(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<LogEntry[]> {
  const uid = await currentUserId(db);
  return readExportPages(async (after) => {
    let q = db.from("food_logs").select("*").eq("user_id", uid).gte("logged_on", from).lte("logged_on", to);
    if (after) q = q.gt("id", after);
    return unwrap(await q.order("id").limit(EXPORT_PAGE)).map(rowToFoodLog);
  }, onPage);
}

/** Water logged between two days, with the moment each glass was logged. */
export async function exportWater(db: Db, from: string, to: string, onPage?: (total: number) => void): Promise<Array<WaterRow & { id: string }>> {
  const uid = await currentUserId(db);
  return readExportPages(async (after) => {
    let q = db.from("water_logs").select("id, logged_on, logged_at, amount_ml").eq("user_id", uid).gte("logged_on", from).lte("logged_on", to);
    if (after) q = q.gt("id", after);
    const rows = unwrap(await q.order("id").limit(EXPORT_PAGE));
    return rows.map((r) => ({ id: r.id, date: r.logged_on, ml: r.amount_ml, loggedAt: r.logged_at ? Date.parse(r.logged_at) : null }));
  }, onPage);
}
