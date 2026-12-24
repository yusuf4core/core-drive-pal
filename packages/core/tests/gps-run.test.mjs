import { describe, expect, it } from "bun:test";
import {
  addFix, AUTO_PAUSE_AFTER_MS, averagePace, canSaveRun, currentPace, distanceUnitFor, fixProblem, formatGpsDistance, formatGpsPace, haversineM, movingSec,
  pathLengthM, pauseRun, recoverRun, resumeRun, routeOutline, routeSegments, runCardio, runEntry, startRun, thinRoute, tick, trimRouteEnds,
  matchRunToPlan, planShare, plannedCardioTarget, PLAN_MATCH_SHARE, runDone, runSummaryTitle, MAX_SPEED_MS,
} from "../src/gps-run.ts";
import { buildCores } from "../src/cores.ts";
import { entryCredit, performanceLine, performanceShare, workoutCredit, workingSetsDone } from "../src/workout-credit.ts";

const M_PER_DEG = 111_195.08; // metres per degree of latitude on the mean Earth
const T0 = Date.UTC(2026, 11, 12, 8, 0, 0);
const START = { lat: 51.5, lng: -0.12 };

/** Fixes heading north at `speed` m/s, one every `every` seconds, from `from` metres and `at` ms. */
function northbound({ speed, seconds, every = 2, from = 0, at = T0, accuracy = 8, altitude }) {
  const out = [];
  for (let s = every; s <= seconds; s += every) {
    const m = from + speed * s;
    out.push({ lat: START.lat + m / M_PER_DEG, lng: START.lng, t: at + s * 1000, accuracy, altitude: altitude ? altitude(s) : null });
  }
  return out;
}
const begin = (opts = {}) => addFix(startRun({ id: "r1", kind: "run", unit: "km", now: T0, ...opts }), { ...START, t: T0, accuracy: 8 });
const feed = (r, fixes) => fixes.reduce(addFix, r);

describe("distance", () => {
  it("measures great-circle distance", () => {
    expect(haversineM(START, { lat: START.lat + 1 / M_PER_DEG * 1000, lng: START.lng })).toBeCloseTo(1000, 0);
    // London to Paris is about 344 km.
    expect(haversineM({ lat: 51.5074, lng: -0.1278 }, { lat: 48.8566, lng: 2.3522 }) / 1000).toBeCloseTo(343.6, 0);
    expect(haversineM(START, START)).toBe(0);
  });
  it("adds up a run from its fixes", () => {
    const r = feed(begin(), northbound({ speed: 3, seconds: 600 }));
    expect(r.distanceM).toBeCloseTo(1800, -1);
    expect(movingSec(r, T0 + 600_000)).toBe(600);
  });
  it("leaves out rough fixes and GPS jumps", () => {
    const r = begin();
    expect(fixProblem(r, { lat: 51.6, lng: -0.12, t: T0 + 2000, accuracy: 8 })).toBe("jump");
    expect(fixProblem(r, { ...START, t: T0 + 2000, accuracy: 80 })).toBe("inaccurate");
    expect(fixProblem(r, { ...START, t: T0 - 5000, accuracy: 5 })).toBe("old");
    const after = feed(r, [{ lat: 51.6, lng: -0.12, t: T0 + 2000, accuracy: 8 }, { lat: 51.5001, lng: -0.12, t: T0 + 4000, accuracy: 90 }]);
    expect(after.distanceM).toBe(0);
  });
  it("ignores jitter while standing", () => {
    const jitter = Array.from({ length: 4 }, (_, i) => ({ lat: START.lat + (i % 2 ? 1 : -1) / M_PER_DEG, lng: START.lng, t: T0 + (i + 1) * 1000, accuracy: 6 }));
    expect(feed(begin(), jitter).distanceM).toBe(0);
  });
});

