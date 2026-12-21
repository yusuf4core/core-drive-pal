import { describe, expect, it } from "bun:test";
import { workoutsCsv } from "@4core/core/csv";
import { METRIC } from "@4core/core/units";
import type { Db } from "../src/client";
import { EXPORT_PAGE, ExportTooLargeError, exportFoodLogs, exportLoneCardio, exportWater, exportWorkouts, MAX_PAGES, readAllPages, rowToExportWorkout } from "../src/csv-export";

/**
 * A client whose tables answer from a list sorted by id, a page after the last id at a time, and that records every
 * call made on the query. Only reads exist on it: any insert, update, upsert or delete would throw.
 */
function fake(rows: Array<{ id: string }>) {
  const calls: string[] = [];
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
    const all = await readAllPages(async (after) => (afters.push(after), ids.filter((r) => after === null || r.id > after).slice(0, EXPORT_PAGE)), (n) => seen.push(n));
    expect(all).toHaveLength(1200);
    expect(new Set(all.map((r) => r.id)).size).toBe(1200);
    expect(afters).toEqual([null, pad(EXPORT_PAGE - 1), pad(EXPORT_PAGE * 2 - 1)]);
    expect(seen).toEqual([EXPORT_PAGE, EXPORT_PAGE * 2, 1200]);
  });
  it("neither repeats nor skips when a row is added or removed between pages", async () => {
    const ids = Array.from({ length: EXPORT_PAGE + 10 }, (_, i) => ({ id: pad(i * 10) }));
    let first = true;
    const all = await readAllPages(async (after) => {
      if (!first) {
        ids.splice(0, 1); // an earlier row is deleted mid-export
        ids.unshift({ id: "000001" }); // and an earlier one inserted
      }
      first = false;
      return ids.filter((r) => after === null || r.id > after).slice(0, EXPORT_PAGE);
    });
    const later = all.slice(EXPORT_PAGE).map((r) => r.id);
    expect(later).toEqual(Array.from({ length: 10 }, (_, i) => pad((EXPORT_PAGE + i) * 10)));
  });
  it("throws rather than make a short file past the page limit", async () => {
    let asked = 0;
    await expect(readAllPages(async () => (asked++, Array.from({ length: EXPORT_PAGE }, (_, i) => ({ id: pad(asked * EXPORT_PAGE + i) }))))).rejects.toBeInstanceOf(ExportTooLargeError);
    expect(asked).toBe(MAX_PAGES);
  });
});

// Rows shaped as the import writes them (supabase/functions/_shared/health-import.ts): the workout with
// imported_from, one placeholder set, and the cardio row, as three inserts.
const importedWorkout = (over: Record<string, unknown> = {}) => ({
  id: "w-strava", performed_on: "2026-03-29", title: "Morning Run", duration_min: 30, started_at: "2026-03-29T07:00:00Z", imported_from: "Strava",
  workout_sets: [{ exercise_position: 0, set_position: 0, exercise_id: "sport-run", exercise_name: "Run", weight_kg: 0, reps: 1, done: true, set_type: "working" as const }],
  cardio_sessions: [{ source: "Strava", activity: "run", distance_km: 5.02, duration_sec: 1800 }],
  ...over,
});

describe("export rows keep the Strava mark", () => {
  it("keeps imported_from from the workout row", () => {
    expect(rowToExportWorkout(importedWorkout()).importedFrom).toBe("Strava");
    expect(rowToExportWorkout(importedWorkout({ imported_from: null, cardio_sessions: [] })).importedFrom).toBeNull();
  });
  it("leaves out a whole Strava import: workout, set and cardio", () => {
    const out = workoutsCsv([rowToExportWorkout(importedWorkout())], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.text).not.toContain("Morning Run");
  });
  it("leaves out half a Strava import whose cardio row never landed", () => {
    const out = workoutsCsv([rowToExportWorkout(importedWorkout({ cardio_sessions: [] }))], METRIC);
    expect(out.leftOut).toBe(1);
    expect(out.rows).toBe(0);
    expect(out.text).not.toContain("Morning Run");
  });
  it("keeps a Google Health import as one cardio line, without its placeholder set", () => {
    const row = importedWorkout({ id: "w-g", imported_from: "Google Health", title: "Walk", cardio_sessions: [{ source: "Google Health", activity: "walk", distance_km: 3, duration_sec: 2400 }] });
    const out = workoutsCsv([rowToExportWorkout(row)], METRIC);
    expect(out.rows).toBe(1);
    expect(out.text).toContain("2026-03-29,Walk,Walk,Google Health,30,,,,,,3,0:40:00");
  });
});

describe("export reads", () => {
  it("reads only the member's own finished workouts, and only the columns the file needs", async () => {
    const { db, calls } = fake([importedWorkout({ id: "w1", imported_from: null, title: "Upper A", workout_sets: [], cardio_sessions: [] })]);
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
