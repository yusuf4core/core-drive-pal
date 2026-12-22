import { describe, expect, it } from "bun:test";
import { activityEntry } from "@4core/core/activities";
import { importedEntry, type ImportedActivity } from "@4core/core/activity-sources";
import { describedStrengthEntry } from "@4core/core/ai-logging";
import { workoutsCsv } from "@4core/core/csv";
import { exerciseById } from "@4core/core/exercises";
import { addExercise, finishLiveWorkout, removeSet, startWorkout, tickSet, updateSet } from "@4core/core/workout-session";
import { addFix, runEntry, startRun } from "@4core/core/gps-run";
import { ownSessionEntry } from "@4core/core/own-sessions";
import type { WorkoutEntry } from "@4core/core/programmes";
import { METRIC } from "@4core/core/units";
import type { Db } from "../src/client";
import { EXPORT_PAGE, ExportTooLargeError, exportFoodLogs, exportLoneCardio, exportWater, exportWorkouts, MAX_PAGES, readExportPages, rowToExportWorkout } from "../src/csv-export";
import { workoutToRows } from "../src/mappers";

/**
 * A client whose tables answer from a list sorted by id, a page after the last id at a time, and that records every
 * call made on the query. Only reads exist on it: any insert, update, upsert or delete would throw. `beforePage` runs
 * before each page is answered (1, 2, ...), so a test can change the table mid-export.
 */
function fake(rows: Array<{ id: string }>, beforePage?: (page: number) => void) {
  const calls: string[] = [];
  let pages = 0;
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    from(table: string) {
      calls.push(`from:${table}`);
      let after: string | null = null;
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "not", "is", "gte", "lte", "order"]) q[m] = (...args: unknown[]) => (calls.push(`${m}:${args.map(String).join(",")}`), q);
      q["gt"] = (col: string, value: string) => (calls.push(`gt:${col},${value}`), (after = value), q);
      q["limit"] = async (n: number) => {
        calls.push(`limit:${n}`);
        beforePage?.(++pages);
        const sorted = [...rows].sort((a, b) => a.id.localeCompare(b.id)).filter((r) => after === null || r.id > after);
        return { data: sorted.slice(0, n), error: null };
      };
      return q;
    },
  } as unknown as Db;
  return { db, calls };
}

const pad = (n: number) => String(n).padStart(6, "0");