describe("pace", () => {
  it("averages over moving time, per km or mile", () => {
    // 5:00 /km is 3.333 m/s.
    const r = feed(begin(), northbound({ speed: 1000 / 300, seconds: 900 }));
    expect(averagePace(r, T0 + 900_000)).toBeCloseTo(300, -0.5);
    expect(formatGpsPace(averagePace(r, T0 + 900_000))).toBe("5:00");
    const mi = feed(begin({ unit: "mi" }), northbound({ speed: 1000 / 300, seconds: 900 }));
    expect(averagePace(mi, T0 + 900_000)).toBeCloseTo(483, -0.5);
  });
  it("shows current pace from the last half minute", () => {
    const easy = feed(begin(), northbound({ speed: 2.5, seconds: 120 }));
    const fast = feed(easy, northbound({ speed: 5, seconds: 60, from: 300, at: T0 + 120_000 }));
    expect(currentPace(fast)).toBeCloseTo(200, -0.5);
    expect(averagePace(fast, T0 + 180_000)).toBeGreaterThan(250);
  });
  it("has no pace before there is any distance", () => {
    expect(currentPace(begin())).toBe(0);
    expect(formatGpsPace(0)).toBe("--:--");
    expect(formatGpsDistance(1234, "km")).toBe("1.23");
    expect(formatGpsDistance(1609.344 * 2.5, "mi")).toBe("2.50");
    expect(distanceUnitFor("imperial")).toBe("mi");
    expect(distanceUnitFor(null)).toBe("km");
  });
});

describe("auto-pause", () => {
  it("stops the clock when standing still and starts it again on the move", () => {
    let r = feed(begin(), northbound({ speed: 3, seconds: 60 }));
    // Standing at a crossing for 40 s: fixes keep coming, in the same spot.
    const stop = Array.from({ length: 20 }, (_, i) => ({ lat: START.lat + 180 / M_PER_DEG, lng: START.lng, t: T0 + 60_000 + (i + 1) * 2000, accuracy: 6 }));
    r = feed(r, stop);
    expect(r.status).toBe("auto-paused");
    // The clock stopped where the standing began, not 8 s later.
    expect(movingSec(r, T0 + 100_000)).toBe(60);
    r = feed(r, northbound({ speed: 3, seconds: 60, from: 180, at: T0 + 100_000 }));
    expect(r.status).toBe("recording");
    expect(movingSec(r, T0 + 160_000)).toBe(120);
    expect(r.distanceM).toBeCloseTo(360, -1);
  });
  it("pauses when the phone stops sending fixes, and resumes on the next move", () => {
    let r = feed(begin(), northbound({ speed: 3, seconds: 30 }));
    r = tick(r, T0 + 30_000 + AUTO_PAUSE_AFTER_MS - 1);
    expect(r.status).toBe("recording");
    r = tick(r, T0 + 30_000 + AUTO_PAUSE_AFTER_MS);
    expect(r.status).toBe("auto-paused");
    expect(movingSec(r, T0 + 300_000)).toBe(30);
    // Five minutes later they set off again. The first fixes are judged against each other, not the old stop.
    r = feed(r, northbound({ speed: 3, seconds: 20, from: 90, at: T0 + 330_000 }));
    expect(r.status).toBe("recording");
    expect(movingSec(r, T0 + 350_000)).toBeGreaterThanOrEqual(48);
    expect(movingSec(r, T0 + 350_000)).toBeLessThanOrEqual(50);
  });
  it("walks are slow but not stopped", () => {
    const r = feed(begin({ kind: "walk" }), northbound({ speed: 1.2, seconds: 120 }));
    expect(r.status).toBe("recording");
    expect(r.distanceM).toBeCloseTo(144, -1);
  });
});

