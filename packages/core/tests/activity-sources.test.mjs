import { afterAll, beforeAll, describe, expect, it, test } from "bun:test";
import {
  activityDate, bestDaily, canConnect, healthConnectBatch, connectionLine, duplicatesToDrop, googleHealthKind, healthConnectKind, HEALTH_CONNECT_TYPES, importedEntry,
  isAccountNotLinked, mayGoToAi, readinessFromVitals, resolveImport, sameActivity, sharedWithOthers, shouldWriteSleep, sourceRank, stravaKind,
  syncWindow, vitalsBaseline, worthImporting, FIRST_SYNC_DAYS, RESYNC_DAYS,
} from "../src/activity-sources.ts";
import { buildCores } from "../src/cores.ts";
import { entryCredit, performanceShare } from "../src/workout-credit.ts";

const T0 = Date.UTC(2026, 11, 12, 7, 0, 0);
const min = (m) => m * 60_000;

describe("the same activity from more than one place", () => {
  it("is the same when the times overlap by half the shorter one", () => {
    const gps = { startedAt: T0, durationSec: 1800 };
    expect(sameActivity(gps, { startedAt: T0 + min(2), durationSec: 1750 })).toBe(true);
    // A watch that kept recording a cool-down walk afterwards still matches.
    expect(sameActivity(gps, { startedAt: T0 - min(1), durationSec: 3600 })).toBe(true);
    // Back to back is two activities.
    expect(sameActivity(gps, { startedAt: T0 + min(30), durationSec: 1800 })).toBe(false);
    // A short overlap at the edges is two activities.
    expect(sameActivity(gps, { startedAt: T0 + min(25), durationSec: 1800 })).toBe(false);
    // No length: the same when they start within three minutes.
    expect(sameActivity({ startedAt: T0, durationSec: 0 }, { startedAt: T0 + min(2), durationSec: 0 })).toBe(true);
    expect(sameActivity({ startedAt: T0, durationSec: 0 }, { startedAt: T0 + min(4), durationSec: 0 })).toBe(false);
  });

  it("ranks 4Core's own recording first, then hand logs, then Strava, Google Health and Health Connect", () => {
    const order = ["Health Connect", "Strava", "GPS", "Google Health", "Manual"].sort((a, b) => sourceRank(a) - sourceRank(b));
    expect(order).toEqual(["GPS", "Manual", "Strava", "Google Health", "Health Connect"]);
  });

  it("skips an import when 4Core recorded the same run", () => {
    const held = [{ id: "gps1", source: "GPS", startedAt: T0, durationSec: 1800 }];
    expect(resolveImport({ source: "Strava", externalId: "s1", startedAt: T0 + 30_000, durationSec: 1790 }, held)).toEqual({ action: "skip", keptId: "gps1" });
    expect(resolveImport({ source: "Health Connect", externalId: "h1", startedAt: T0, durationSec: 1800 }, held)).toEqual({ action: "skip", keptId: "gps1" });
  });

  it("replaces a worse import with a better one, and skips a worse one", () => {
    const held = [{ id: "hc1", source: "Health Connect", externalId: "h1", startedAt: T0, durationSec: 1800 }];
    expect(resolveImport({ source: "Strava", externalId: "s1", startedAt: T0, durationSec: 1800 }, held)).toEqual({ action: "insert", replaceIds: ["hc1"] });
    const strava = [{ id: "st1", source: "Strava", externalId: "s1", startedAt: T0, durationSec: 1800 }];
    expect(resolveImport({ source: "Google Health", externalId: "g1", startedAt: T0, durationSec: 1800 }, strava)).toEqual({ action: "skip", keptId: "st1" });
  });

  it("updates the same activity from the same source rather than adding it again", () => {
    const held = [{ id: "st1", source: "Strava", externalId: "s1", startedAt: T0, durationSec: 1800 }];
    expect(resolveImport({ source: "Strava", externalId: "s1", startedAt: T0, durationSec: 1810 }, held)).toEqual({ action: "update", id: "st1" });
  });

  it("inserts an activity nothing else holds", () => {
    const held = [{ id: "gps1", source: "GPS", startedAt: T0, durationSec: 1800 }];
    expect(resolveImport({ source: "Strava", externalId: "s2", startedAt: T0 + min(240), durationSec: 1200 }, held)).toEqual({ action: "insert", replaceIds: [] });
  });

  it("keeps one copy of an activity that came from all four places, preferring 4Core", () => {
    const all = [
      { id: "hc", source: "Health Connect", startedAt: T0 + 5_000, durationSec: 1795 },
      { id: "gh", source: "Google Health", startedAt: T0 - 10_000, durationSec: 1820 },
      { id: "st", source: "Strava", startedAt: T0, durationSec: 1800 },
      { id: "gps", source: "GPS", startedAt: T0 + 20_000, durationSec: 1780 },
      { id: "other", source: "Strava", startedAt: T0 + min(300), durationSec: 900 },
    ];
    expect(duplicatesToDrop(all).sort()).toEqual(["gh", "hc", "st"]);
  });

  it("never drops the member's own recordings, even when two overlap", () => {
    const own = [
      { id: "a", source: "GPS", startedAt: T0, durationSec: 1800 },
      { id: "b", source: "Manual", startedAt: T0, durationSec: 1800 },
    ];
    expect(duplicatesToDrop(own)).toEqual([]);
  });

  it("keeps the earliest when two imports from the same source overlap", () => {
    const two = [
      { id: "late", source: "Strava", startedAt: T0 + 60_000, durationSec: 1800 },
      { id: "early", source: "Strava", startedAt: T0, durationSec: 1800 },
    ];
    expect(duplicatesToDrop(two)).toEqual(["late"]);
  });
});