describe("paged reads", () => {
  it("reads after the last id until a short page, reporting the running total", async () => {
    const seen: number[] = [];
    const ids = Array.from({ length: 1200 }, (_, i) => ({ id: pad(i) }));
    const afters: Array<string | null> = [];
    const all = await readExportPages(async (after) => (afters.push(after), ids.filter((r) => after === null || r.id > after).slice(0, EXPORT_PAGE)), (n) => seen.push(n));
    expect(all).toHaveLength(1200);
    expect(new Set(all.map((r) => r.id)).size).toBe(1200);
    expect(afters).toEqual([null, pad(EXPORT_PAGE - 1), pad(EXPORT_PAGE * 2 - 1)]);
    expect(seen).toEqual([EXPORT_PAGE, EXPORT_PAGE * 2, 1200]);
  });
  // Each export read with a row of its own table. Any of them losing its keyset filter fails here.
  const READS: Array<[string, (db: Db) => Promise<Array<{ id: string }>>, (id: string) => Record<string, unknown>]> = [
    ["workouts", (db) => exportWorkouts(db, "2026-01-01", "2026-12-21"), (id) => ({ id, performed_on: "2026-12-01", title: "Upper A", duration_min: 50, started_at: null, imported_from: null, workout_sets: [], cardio_sessions: [] })],
    ["lone cardio", (db) => exportLoneCardio(db, "2026-01-01", "2026-12-21"), (id) => ({ id, performed_on: "2026-12-01", started_at: null, source: "Manual", activity: "run", distance_km: "5", duration_sec: 1500 })],
    ["food", (db) => exportFoodLogs(db, "2026-01-01", "2026-12-21"), (id) => ({ id, logged_on: "2026-12-01", logged_time: "12:30:00", meal: "lunch", kind: "food", sku: null, name: "Wrap", brand: null, serving_label: "1 wrap", qty: 1, kcal: 450, protein: 30, carbs: 50, sugar: 0, fat: 12, sat_fat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0, source: "search", points: 0, edited: false, food_id: null, unit: "serving", amount: null, serving_grams: null })],
    ["water", (db) => exportWater(db, "2026-01-01", "2026-12-21"), (id) => ({ id, logged_on: "2026-12-01", logged_at: null, amount_ml: 250 })],
  ];
  it.each(READS)("%s: neither repeats nor skips when rows are added or removed between pages (the real read, against a changing table)", async (_name, read, rowOf) => {
    // Rows 10 apart, so rows can be slipped in between. 510 rows: a full page, then a short one.
    const row = (i: number) => rowOf(pad(i)) as { id: string };
    const table = Array.from({ length: EXPORT_PAGE + 10 }, (_, i) => row(i * 10));
    const lastOfFirst = pad((EXPORT_PAGE - 1) * 10);
    const { db, calls } = fake(table, (page) => {
      if (page !== 2) return;
      // While the export runs: a row before the cursor is deleted and one inserted (an offset read would shift by
      // two here), and after the cursor one is deleted and one added.
      table.splice(table.findIndex((r) => r.id === pad(30)), 1);
      table.push(row(5), row(11), row(12));
      table.splice(table.findIndex((r) => r.id === pad(EXPORT_PAGE * 10 + 20)), 1);
      table.push(row(EXPORT_PAGE * 10 + 5));
    });
    const all = await read(db);
    const ids = all.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    // The second page starts after the first page's last id, whatever moved before it.
    expect(calls).toContain(`gt:id,${lastOfFirst}`);
    expect(calls.filter((c) => c.startsWith("gt:"))).toEqual([`gt:id,${lastOfFirst}`]);
    // Every row of the first page once; then every row after the cursor as it stands, the new one included.
    expect(ids.slice(0, EXPORT_PAGE)).toEqual(Array.from({ length: EXPORT_PAGE }, (_, i) => pad(i * 10)));
    const after = [EXPORT_PAGE * 10, EXPORT_PAGE * 10 + 5, ...Array.from({ length: 9 }, (_, i) => (EXPORT_PAGE + 1 + i) * 10).filter((n) => n !== EXPORT_PAGE * 10 + 20)];
    expect(ids.slice(EXPORT_PAGE)).toEqual(after.map(pad));
  });
  it("throws rather than make a short file past the page limit", async () => {
    let asked = 0;
    await expect(readExportPages(async () => (asked++, Array.from({ length: EXPORT_PAGE }, (_, i) => ({ id: pad(asked * EXPORT_PAGE + i) }))))).rejects.toBeInstanceOf(ExportTooLargeError);
    expect(asked).toBe(MAX_PAGES);
  });
});

// Rows made by the real writers, then read back in the shape the export's select returns them: the saved workout
// row (with imported_from as the import sets it, supabase/functions/_shared/health-import.ts), its sets, its cardio.
const T0 = Date.UTC(2026, 11, 12, 8, 0, 0);
type Selected = Parameters<typeof rowToExportWorkout>[0];
function saved(entry: WorkoutEntry, importedFrom: string | null = null): Selected {
  const rows = workoutToRows(entry, "me", { id: `w-${entry.id}` });
  return {
    id: rows.workout.id!,
    performed_on: rows.workout.performed_on,
    title: rows.workout.title,
    duration_min: rows.workout.duration_min!,
    started_at: rows.workout.started_at ?? null,
    imported_from: importedFrom,
    workout_sets: rows.sets.map((s) => ({ exercise_position: s.exercise_position, set_position: s.set_position, exercise_id: s.exercise_id, exercise_name: s.exercise_name, weight_kg: s.weight_kg!, reps: s.reps!, done: s.done!, set_type: s.set_type as "working" | "warmup" })),
    // As PostgREST sends a numeric: a string.
    cardio_sessions: rows.cardio ? [{ source: rows.cardio.source!, activity: rows.cardio.activity!, distance_km: String(rows.cardio.distance_km), duration_sec: rows.cardio.duration_sec! }] : [],
  };
}
/** An activity as an import brings it in: 30:34 and 7.77 km. */
const activity = (over: Partial<ImportedActivity> = {}): ImportedActivity => ({ source: "Google Health", externalId: "x1", kind: "run", startedAt: Date.UTC(2026, 2, 29, 7, 0), durationSec: 1834, distanceKm: 7.77, avgHr: 0, maxHr: 0, calories: 0, steps: 0, elevationGainM: null, title: "Walkies", ...over });
const imported = (a: ImportedActivity, id = "1") => saved(importedEntry(a, { id, date: "2026-03-29", week: 1 }), a.source);
const lines = (rows: Selected[]) => workoutsCsv(rows.map(rowToExportWorkout), METRIC).text.replace(/^﻿/, "").trim().split("\r\n").slice(1);

