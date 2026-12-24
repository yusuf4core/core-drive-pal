import { describe, expect, test } from "bun:test";
import { collapseSameSessions, duplicatesToDrop, earnsXp, healthConnectBatch, healthConnectReadResult, importBatchEmpty, healthConnectReads, healthConnectReasons, healthConnectStepOrigins, mayGoToAi, resolveImport, sharedWithOthers, stravaViaHealthConnect, writtenByStrava } from "../src/activity-sources.ts";
import { coachMaySee } from "../src/coach.ts";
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

describe("Health Connect: what Strava wrote is Strava data", () => {
  const run = (id, origin, extra = {}) => ({ id, origin, exerciseType: 56, startTime: "2026-12-20T07:00:00Z", endTime: "2026-12-20T07:40:00Z", distanceM: 8000, avgHr: 150, ...extra });

  test("Strava's packages are known by the record's data origin", () => {
    expect(writtenByStrava("com.strava")).toBe(true);
    expect(writtenByStrava("com.strava.beta")).toBe(true);
    expect(writtenByStrava("com.stravaganza")).toBe(false);
    expect(writtenByStrava("com.garmin.android.apps.connectmobile")).toBe(false);
    expect(writtenByStrava(null)).toBe(false);
  });

  test("a session written by Strava comes in as Strava, marked as read from Health Connect", () => {
    const b = healthConnectBatch({ ...empty, sessions: [run("s1", "com.strava")] }, 0);
    expect(b.activities).toHaveLength(1);
    const a = b.activities[0].activity;
    expect(a.source).toBe("Strava");
    expect(a.externalId).toBe("hc:s1");
    expect(stravaViaHealthConnect(a)).toBe(true);
  });

  test("so it earns no XP, is never shown to others and never goes to the coach or OpenAI", () => {
    const a = healthConnectBatch({ ...empty, sessions: [run("s1", "com.strava")] }, 0).activities[0].activity;
    expect(earnsXp(a.source)).toBe(false);
    expect(sharedWithOthers(a.source)).toBe(false);
    expect(mayGoToAi(a.source)).toBe(false);
    // The workout is saved with imported_from set to its source, which the coach checks.
    expect(coachMaySee(a.source)).toBe(false);
    expect(coachMaySee("Strava")).toBe(false);
    expect(coachMaySee("Health Connect")).toBe(true);
  });

  test("other apps' sessions are Health Connect's as before", () => {
    const a = healthConnectBatch({ ...empty, sessions: [run("g1", "com.garmin.android.apps.connectmobile")] }, 0).activities[0].activity;
    expect(a.source).toBe("Health Connect");
    expect(a.externalId).toBe("g1");
    expect(earnsXp(a.source)).toBe(true);
  });

  test("Strava's other records are left out: sleep, resting heart rate, HRV, weight and body fat", () => {
    const b = healthConnectBatch({
      ...empty,
      sleeps: [{ origin: "com.strava", startTime: "2026-12-19T23:00:00Z", endTime: "2026-12-20T07:00:00Z" }],
      restingHr: [{ origin: "com.strava", time: "2026-12-20T06:00:00Z", bpm: 50 }],
      hrv: [{ origin: "com.strava", time: "2026-12-20T06:00:00Z", ms: 70 }],
      weights: [{ origin: "com.strava", time: "2026-12-20T06:00:00Z", kg: 80 }],
      bodyFat: [{ origin: "com.strava", time: "2026-12-20T06:00:00Z", pct: 18 }],
    }, 0);
    expect(b.nights).toEqual([]);
    expect(b.days).toEqual([]);
    expect(b.readings).toEqual([]);
  });

  test("daily steps leave Strava out, and use the plain sum when Strava wrote none", () => {
    expect(healthConnectStepOrigins(["com.google.android.apps.fitness", "com.strava", "com.google.android.apps.fitness"])).toEqual(["com.google.android.apps.fitness"]);
    expect(healthConnectStepOrigins(["com.strava"])).toEqual([]);
    expect(healthConnectStepOrigins(["com.google.android.apps.fitness", null])).toBeNull();
  });
});