describe("sleep and daily figures", () => {
  it("never writes an import over a night logged by hand", () => {
    expect(shouldWriteSleep("google_health", "manual")).toBe(false);
    expect(shouldWriteSleep("health_connect", "manual")).toBe(false);
  });
  it("fills an empty night, and a better source replaces a worse one", () => {
    expect(shouldWriteSleep("health_connect", null)).toBe(true);
    expect(shouldWriteSleep("google_health", "health_connect")).toBe(true);
    expect(shouldWriteSleep("health_connect", "google_health")).toBe(false);
    expect(shouldWriteSleep("google_health", "google_health")).toBe(true);
  });
  it("takes each figure from the best source that has it", () => {
    const day = bestDaily([
      { source: "health_connect", steps: 9000, restingHr: 58, hrvMs: null, activeKcal: 400 },
      { source: "google_health", steps: 8800, restingHr: null, hrvMs: 52, activeKcal: null },
    ]);
    expect(day).toEqual({ steps: 8800, restingHr: 58, hrvMs: 52, activeKcal: 400 });
  });
});

describe("Recovery from a watch", () => {
  const usual = Array.from({ length: 10 }, () => ({ restingHr: 55, hrvMs: 60 }));
  it("needs a few days before it has a baseline", () => {
    expect(vitalsBaseline(usual.slice(0, 3))).toEqual({ restingHr: null, hrvMs: null });
    expect(vitalsBaseline(usual)).toEqual({ restingHr: 55, hrvMs: 60 });
  });
  it("is the middle on a usual morning, higher when rested and lower when not", () => {
    const base = vitalsBaseline(usual);
    expect(readinessFromVitals({ restingHr: 55, hrvMs: 60 }, base)).toBe(60);
    expect(readinessFromVitals({ restingHr: 51, hrvMs: 72 }, base)).toBeGreaterThan(75);
    expect(readinessFromVitals({ restingHr: 62, hrvMs: 45 }, base)).toBeLessThan(30);
    expect(readinessFromVitals({ restingHr: 30, hrvMs: 200 }, base)).toBe(100);
    expect(readinessFromVitals({ restingHr: null, hrvMs: null }, base)).toBeNull();
    expect(readinessFromVitals({ restingHr: 55, hrvMs: 60 }, { restingHr: null, hrvMs: null })).toBeNull();
  });
  it("closes Recovery with a full night and a good morning", () => {
    const readinessScore = readinessFromVitals({ restingHr: 53, hrvMs: 66 }, vitalsBaseline(usual));
    const cores = buildCores({ kcal: 0, kcalTarget: 2000, protein: 0, proteinTarget: 120, waterMl: 0, waterTargetMl: 2500, canCount: 0, trainingDay: false, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, sleepHours: 8, readinessScore });
    expect(cores.find((c) => c.id === "recovery").closed).toBe(true);
  });
});