describe("manual pause and splits", () => {
  it("pause stops time and distance, and a new route segment starts on resume", () => {
    let r = feed(begin(), northbound({ speed: 3, seconds: 60 }));
    r = pauseRun(r, T0 + 60_000);
    r = feed(r, northbound({ speed: 3, seconds: 60, from: 180, at: T0 + 60_000 }));
    expect(r.distanceM).toBeCloseTo(180, -1);
    r = resumeRun(r, T0 + 180_000);
    r = feed(r, northbound({ speed: 3, seconds: 30, from: 500, at: T0 + 180_000 }));
    expect(movingSec(r, T0 + 210_000)).toBe(90);
    // 180 m before the pause; after it, distance counts from the first fix, so 28 s at 3 m/s.
    expect(r.distanceM).toBeCloseTo(264, 0);
    expect(routeSegments(r)).toHaveLength(2);
  });
  it("splits each km, timed where it was crossed", () => {
    // 1 km at 5:00, then 1 km at 4:00.
    let r = feed(begin(), northbound({ speed: 1000 / 300, seconds: 300 }));
    r = feed(r, northbound({ speed: 1000 / 240, seconds: 300, from: 1000, at: T0 + 300_000 }));
    expect(r.splits.map((s) => s.n)).toEqual([1, 2]);
    expect(r.splits[0].timeSec).toBeCloseTo(300, -0.5);
    expect(r.splits[1].timeSec).toBeCloseTo(240, -0.5);
  });
  it("splits each mile for imperial members", () => {
    const r = feed(begin({ unit: "mi" }), northbound({ speed: 4, seconds: 900 }));
    expect(r.splits).toHaveLength(2);
    expect(r.splits[0].timeSec).toBeCloseTo(402, -0.5);
    const c = runCardio(r, T0 + 900_000);
    expect(c.splits[0].unit).toBe("mi");
    expect(c.distanceKm).toBeCloseTo(3.6, 1);
  });
  it("counts climbing, not noise", () => {
    const r = feed(begin(), northbound({ speed: 3, seconds: 120, altitude: (s) => 10 + s * 0.2 + (s % 4 ? 1 : -1) }));
    expect(Math.round(r.elevation.gainM)).toBeGreaterThanOrEqual(16);
    expect(Math.round(r.elevation.gainM)).toBeLessThanOrEqual(26);
  });
});

describe("crash safety and finishing", () => {
  it("a session found after the app closed is paused at its last moment", () => {
    let r = feed(begin(), northbound({ speed: 3, seconds: 120 }));
    r = tick(r, T0 + 121_000);
    const back = recoverRun(r);
    expect(back.status).toBe("paused");
    // An hour later the clock still says two minutes.
    expect(movingSec(back, T0 + 3_600_000)).toBe(121);
    const resumed = resumeRun(back, T0 + 3_600_000);
    expect(movingSec(resumed, T0 + 3_660_000)).toBe(181);
    expect(JSON.parse(JSON.stringify(back))).toEqual(back);
  });
  it("too short to save under 100 m or a minute", () => {
    expect(canSaveRun(feed(begin(), northbound({ speed: 3, seconds: 20 })), T0 + 20_000)).toBe(false);
    expect(canSaveRun(feed(begin(), northbound({ speed: 3, seconds: 90 })), T0 + 90_000)).toBe(true);
  });
  it("becomes a workout that closes Performance, like any session", () => {
    const r = feed(begin({ dayId: "ph-run-1", title: "Easy run" }), northbound({ speed: 3, seconds: 1200 }));
    const entry = runEntry(r, { now: T0 + 1_200_000, date: "2026-12-12", programme: { id: "p" }, day: { id: "ph-run-1", title: "Easy run" }, week: 2 });
    expect(entry.durationMin).toBe(20);
    expect(entry.dayId).toBe("ph-run-1");
    expect(entry.cardio.source).toBe("GPS");
    expect(entry.cardio.activity).toBe("run");
    expect(entry.cardio.distanceKm).toBeCloseTo(3.6, 1);
    expect(workoutCredit(entry.plannedSets, workingSetsDone(entry.exercises)).closes).toBe(true);
    const free = runEntry({ ...r, kind: "ride" }, { now: T0 + 1_200_000, date: "2026-12-12", programme: null, day: null, week: 1 });
    expect(free.exercises[0].exerciseId).toBe("sport-ride");
    expect(free.programmeId).toBe("free");
  });
  it("keeps long routes small", () => {
    const dense = Array.from({ length: 5000 }, (_, i) => [51.5 + i / M_PER_DEG, -0.12]);
    const thin = thinRoute(dense);
    expect(thin.length).toBeLessThanOrEqual(1500);
    expect(thin[0]).toEqual(dense[0]);
    expect(thin.at(-1)).toEqual(dense.at(-1));
  });
});