describe("export rows from the real writers", () => {
  it("keeps imported_from from the workout row", () => {
    expect(rowToExportWorkout(imported(activity({ source: "Strava" }))).importedFrom).toBe("Strava");
    expect(rowToExportWorkout(saved(ownSessionEntry({ id: "2", exerciseId: "sport-class", title: "Class", minutes: 60, effort: "steady", date: "2026-12-03", now: T0, programme: null, day: null, week: 1 }))).importedFrom).toBeNull();
  });
  it("writes a Google Health run as one line, with its time and distance and no placeholder set", () => {
    expect(lines([imported(activity())])).toEqual(["2026-03-29,Walkies,Run,Google Health,31,,,,,,7.77,0:30:34"]);
  });
  it("writes each imported kind as one line", () => {
    for (const kind of ["run", "walk", "hike", "ride"] as const) {
      const out = lines([imported(activity({ kind, source: "Health Connect" }))]);
      expect(out).toHaveLength(1);
      expect(out[0]).toEndWith(",Health Connect,31,,,,,,7.77,0:30:34");
    }
  });
  it("writes a GPS run, as gps-run.ts saves it, as one line", () => {
    let r = addFix(startRun({ id: "3", kind: "run", unit: "km", now: T0 }), { lat: 51.5, lng: -0.12, t: T0, accuracy: 8 });
    for (let s = 2; s <= 1200; s += 2) r = addFix(r, { lat: 51.5 + (3 * s) / 111_195.08, lng: -0.12, t: T0 + s * 1000, accuracy: 8 });
    const out = lines([saved(runEntry(r, { now: T0 + 1_200_000, date: "2026-12-12", programme: null, day: null, week: 1 }))]);
    expect(out).toHaveLength(1);
    expect(out[0]).toStartWith("2026-12-12,Run,Run,4Core,20,,,,,,3.6");
    expect(out[0]).toEndWith(",0:20:00");
  });
  it("writes a class from Log a session as one line of its minutes", () => {
    const entry = ownSessionEntry({ id: "4", exerciseId: "sport-class", title: "Fitness class", minutes: 60, effort: "steady", date: "2026-12-03", now: T0, programme: null, day: null, week: 1 });
    expect(lines([saved(entry)])).toEqual([`2026-12-03,Fitness class,${entry.exercises[0]!.name},4Core,60,,,,,,,`]);
  });
  it("keeps one set of Run for Time from the workout logger: 30 minutes logged, finished after 2", () => {
    const empty = { id: "empty", dayLabel: "Thu", title: "Workout", estMinutes: 0, load: "moderate" as const, exercises: [] };
    const ctx = { history: [], feedback: [], age: 30, equipment: ["bodyweight" as const], week: 1, deloadEvery: 6 };
    let live = startWorkout({ id: "6", programme: { id: "free", deloadEvery: 6 }, day: empty, date: "2026-12-10", week: 1, now: T0, ctx });
    live = addExercise(live, exerciseById("run-minutes")!, ctx);
    const sets = live.exercises[0]!.sets;
    for (const s of sets.slice(1)) live = removeSet(live, s.id);
    live = updateSet(live, sets[0]!.id, { reps: 30, weightKg: 0 });
    live = tickSet(live, sets[0]!.id, T0 + 60_000);
    const { entry } = finishLiveWorkout(live, { history: [], age: 30, now: T0 + 2 * 60_000 });
    expect(lines([saved(entry)])).toEqual([`2026-12-10,${entry.title},Strength,4Core,2,${entry.exercises[0]!.name},1,Working,30,0,,`]);
  });
  it("keeps an AI-described set of Swim", () => {
    const entry = describedStrengthEntry([{ kind: "exercise", said: "swim", exercise: exerciseById("sport-swim")!, score: 1, confidence: "high", sets: 1, reps: 40, weightKg: 0 }], { id: "7", date: "2026-12-11", now: T0, week: 1 })!;
    const out = lines([saved(entry)]);
    expect(out).toHaveLength(1);
    expect(out[0]).toContain(`,${entry.exercises[0]!.name},1,Working,40,0,,`);
  });
  it("writes Log activity as one line with its distance", () => {
    const entry = activityEntry({ id: "5", activityId: "walk", minutes: 45, effort: "moderate", distanceKm: 4.2, kcal: 200, date: "2026-12-02", now: T0, programme: null, day: null, targetShare: null, week: 1 });
    expect(lines([saved(entry)])).toEqual(["2026-12-02,Walk,Walk,4Core,45,,,,,,4.2,0:45:00"]);
  });
  it("leaves out a whole Strava import: workout, set and cardio", () => {
    const out = workoutsCsv([rowToExportWorkout(imported(activity({ source: "Strava", title: "Morning Run" })))], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.text).not.toContain("Morning Run");
  });
  it("leaves out half a Strava import whose cardio row never landed", () => {
    const out = workoutsCsv([rowToExportWorkout({ ...imported(activity({ source: "Strava", title: "Morning Run" })), cardio_sessions: [] })], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.rows).toBe(0);
    expect(out.text).not.toContain("Morning Run");
  });
});