describe("The same run from the Strava connection and from Health Connect: one copy is kept", () => {
  const start = Date.parse("2026-12-20T07:00:00Z");
  const fromApi = { id: "w-api", source: "Strava", externalId: "123456", startedAt: start, durationSec: 2400 };
  const viaHc = { id: "w-hc", source: "Strava", externalId: "hc:s1", startedAt: start + 30_000, durationSec: 2380 };

  test("Health Connect's copy is skipped when the Strava connection already brought the run in", () => {
    expect(resolveImport({ source: "Strava", externalId: "hc:s1", startedAt: viaHc.startedAt, durationSec: viaHc.durationSec }, [fromApi])).toEqual({ action: "skip", keptId: "w-api" });
  });

  test("the Strava connection's copy replaces Health Connect's when it arrives second", () => {
    expect(resolveImport({ source: "Strava", externalId: "123456", startedAt: start, durationSec: 2400 }, [viaHc])).toEqual({ action: "insert", replaceIds: ["w-hc"] });
  });

  test("reading Health Connect again updates its own copy", () => {
    expect(resolveImport({ source: "Strava", externalId: "hc:s1", startedAt: viaHc.startedAt, durationSec: viaHc.durationSec }, [viaHc])).toEqual({ action: "update", id: "w-hc" });
  });

  test("when both are held, Health Connect's copy is the one dropped", () => {
    expect(duplicatesToDrop([viaHc, fromApi])).toEqual(["w-hc"]);
  });

  test("4Core's own recording still beats both", () => {
    const gps = { id: "w-gps", source: "GPS", externalId: null, startedAt: start, durationSec: 2400 };
    expect(duplicatesToDrop([viaHc, fromApi, gps]).sort()).toEqual(["w-api", "w-hc"]);
  });

  test("inside one Health Connect read, Strava's copy and a watch's copy of the run are one, kept as Strava", () => {
    const b = healthConnectBatch({ ...empty, sessions: [
      { id: "g1", origin: "com.garmin.android.apps.connectmobile", exerciseType: 56, startTime: "2026-12-20T07:00:00Z", endTime: "2026-12-20T07:40:00Z", distanceM: 8000, avgHr: 150, kcal: 500 },
      { id: "s1", origin: "com.strava", exerciseType: 56, startTime: "2026-12-20T07:00:30Z", endTime: "2026-12-20T07:40:00Z", distanceM: 8000 },
    ] }, 0);
    expect(b.activities.map((a) => [a.activity.source, a.activity.externalId])).toEqual([["Strava", "hc:s1"]]);
  });
});

describe("Health Connect: a first read with nothing in it", () => {
  const none = { activities: [], nights: [], days: [], readings: [] };
  test("a read that failed (no batch) is not empty: it is unread", () => {
    expect(importBatchEmpty(null)).toBe(false);
    expect(healthConnectReadResult(null)).toBe("unread");
    expect(healthConnectReadResult(none)).toBe("empty");
    expect(healthConnectReadResult({ ...none, days: [{ day: "2026-12-20", steps: 4200 }] })).toBe("ok");
  });
  test("is empty when nothing came, or only days and readings with nothing in them", () => {
    expect(importBatchEmpty(none)).toBe(true);
    expect(importBatchEmpty({ ...none, days: [{ day: "2026-12-20", steps: 0, restingHr: null }], readings: [{ date: "2026-12-20", weightKg: null, bodyFatPct: null }] })).toBe(true);
    expect(importBatchEmpty(healthConnectBatch({ ...empty, weights: [], bodyFat: [] }, 0))).toBe(true);
  });
  test("is not empty with any workout, night, steps, heart reading or weight", () => {
    expect(importBatchEmpty({ ...none, days: [{ day: "2026-12-20", steps: 4200 }] })).toBe(false);
    expect(importBatchEmpty({ ...none, days: [{ day: "2026-12-20", restingHr: 52 }] })).toBe(false);
    expect(importBatchEmpty({ ...none, readings: [{ date: "2026-12-20", weightKg: 72.4, bodyFatPct: null }] })).toBe(false);
    expect(importBatchEmpty({ ...none, nights: [{ sleptOn: "2026-12-20", minutes: 420, bedtime: null, wakeTime: null }] })).toBe(false);
  });
});