describe("activities into 4Core", () => {
  it("brings in runs, rides and walks, and nothing else", () => {
    expect(["Run", "TrailRun", "Walk", "Hike", "Ride", "GravelRide", "Swim", "WeightTraining", null].map(stravaKind)).toEqual(["run", "run", "walk", "hike", "ride", "ride", null, null, null]);
    expect(["RUNNING", "WALKING", "BIKING", "HIKING", "STATIONARY_BIKE", "WORKOUT", undefined].map(googleHealthKind)).toEqual(["run", "walk", "ride", "hike", "ride", null, null]);
    expect([HEALTH_CONNECT_TYPES.RUNNING, HEALTH_CONNECT_TYPES.WALKING, HEALTH_CONNECT_TYPES.BIKING, 0].map(healthConnectKind)).toEqual(["run", "walk", "ride", null]);
  });

  it("skips anything under a minute", () => {
    expect(worthImporting({ durationSec: 45 })).toBe(false);
    expect(worthImporting({ durationSec: 60 })).toBe(true);
  });

  const strava = { source: "Strava", externalId: "123", kind: "run", startedAt: T0, durationSec: 1820, distanceKm: 5.034, avgHr: 151.4, maxHr: 172, calories: 410, steps: 0, elevationGainM: 31.6, title: "Morning Run" };

  it("becomes a workout shaped like a GPS session, with no route", () => {
    const entry = importedEntry(strava, { id: "w1", date: "2026-12-12", week: 3 });
    expect(entry.title).toBe("Morning Run");
    expect(entry.dayId).toBe("own-session");
    expect(entry.durationMin).toBe(30);
    expect(entry.cardio.source).toBe("Strava");
    expect(entry.cardio.activity).toBe("run");
    expect(entry.cardio.distanceKm).toBe(5.03);
    expect(entry.cardio.avgPaceSecKm).toBe(362);
    expect(entry.cardio.elevationGainM).toBe(32);
    expect(entry.cardio.route).toEqual([]);
    expect(entry.finishedAt).toBe(T0 + 1820 * 1000);
  });

  it("credits Performance the same way as a GPS session", () => {
    const own = importedEntry(strava, { id: "w1", date: "2026-12-12", week: 1 });
    expect(entryCredit(own).closes).toBe(true);
    // Matched to a plan day but short of it: a share, as a short GPS session.
    const short = importedEntry(strava, { id: "w2", date: "2026-12-12", week: 1, day: { id: "d1", title: "Tempo run" }, targetShare: 0.6 });
    expect(short.title).toBe("Tempo run");
    expect(performanceShare(entryCredit(short))).toBeCloseTo(0.6, 5);
    expect(entryCredit(short).closes).toBe(false);
  });

  it("uses a plain name when the source gives none", () => {
    expect(importedEntry({ ...strava, title: "  ", kind: "hike" }, { id: "w3", date: "2026-12-12", week: 1 }).title).toBe("Hike");
  });

  it("dates an activity in the member's own time zone", () => {
    expect(activityDate(Date.UTC(2026, 11, 12, 23, 30), 60)).toBe("2026-12-13");
    expect(activityDate(Date.UTC(2026, 11, 12, 23, 30), 0)).toBe("2026-12-12");
  });
});