describe("export reads", () => {
  it("reads only the member's own finished workouts, and only the columns the file needs", async () => {
    const { db, calls } = fake([{ id: "w1", performed_on: "2026-12-01", title: "Upper A", duration_min: 50, started_at: null, imported_from: null, workout_sets: [], cardio_sessions: [] } as never]);
    const out = await exportWorkouts(db, "2026-01-01", "2026-12-21");
    expect(out.map((w) => w.title)).toEqual(["Upper A"]);
    expect(calls).toContain("from:workouts");
    expect(calls).toContain("eq:user_id,me");
    expect(calls).toContain("not:finished_at,is,null");
    expect(calls).toContain("gte:performed_on,2026-01-01");
    expect(calls).toContain("lte:performed_on,2026-12-21");
    expect(calls).toContain("order:id");
    expect(calls).toContain(`limit:${EXPORT_PAGE}`);
    const select = calls.find((c) => c.startsWith("select:"))!;
    expect(select).toContain("imported_from");
    for (const col of ["route", "splits", "heart_rate_zones", "*"]) expect(select).not.toContain(col);
  });
  it("reads the member's own cardio saved with no workout", async () => {
    const { db, calls } = fake([{ id: "c1", performed_on: "2026-02-01", started_at: null, source: "Manual", activity: "run", distance_km: "5", duration_sec: 1500 } as never]);
    expect(await exportLoneCardio(db, "2026-01-01", "2026-12-21")).toEqual([{ id: "c1", date: "2026-02-01", source: "Manual", activity: "run", distanceKm: 5, durationSec: 1500 }]);
    expect(calls).toContain("from:cardio_sessions");
    expect(calls).toContain("eq:user_id,me");
    expect(calls).toContain("is:workout_id,null");
    expect(calls.find((c) => c.startsWith("select:"))).not.toContain("route");
  });
  it("reads only the member's own food", async () => {
    const { db, calls } = fake([]);
    expect(await exportFoodLogs(db, "2026-01-01", "2026-12-21")).toEqual([]);
    expect(calls).toContain("from:food_logs");
    expect(calls).toContain("eq:user_id,me");
  });
  it("reads only the member's own water, with when it was logged", async () => {
    const { db, calls } = fake([{ id: "a", logged_on: "2026-12-01", logged_at: "2026-12-01T08:00:00Z", amount_ml: 250 } as never]);
    expect(await exportWater(db, "2026-01-01", "2026-12-21")).toEqual([{ id: "a", date: "2026-12-01", ml: 250, loggedAt: Date.parse("2026-12-01T08:00:00Z") }]);
    expect(calls).toContain("from:water_logs");
    expect(calls).toContain("eq:user_id,me");
  });
});