describe("privacy", () => {
  const line = (metres) => Array.from({ length: metres / 10 + 1 }, (_, i) => [51.5 + (i * 10) / M_PER_DEG, -0.12]);
  it("hides the first and last 200 m of anything shared", () => {
    const route = line(1000);
    const shared = trimRouteEnds(route);
    const len = pathLengthM(shared.map(([lat, lng]) => ({ lat, lng })));
    expect(len).toBeCloseTo(600, 0);
    expect(haversineM({ lat: route[0][0], lng: route[0][1] }, { lat: shared[0][0], lng: shared[0][1] })).toBeCloseTo(200, 0);
    expect(haversineM({ lat: route.at(-1)[0], lng: route.at(-1)[1] }, { lat: shared.at(-1)[0], lng: shared.at(-1)[1] })).toBeCloseTo(200, 0);
  });
  it("shares no route at all when nothing would be left", () => {
    expect(trimRouteEnds(line(400))).toEqual([]);
    expect(trimRouteEnds([])).toEqual([]);
  });
  it("fits an outline into a box, north up", () => {
    const pts = routeOutline([[51.5, -0.12], [51.51, -0.12], [51.51, -0.1]], { w: 100, h: 100 });
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
    // North is up: the second point is above the first.
    expect(pts[1][1]).toBeLessThan(pts[0][1]);
    expect(pts[2][0]).toBeGreaterThan(pts[1][0]);
  });
});

describe("words", async () => {
  const { splitRows, runStats, gpsMusicSession, GPS_STATUS_TEXT } = await import("../src/gps-run.ts");
  it("lists splits and marks the fastest", () => {
    const rows = splitRows({ splits: [{ km: 1, timeSec: 310, paceSecKm: 310 }, { km: 2, timeSec: 295, paceSecKm: 295 }] });
    expect(rows).toEqual([{ label: "Km 1", time: "5:10", fastest: false }, { label: "Km 2", time: "4:55", fastest: true }]);
    expect(splitRows({ splits: [{ km: 1, timeSec: 600, paceSecKm: 373, unit: "mi" }] })[0]).toEqual({ label: "Mile 1", time: "10:00", fastest: false });
  });
  it("shows distance and pace in the member's unit", () => {
    expect(runStats({ distanceKm: 5, durationSec: 1500, avgPaceSecKm: 0 }, "km")).toEqual({ distance: "5.00", pace: "5:00 /km", unitLabel: "km" });
    expect(runStats({ distanceKm: 5, durationSec: 1500, avgPaceSecKm: 0 }, "mi").distance).toBe("3.10");
    // The stored average wins over the rounded distance, so the summary and the share card agree.
    expect(runStats({ distanceKm: 1.02, durationSec: 260, avgPaceSecKm: 256 }, "km").pace).toBe("4:16 /km");
    expect(runStats({ distanceKm: 1.61, durationSec: 600, avgPaceSecKm: 373 }, "mi").pace).toBe("10:00 /mi");
  });
  it("picks a playlist and names the state", () => {
    expect(gpsMusicSession("walk")).toBe("recovery");
    expect(gpsMusicSession("run")).toBe("zone-2");
    expect(GPS_STATUS_TEXT["auto-paused"]).toBe("Auto-paused");
  });
});