describe("privacy and connecting", () => {
  it("keeps Strava data to its member and away from AI", () => {
    expect(sharedWithOthers("Strava")).toBe(false);
    expect(mayGoToAi("Strava")).toBe(false);
    expect(sharedWithOthers("GPS")).toBe(true);
    expect(mayGoToAi("Google Health")).toBe(true);
  });

  it("spots Google Health's account not linked answer", () => {
    const body = { error: { code: 400, status: "FAILED_PRECONDITION", details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "ACCOUNT_NOT_LINKED" }] } };
    expect(isAccountNotLinked(body)).toBe(true);
    expect(isAccountNotLinked({ error: { code: 401 } })).toBe(false);
    expect(isAccountNotLinked(null)).toBe(false);
  });

  it("caps Google Health during the beta, but lets anyone connected reconnect", () => {
    expect(canConnect({ provider: "google_health", enabled: true, connectedCount: 89, cap: 90, alreadyConnected: false })).toEqual({ ok: true });
    expect(canConnect({ provider: "google_health", enabled: true, connectedCount: 90, cap: 90, alreadyConnected: false })).toEqual({ ok: false, reason: "full" });
    expect(canConnect({ provider: "google_health", enabled: true, connectedCount: 90, cap: 90, alreadyConnected: true })).toEqual({ ok: true });
    expect(canConnect({ provider: "strava", enabled: false, connectedCount: 0, cap: null, alreadyConnected: false })).toEqual({ ok: false, reason: "off" });
  });

  it("reaches back two weeks the first time, then a few days", () => {
    const now = T0;
    expect(syncWindow(null, now).from).toBe(now - FIRST_SYNC_DAYS * 86_400_000);
    expect(syncWindow(now - 3_600_000, now).from).toBe(now - RESYNC_DAYS * 86_400_000);
  });

  it("says where each connection stands", () => {
    expect(connectionLine("google_health", "not_linked", null, T0)).toBe("Set up the Google Health app first, then connect.");
    expect(connectionLine("strava", null, null, T0)).toBe("Not connected");
    expect(connectionLine("strava", "connected", T0 - min(1), T0)).toBe("Synced just now");
    expect(connectionLine("strava", "connected", T0 - min(14), T0)).toBe("Synced 14 min ago");
    expect(connectionLine("strava", "connected", T0 - min(180), T0)).toBe("Synced 3 h ago");
    // Days follow the calendar on the phone’s clock.
    const at = (day, hour) => new Date(2026, 11, day, hour, 0).getTime();
    expect(connectionLine("strava", "connected", at(20, 8), at(21, 9))).toBe("Synced yesterday");
    expect(connectionLine("strava", "connected", at(19, 23), at(21, 9))).toBe("Synced 2 days ago");
    expect(connectionLine("strava", "connected", at(16, 12), at(21, 9))).toBe("Synced 5 days ago");
    // Either side of midnight: the same day reads in hours, even when they round to 24.
    const atMin = (day, hour, minute) => new Date(2026, 11, day, hour, minute).getTime();
    expect(connectionLine("strava", "connected", atMin(21, 0, 10), atMin(21, 23, 50))).toBe("Synced 23 h ago");
    expect(connectionLine("strava", "connected", atMin(20, 23, 50), atMin(21, 0, 10))).toBe("Synced 20 min ago");
    expect(connectionLine("strava", "connected", atMin(20, 22, 0), atMin(21, 9, 0))).toBe("Synced 11 h ago");
    // Exactly 24 hours across a day boundary is yesterday.
    expect(connectionLine("strava", "connected", atMin(20, 23, 50), atMin(21, 23, 50))).toBe("Synced yesterday");
    expect(connectionLine("strava", "connected", atMin(20, 0, 10), atMin(21, 0, 10))).toBe("Synced yesterday");
    expect(connectionLine("strava", "needs_reconnect", T0, T0)).toBe("Connection lost. Connect again.");
  });

  describe("across the UK clock changes", () => {
    // The phone's clock in the UK. Times below are written in UTC, so none is ambiguous.
    const was = process.env.TZ;
    beforeAll(() => {
      process.env.TZ = "Europe/London";
    });
    afterAll(() => {
      if (was === undefined) delete process.env.TZ;
      else process.env.TZ = was;
    });
    const utc = (month, day, hour, minute) => Date.UTC(2026, month - 1, day, hour, minute);
    const line = (from, to) => connectionLine("strava", "connected", from, to);

    it("runs on UK time", () => {
      expect(new Date(utc(7, 1, 12, 0)).getHours()).toBe(13);
      expect(new Date(utc(12, 1, 12, 0)).getHours()).toBe(12);
    });

    it("says the hours that really passed on the 25-hour day in October, never “yesterday” for today", () => {
      // Sun 25 Oct 2026: 00:10 BST (23:10 UTC the day before) to 23:10 GMT is 24 hours on one calendar day.
      expect(line(utc(10, 24, 23, 10), utc(10, 25, 23, 10))).toBe("Synced 24 h ago");
      // 24 h 49 min: never rounded up to 25, which would be more than a calendar day.
      expect(line(utc(10, 24, 23, 10), utc(10, 25, 23, 59))).toBe("Synced 24 h ago");
      // 23 h 40 min on that day is never rounded up to 24: it shows 24 only once 24 hours have passed.
      expect(line(utc(10, 24, 23, 10), utc(10, 25, 22, 50))).toBe("Synced 23 h ago");
      // Into the next day it is yesterday, as on any other day.
      expect(line(utc(10, 24, 23, 10), utc(10, 26, 0, 10))).toBe("Synced yesterday");
    });

    it("never says 24 h on the 23-hour day in March, where the same day cannot hold 24 hours", () => {
      // Sun 29 Mar 2026: 00:10 GMT to 23:50 BST (22:50 UTC) is 22 h 40 min.
      expect(line(utc(3, 29, 0, 10), utc(3, 29, 22, 50))).toBe("Synced 23 h ago");
      // From 23:30 on the Saturday to 23:00 on the Sunday is 22 h 30 min, across midnight: hours, as under 24.
      expect(line(utc(3, 28, 23, 30), utc(3, 29, 22, 0))).toBe("Synced 23 h ago");
    });
  });
});

