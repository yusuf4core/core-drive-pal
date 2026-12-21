import { describe, expect, it } from "bun:test";
import type { Db } from "../src/client";
import { EXPORT_PAGE, exportFoodLogs, exportWater, exportWorkouts, readAllPages } from "../src/csv-export";

/**
 * A client whose tables answer from a list, a page at a time, and that records every call made on the query.
 * Only reads exist on it: any insert, update, upsert or delete would throw.
 */
function fake(rows: unknown[]) {
  const calls: string[] = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    from(table: string) {
      calls.push(`from:${table}`);
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "not", "gte", "lte", "order"]) q[m] = (...args: unknown[]) => (calls.push(`${m}:${args.map(String).join(",")}`), q);
      q["range"] = async (a: number, b: number) => (calls.push(`range:${a},${b}`), { data: rows.slice(a, b + 1), error: null });
      return q;
    },
  } as unknown as Db;
  return { db, calls };
}

describe("paged reads", () => {
  it("stops at the first short page and reports the running total", async () => {
    const seen: number[] = [];
    const all = await readAllPages(async (a, b) => Array.from({ length: Math.max(0, Math.min(b, 1199) - a + 1) }, (_, i) => a + i), (n) => seen.push(n));
    expect(all).toHaveLength(1200);
    expect(seen).toEqual([EXPORT_PAGE, EXPORT_PAGE * 2, 1200]);
  });
  it("asks once more after an exactly full page, and stops on the empty one", async () => {
    let asked = 0;
    const all = await readAllPages(async (a) => (asked++, a === 0 ? Array(EXPORT_PAGE).fill(1) : []));
    expect(all).toHaveLength(EXPORT_PAGE);
    expect(asked).toBe(2);
  });
});

describe("export reads", () => {
  it("reads only the member's own finished workouts, oldest first", async () => {
    const workout = { id: "w", user_id: "me", performed_on: "2026-12-01", week: 1, programme_id: "p", day_id: "d", title: "Upper A", duration_min: 50, volume_kg: 0, prs: [], started_at: null, finished_at: "2026-12-01T10:00:00Z", auto_finished: false, planned_sets: null, target_share: null };
    const { db, calls } = fake([{ ...workout, workout_sets: [], cardio_sessions: [] }]);
    const out = await exportWorkouts(db, "2026-01-01", "2026-12-21");
    expect(out.map((w) => w.title)).toEqual(["Upper A"]);
    expect(calls).toContain("from:workouts");
    expect(calls).toContain("eq:user_id,me");
    expect(calls).toContain("not:finished_at,is,null");
    expect(calls).toContain("gte:performed_on,2026-01-01");
    expect(calls).toContain("lte:performed_on,2026-12-21");
    expect(calls).toContain(`range:0,${EXPORT_PAGE - 1}`);
  });
  it("reads only the member's own food", async () => {
    const { db, calls } = fake([]);
    expect(await exportFoodLogs(db, "2026-01-01", "2026-12-21")).toEqual([]);
    expect(calls).toContain("from:food_logs");
    expect(calls).toContain("eq:user_id,me");
  });
  it("reads only the member's own water, with when it was logged", async () => {
    const { db, calls } = fake([{ logged_on: "2026-12-01", logged_at: "2026-12-01T08:00:00Z", amount_ml: 250 }]);
    expect(await exportWater(db, "2026-01-01", "2026-12-21")).toEqual([{ date: "2026-12-01", ml: 250, loggedAt: Date.parse("2026-12-01T08:00:00Z") }]);
    expect(calls).toContain("from:water_logs");
    expect(calls).toContain("eq:user_id,me");
  });
});