describe("which plan days record with GPS", async () => {
  const { gpsKindForDay } = await import("../src/gps-run.ts");
  const day = (ids) => ({ id: "d", dayLabel: "Mon", title: "Session", estMinutes: 40, load: "moderate", exercises: ids.map((id) => ({ id, name: id, sets: 1, reps: "30", targetRpe: 6, restSec: 0, isLower: true, alternatives: [] })) });
  it("runs and rides do, classes and gym work do not", () => {
    expect(gpsKindForDay(day(["run-minutes"]))).toBe("run");
    expect(gpsKindForDay(day(["sport-run"]))).toBe("run");
    expect(gpsKindForDay(day(["sport-ride"]))).toBe("ride");
    expect(gpsKindForDay(day(["sport-boxing"]))).toBeNull();
    expect(gpsKindForDay(day(["bench-press"]))).toBeNull();
  });
});

describe("a GPS session and the plan's cardio session", () => {
  const easy5k = { id: "ph-run-1", dayLabel: "Wed", title: "Easy run 5 km", estMinutes: 30, load: "low", exercises: [{ id: "run-z2", name: "Easy run", sets: 1, reps: "30 min", targetRpe: 5, restSec: 0, isLower: true, alternatives: [] }] };
  const minutesOnly = { id: "easy-run", dayLabel: "Sat", title: "Easy run", estMinutes: 40, load: "low", exercises: [{ id: "run-minutes", name: "Run", sets: 1, reps: "35", targetRpe: 5, restSec: 0, isLower: true, alternatives: [] }] };
  const now = T0 + 1_200_000;

  it("reads the planned distance and time", () => {
    expect(plannedCardioTarget(easy5k)).toEqual({ distanceKm: 5, minutes: 30 });
    expect(plannedCardioTarget(minutesOnly)).toEqual({ distanceKm: null, minutes: 35 });
    expect(plannedCardioTarget({ ...minutesOnly, exercises: [] })).toEqual({ distanceKm: null, minutes: 40 });
    expect(plannedCardioTarget({ title: "Long ride 3 miles", estMinutes: 0, exercises: [] }).distanceKm).toBeCloseTo(4.83, 2);
  });

  it("counts whichever of distance or time is further on", () => {
    expect(planShare({ distanceKm: 1.02, minutes: 4.3 }, { distanceKm: 5, minutes: 30 })).toBeCloseTo(0.204, 3);
    expect(planShare({ distanceKm: 2, minutes: 27 }, { distanceKm: 5, minutes: 30 })).toBeCloseTo(0.9, 3);
    expect(planShare({ distanceKm: 9, minutes: 50 }, { distanceKm: 5, minutes: 30 })).toBe(1);
    // Nothing to measure against: it counts.
    expect(planShare({ distanceKm: 0.5, minutes: 3 }, { distanceKm: null, minutes: null })).toBe(1);
  });

  it("matches at 80% of the planned distance", () => {
    expect(PLAN_MATCH_SHARE).toBe(0.8);
    expect(matchRunToPlan(easy5k, { distanceKm: 4, minutes: 20 })).toEqual({ day: easy5k, targetShare: null });
    const short = matchRunToPlan(easy5k, { distanceKm: 3.99, minutes: 20 });
    expect(short.day).toBeNull();
    expect(short.targetShare).toBe(0.798);
  });

  it("matches at 80% of the planned time", () => {
    expect(matchRunToPlan(minutesOnly, { distanceKm: 1, minutes: 28 }).day).toBe(minutesOnly);
    const short = matchRunToPlan(minutesOnly, { distanceKm: 1, minutes: 27.9 });
    expect(short.day).toBeNull();
    expect(short.targetShare).toBeCloseTo(0.797, 3);
  });

  it("no plan day: an extra session, in full", () => {
    expect(matchRunToPlan(null, { distanceKm: 1, minutes: 5 })).toEqual({ day: null, targetShare: null });
  });

  it("at 80% it is the plan session: its title, and it closes Performance", () => {
    const r = feed(begin({ dayId: easy5k.id, title: easy5k.title }), northbound({ speed: 3.5, seconds: 1200 }));
    const { day, targetShare } = matchRunToPlan(easy5k, runDone(r, now));
    expect(day).toBe(easy5k);
    const entry = runEntry(r, { now, date: "2026-12-12", programme: { id: "p" }, day, week: 1, targetShare });
    expect(entry.dayId).toBe(easy5k.id);
    expect(entry.targetShare).toBeUndefined();
    expect(runSummaryTitle(entry, "km")).toBe("Easy run 5 km done.");
    const credit = entryCredit(entry);
    expect(credit.closes).toBe(true);
    expect(performanceLine(credit).title).toBe("Performance core closed");
  });

  it("under 80% it is an extra session with partial credit, never core closed", () => {
    const r = feed(begin({ dayId: easy5k.id, title: easy5k.title }), northbound({ speed: 3.9, seconds: 260 }));
    const end = T0 + 260_000;
    const { day, targetShare } = matchRunToPlan(easy5k, runDone(r, end));
    expect(day).toBeNull();
    const entry = runEntry(r, { now: end, date: "2026-12-12", programme: { id: "p" }, day, week: 1, targetShare });
    expect(entry.dayId).toBe("own-session");
    expect(entry.title).toBe("Run");
    expect(runSummaryTitle(entry, "km")).toBe("Run done: 1.01 km");
    const credit = entryCredit(entry);
    expect(credit.closes).toBe(false);
    expect(credit.share).toBe(0.202);
    expect(credit.xp).toBe(10);
    expect(performanceLine(credit)).toEqual({ title: "Performance 20%", detail: "Short of the planned session, so it counts in part." });
    const perf = buildCores({ kcal: 0, kcalTarget: 2000, protein: 0, proteinTarget: 150, waterMl: 0, waterTargetMl: 2500, canCount: 0, trainingDay: true, workoutLoggedToday: false, performanceShare: performanceShare(credit), restDayLogged: false, sessionTime: null, sleepHours: 0, readinessScore: 0 }).find((c) => c.id === "performance");
    expect(perf).toMatchObject({ value: 20, closed: false, shortStatus: "20%" });
  });

  it("just under 80%, still partial: it never closes Performance", () => {
    const credit = workoutCredit(1, 1, 0.79);
    expect(credit).toMatchObject({ closes: false, share: 0.79, xp: 40, shortOfPlan: true });
    const perf = buildCores({ kcal: 0, kcalTarget: 2000, protein: 0, proteinTarget: 150, waterMl: 0, waterTargetMl: 2500, canCount: 0, trainingDay: true, workoutLoggedToday: false, performanceShare: performanceShare(credit), restDayLogged: false, sessionTime: null, sleepHours: 0, readinessScore: 0 }).find((c) => c.id === "performance");
    expect(perf).toMatchObject({ value: 79, closed: false });
  });

  it("walks and rides read the same way", () => {
    const r = feed(begin({ kind: "ride" }), northbound({ speed: 8, seconds: 300 }));
    const entry = runEntry({ ...r, kind: "ride" }, { now: T0 + 300_000, date: "2026-12-12", programme: null, day: null, week: 1 });
    expect(runSummaryTitle(entry, "km")).toBe("Ride done: 2.40 km");
    expect(runSummaryTitle(runEntry({ ...r, kind: "walk" }, { now: T0 + 300_000, date: "2026-12-12", programme: null, day: null, week: 1 }), "mi")).toBe("Walk done: 1.49 mi");
  });
});

