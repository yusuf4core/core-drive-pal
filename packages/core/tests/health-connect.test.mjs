import { describe, expect, test } from "bun:test";
import { collapseSameSessions, healthConnectBatch, healthConnectReads, healthConnectReasons, resolveImport } from "../src/activity-sources.ts";
import { BODY_SOURCE_RANK, importedReading, shouldWriteBodyReading } from "../src/body-metrics.ts";

const empty = { sessions: [], sleeps: [], steps: [], restingHr: [], hrv: [] };

describe("Health Connect: what is asked for", () => {
  test("adults: workouts, steps, sleep, recovery, weight and body fat, read only", () => {
    expect(healthConnectReads(30)).toEqual(["ExerciseSession", "Distance", "TotalCaloriesBurned", "HeartRate", "Steps", "SleepSession", "RestingHeartRate", "HeartRateVariabilityRmssd", "Weight", "BodyFat"]);
    expect(healthConnectReasons(30)).toEqual(["workouts", "steps", "sleep", "recovery", "weight", "bodyFat"]);
  });

  test("under 18s, or an age not known, are never asked for body fat", () => {
    for (const age of [17, 16, 0]) {
      expect(healthConnectReads(age)).not.toContain("BodyFat");
      expect(healthConnectReads(age)).toContain("Weight");
      expect(healthConnectReasons(age)).not.toContain("bodyFat");
    }
    expect(healthConnectReads(18)).toContain("BodyFat");
  });
});

describe("Health Connect: importing scale readings", () => {
  test("the batch keeps the last weight and body fat of each local day", () => {
    const b = healthConnectBatch({ ...empty, weights: [{ time: "2026-12-20T06:50:00Z", kg: 80.6 }, { time: "2026-12-20T07:10:00Z", kg: 80.4 }], bodyFat: [{ time: "2026-12-20T07:10:00Z", pct: 19.4 }] }, 0);
    expect(b.readings).toEqual([{ date: "2026-12-20", weightKg: 80.4, bodyFatPct: 19.4 }]);
  });

  test("a reading just after midnight belongs to the member's own day", () => {
    const b = healthConnectBatch({ ...empty, weights: [{ time: "2026-12-20T23:30:00Z", kg: 80 }] }, 60);
    expect(b.readings[0].date).toBe("2026-12-21");
  });

  test("under 18s keep the weight and never the body fat, even when Health Connect holds it", () => {
    const [raw] = healthConnectBatch({ ...empty, weights: [{ time: "2026-12-20T07:00:00Z", kg: 61 }], bodyFat: [{ time: "2026-12-20T07:00:00Z", pct: 17 }] }, 0).readings;
    expect(importedReading(raw, "health_connect", 16)).toEqual({ date: "2026-12-20", source: "health_connect", weightKg: 61 });
    expect(importedReading(raw, "health_connect", 30)).toEqual({ date: "2026-12-20", source: "health_connect", weightKg: 61, bodyFatPct: 17 });
  });

  test("readings out of range are dropped", () => {
    expect(importedReading({ date: "2026-12-20", weightKg: 12, bodyFatPct: 90 }, "health_connect", 30)).toBeNull();
  });
});

describe("Health Connect and Google Health send the same reading: one is kept", () => {
  test("the rank is by hand, then Google Health, then Health Connect", () => {
    expect(BODY_SOURCE_RANK.slice(0, 3)).toEqual(["manual", "google_health", "health_connect"]);
  });

  test("Google Health first: the Health Connect copy is not written over it", () => {
    expect(shouldWriteBodyReading("health_connect", "google_health")).toBe(false);
  });

  test("Health Connect first: Google Health takes the day, and the day stays with it", () => {
    expect(shouldWriteBodyReading("google_health", "health_connect")).toBe(true);
    expect(shouldWriteBodyReading("health_connect", "google_health")).toBe(false);
  });

  test("each source may update its own reading, and nothing goes over one entered by hand", () => {
    expect(shouldWriteBodyReading("health_connect", "health_connect")).toBe(true);
    expect(shouldWriteBodyReading("google_health", "google_health")).toBe(true);
    expect(shouldWriteBodyReading("health_connect", "manual")).toBe(false);
    expect(shouldWriteBodyReading("google_health", "manual")).toBe(false);
    expect(shouldWriteBodyReading("health_connect", null)).toBe(true);
    expect(shouldWriteBodyReading("manual", "health_connect")).toBe(true);
  });

  test("a whole sync, both orders, ends with one reading from Google Health", () => {
    const sync = (order) => {
      let held = null;
      for (const source of order) if (shouldWriteBodyReading(source, held)) held = source;
      return held;
    };
    expect(sync(["google_health", "health_connect", "health_connect"])).toBe("google_health");
    expect(sync(["health_connect", "google_health", "health_connect"])).toBe("google_health");
  });

  test("the same workout from Google Health and Health Connect is kept once, from Google Health", () => {
    const start = Date.parse("2026-12-20T07:00:00Z");
    const google = { id: "w1", source: "Google Health", externalId: "g-1", startedAt: start, durationSec: 1800 };
    const hc = { source: "Health Connect", externalId: "hc-1", startedAt: start + 20_000, durationSec: 1790 };
    expect(resolveImport(hc, [google])).toEqual({ action: "skip", keptId: "w1" });
    const heldHc = { ...hc, id: "w2" };
    expect(resolveImport({ ...google, id: undefined }, [heldHc])).toEqual({ action: "insert", replaceIds: ["w2"] });
  });
});

describe("Health Connect: the same session written by two apps", () => {
  const run = (id, start, end, extra = {}) => ({ id, exerciseType: 56, startTime: start, endTime: end, ...extra });

  test("overlapping sessions become one, keeping the one with distance and heart rate", () => {
    const b = healthConnectBatch({
      ...empty,
      sessions: [
        run("watch", "2026-12-20T07:00:00Z", "2026-12-20T07:31:00Z"),
        run("runapp", "2026-12-20T07:00:30Z", "2026-12-20T07:30:00Z", { distanceM: 5100, avgHr: 150, kcal: 380 }),
      ],
    }, 0);
    expect(b.activities.length).toBe(1);
    expect(b.activities[0].activity.externalId).toBe("runapp");
  });

  test("with the same detail, the longer one is kept", () => {
    const b = healthConnectBatch({ ...empty, sessions: [run("short", "2026-12-20T07:00:00Z", "2026-12-20T07:20:00Z"), run("long", "2026-12-20T07:00:00Z", "2026-12-20T07:25:00Z")] }, 0);
    expect(b.activities.map((a) => a.activity.externalId)).toEqual(["long"]);
  });

  test("separate sessions on the same day both come in, in time order", () => {
    const b = healthConnectBatch({ ...empty, sessions: [run("pm", "2026-12-20T17:00:00Z", "2026-12-20T17:30:00Z"), run("am", "2026-12-20T07:00:00Z", "2026-12-20T07:30:00Z")] }, 0);
    expect(b.activities.map((a) => a.activity.externalId)).toEqual(["am", "pm"]);
  });

  test("collapseSameSessions keeps items it does not merge as they are", () => {
    const a = { activity: { externalId: "x", startedAt: 0, durationSec: 600, distanceKm: 0, avgHr: 0, calories: 0 }, date: "d" };
    expect(collapseSameSessions([a])).toEqual([a]);
    expect(collapseSameSessions([])).toEqual([]);
  });
});