describe("healthConnectBatch", () => {
  const empty = { sessions: [], sleeps: [], steps: [], restingHr: [], hrv: [] };

  test("runs, walks and rides come in, dated in the member's time zone; other types and mis-taps do not", () => {
    const b = healthConnectBatch({
      ...empty,
      sessions: [
        { id: "a", exerciseType: 56, startTime: "2026-12-10T23:30:00Z", endTime: "2026-12-11T00:10:00Z", distanceM: 6200, kcal: 410, avgHr: 152 },
        { id: "b", exerciseType: 79, startTime: "2026-12-10T08:00:00Z", endTime: "2026-12-10T08:00:30Z" },
        { id: "c", exerciseType: 74, startTime: "2026-12-10T09:00:00Z", endTime: "2026-12-10T10:00:00Z" },
      ],
    }, 60);
    expect(b.activities.length).toBe(1);
    expect(b.activities[0].date).toBe("2026-12-11");
    expect(b.activities[0].activity).toMatchObject({ source: "Health Connect", externalId: "a", kind: "run", durationSec: 2400, distanceKm: 6.2, calories: 410, avgHr: 152 });
  });

  test("the longest night per date, less time awake; naps left out", () => {
    const b = healthConnectBatch({
      ...empty,
      sleeps: [
        { startTime: "2026-12-10T22:30:00Z", endTime: "2026-12-11T06:30:00Z", awakeMin: 30 },
        { startTime: "2026-12-11T13:00:00Z", endTime: "2026-12-11T14:00:00Z" },
      ],
    }, 0);
    expect(b.nights).toEqual([{ sleptOn: "2026-12-11", minutes: 450, bedtime: "2026-12-10T22:30:00.000Z", wakeTime: "2026-12-11T06:30:00.000Z" }]);
  });

  test("daily figures: steps, the lowest resting heart rate and the average HRV", () => {
    const b = healthConnectBatch({
      ...empty,
      steps: [{ day: "2026-12-11", count: 8123.4 }],
      restingHr: [{ time: "2026-12-11T07:00:00Z", bpm: 58 }, { time: "2026-12-11T15:00:00Z", bpm: 55 }],
      hrv: [{ time: "2026-12-11T03:00:00Z", ms: 40 }, { time: "2026-12-11T04:00:00Z", ms: 50 }],
    }, 0);
    expect(b.days).toEqual([{ day: "2026-12-11", steps: 8123, restingHr: 55, hrvMs: 45 }]);
  });
});

describe("Health Connect smart scale readings", () => {
  test("the last weight and body fat of each local day", async () => {
    const { healthConnectBatch } = await import("../src/activity-sources.ts");
    const b = healthConnectBatch({ sessions: [], sleeps: [], steps: [], restingHr: [], hrv: [], weights: [{ time: "2026-12-20T07:00:00Z", kg: 80.4 }, { time: "2026-12-20T20:00:00Z", kg: 81 }, { time: "2026-12-21T07:00:00Z", kg: 0 }], bodyFat: [{ time: "2026-12-20T07:00:00Z", pct: 19.5 }] }, 0);
    expect(b.readings).toEqual([{ date: "2026-12-20", weightKg: 81, bodyFatPct: 19.5 }]);
    expect(healthConnectBatch({ sessions: [], sleeps: [], steps: [], restingHr: [], hrv: [] }, 0).readings).toEqual([]);
  });
});