describe("a long ride at real cycling speeds", () => {
  // An hour on a bike, one fix a second: 25 to 45 km/h on the flat, three fast descents up to 75 km/h, two stops at
  // lights, and a few metres of GPS wobble on every fix. Deterministic, so the numbers below never drift.
  const kmh = (v) => v / 3.6;
  const profile = [
    ...Array.from({ length: 12 }, (_, i) => ({ seconds: 150, speed: kmh(25 + ((i * 7) % 21)) })), // 25 to 45 km/h
    { seconds: 60, speed: kmh(68) }, // descent
    { seconds: 30, speed: 0 }, // lights
    ...Array.from({ length: 6 }, (_, i) => ({ seconds: 120, speed: kmh(30 + ((i * 5) % 16)) })),
    { seconds: 45, speed: kmh(75) }, // fast descent
    { seconds: 90, speed: kmh(38) },
    { seconds: 40, speed: 0 }, // lights
    ...Array.from({ length: 6 }, (_, i) => ({ seconds: 110, speed: kmh(27 + ((i * 3) % 18)) })),
    { seconds: 50, speed: kmh(62) }, // descent
    { seconds: 120, speed: kmh(33) },
  ];
  function ride() {
    let seed = 7;
    const wobble = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 4; // +-2 m
    const fixes = [];
    let north = 0;
    let t = T0;
    let trueM = 0;
    let stoppedS = 0;
    for (const leg of profile) {
      for (let i = 0; i < leg.seconds; i++) {
        t += 1000;
        north += leg.speed;
        trueM += leg.speed;
        if (leg.speed === 0) stoppedS += 1;
        fixes.push({ lat: START.lat + (north + wobble()) / M_PER_DEG, lng: START.lng + wobble() / (M_PER_DEG * Math.cos((START.lat * Math.PI) / 180)), t, accuracy: 5 });
      }
    }
    return { fixes, end: t, trueM, totalS: (t - T0) / 1000, stoppedS };
  }

  it("keeps the 90 km/h limit for a ride: well above descents, below a car on a motorway", () => {
    expect(MAX_SPEED_MS.ride).toBe(25);
    expect(MAX_SPEED_MS.ride * 3.6).toBe(90);
  });

  it("saves, with the distance, time and splits it really covered", () => {
    const { fixes, end, trueM, totalS, stoppedS } = ride();
    const r = feed(begin({ kind: "ride" }), fixes);
    const jumps = fixes.reduce((acc, f) => ({ r: addFix(acc.r, f), n: acc.n + (fixProblem(acc.r, f) === "jump" ? 1 : 0) }), { r: begin({ kind: "ride" }), n: 0 }).n;
    expect(jumps).toBe(0);
    expect(trueM).toBeGreaterThan(30_000);
    // Close to the true distance. Fresh +-2 m wobble on every fix adds a little sideways distance (about 1.6% here);
    // real GPS error drifts slowly, so it adds less. Nothing is lost to the speed check.
    expect(r.distanceM).toBeGreaterThanOrEqual(trueM * 0.995);
    expect(r.distanceM).toBeLessThan(trueM * 1.025);
    // The stops at lights come off the clock (auto-pause), all but the 8 s it waits at each, give or take the wobble.
    const moving = movingSec(r, end);
    expect(moving).toBeLessThanOrEqual(totalS - stoppedS + 2 * (AUTO_PAUSE_AFTER_MS / 1000) + 10);
    expect(moving).toBeGreaterThanOrEqual(totalS - stoppedS);
    expect(canSaveRun(r, end)).toBe(true);
    const cardio = runCardio(r, end);
    expect(cardio.activity).toBe("ride");
    expect(cardio.splits.length).toBe(Math.floor(r.distanceM / 1000));
    expect(cardio.route.length).toBeLessThanOrEqual(1500);
    const entry = runEntry(r, { now: end, date: "2026-12-12", programme: null, day: null, week: 1 });
    expect(entry.exercises[0].exerciseId).toBe("sport-ride");
    expect(entryCredit(entry).closes).toBe(true);
  });

  it("drops a single fix that jumps far off course, and keeps the ride", () => {
    const { fixes, end, trueM } = ride();
    const spoilt = fixes.map((f, i) => (i === 900 ? { ...f, lat: f.lat + 400 / M_PER_DEG } : f));
    const r = feed(begin({ kind: "ride" }), spoilt);
    expect(r.distanceM).toBeGreaterThanOrEqual(trueM * 0.995);
    expect(r.distanceM).toBeLessThan(trueM * 1.025);
    expect(canSaveRun(r, end)).toBe(true);
  });

  it("a car on a motorway (Freeway Drive, about 110 km/h) is not a ride", () => {
    const r = feed(begin({ kind: "ride" }), northbound({ speed: kmh(110), seconds: 300, every: 1 }));
    expect(r.distanceM).toBe(0);
    expect(canSaveRun(r, T0 + 300_000)).toBe(false);
  });
});

describe("a first fix from somewhere else (a cached or simulated place)", () => {
  // The phone's first answer is 2 km from where the member is: the place it last knew, or the simulator's own.
  const FAR = { lat: START.lat - 2000 / M_PER_DEG, lng: START.lng };
  const staleStart = (kind = "walk") => addFix(startRun({ id: "r1", kind, unit: "mi", now: T0 }), { ...FAR, t: T0 + 500, accuracy: 5 });

  it("starts again from the real place, so the walk records at once instead of sitting auto-paused", () => {
    let r = staleStart();
    r = feed(r, northbound({ speed: 1.4, seconds: 120 }));
    expect(r.status).toBe("recording");
    expect(r.distanceM).toBeGreaterThan(150);
    expect(r.distanceM).toBeLessThan(170);
    r = tick(r, T0 + 121_000);
    expect(r.status).toBe("recording");
    expect(movingSec(r, T0 + 120_000)).toBeGreaterThanOrEqual(118);
  });

  it("leaves an auto-pause that began before the real place arrived, on the first steps", () => {
    let r = tick(staleStart(), T0 + 500 + AUTO_PAUSE_AFTER_MS);
    expect(r.status).toBe("auto-paused");
    r = feed(r, northbound({ speed: 1.4, seconds: 60, at: T0 + 20_000 }));
    expect(r.status).toBe("recording");
    expect(r.distanceM).toBeGreaterThan(70);
  });

  it("never draws or counts the old place", () => {
    const r = feed(staleStart(), northbound({ speed: 1.4, seconds: 120 }));
    const c = runCardio(r, T0 + 120_000);
    expect(c.route.some(([lat]) => Math.abs(lat - FAR.lat) < 1e-4)).toBe(false);
    expect(pathLengthM(c.route.map(([lat, lng]) => ({ lat, lng })))).toBeCloseTo(r.distanceM, -1);
  });

  it("still drops a jump once the route has more than one point", () => {
    let r = feed(begin({ kind: "walk" }), northbound({ speed: 1.4, seconds: 20 }));
    const before = r.distanceM;
    const points = r.segments.at(-1).length;
    r = addFix(r, { lat: START.lat + 3000 / M_PER_DEG, lng: START.lng, t: T0 + 22_000, accuracy: 5 });
    expect(r.distanceM).toBe(before);
    expect(r.segments.at(-1).length).toBe(points);
  });

  it("is never drawn as a lone point joined to the rest of the route after a pause", () => {
    let r = feed(begin({ kind: "walk" }), northbound({ speed: 1.4, seconds: 60 }));
    r = pauseRun(r, T0 + 60_000);
    r = resumeRun(r, T0 + 600_000);
    // One fix far away, then Finish: it adds nothing to the distance, so it is not on the map.
    r = addFix(r, { lat: START.lat + 2000 / M_PER_DEG, lng: START.lng, t: T0 + 601_000, accuracy: 5 });
    const c = runCardio(r, T0 + 602_000);
    expect(c.route.every(([lat]) => lat < START.lat + 200 / M_PER_DEG)).toBe(true);
  });
});
