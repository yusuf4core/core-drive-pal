// GPS runs, walks and rides: everything worked out from the phone's location fixes. Pure.
//
// The app feeds each fix into addFix and calls tick about once a second. The state is plain data, saved on the phone
// after every change, so a session survives the app being closed (recoverRun). Time is moving time: it stops for a
// manual pause and for an auto-pause (standing still), as distance does.
import { t as tx, translatedLabels } from "./i18n.ts";
import { isCardioDay } from "./cardio-entry.ts";
import { exerciseById } from "./exercises.ts";
import { cardioLogExercise } from "./own-sessions.ts";
import type { Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { pauseSessionTimer, resumeSessionTimer, startSessionTimer, timerElapsedSeconds, type CardioSplit, type CardioSummary, type SessionTimer } from "./tracking.ts";

export type GpsKind = "run" | "walk" | "ride" | "hike" | "swim-open";
export type DistanceUnit = "km" | "mi";

export const GPS_KINDS: ReadonlyArray<{ id: GpsKind; label: string; verb: string; exerciseId: string }> = [
  { id: "run", get label() { return tx("train:gpsRun.run"); }, get verb() { return tx("train:gpsRun.running"); }, exerciseId: "run-minutes" },
  { id: "walk", get label() { return tx("train:gpsRun.walk"); }, get verb() { return tx("train:gpsRun.walking"); }, exerciseId: "sport-walk" },
  { id: "ride", get label() { return tx("train:gpsRun.ride"); }, get verb() { return tx("train:gpsRun.riding"); }, exerciseId: "sport-ride" },
  { id: "hike", get label() { return tx("train:gpsRun.hike"); }, get verb() { return tx("train:gpsRun.hiking"); }, exerciseId: "sport-walk" },
  // Open water only: the phone goes in a dry bag on a tow float. Pool swims have no GPS (together.ts counts lengths).
  { id: "swim-open", get label() { return tx("train:gpsRun.openWaterSwim"); }, get verb() { return tx("train:gpsRun.swimming"); }, exerciseId: "sport-swim" },
];
export const gpsKind = (id: GpsKind) => GPS_KINDS.find((k) => k.id === id)!;

export const METRES_PER: Record<DistanceUnit, number> = { km: 1000, mi: 1609.344 };
/** The member's units setting ("metric" or "imperial") as the unit runs are shown in. */
export const distanceUnitFor = (units: string | null | undefined): DistanceUnit => (units === "imperial" ? "mi" : "km");

/** One location fix. t in ms since the epoch, accuracy and altitude in metres. */
export type Fix = { lat: number; lng: number; t: number; accuracy?: number | null; altitude?: number | null };

/** Fixes worse than this are too rough to measure with. Balanced accuracy outdoors is usually 5 to 20 m. */
export const MAX_ACCURACY_M = 35;
/** Moves smaller than this are GPS noise, not progress. */
export const MIN_STEP_M = 3;
/** Faster than this is a GPS jump, not the member. */
export const MAX_SPEED_MS: Record<GpsKind, number> = { run: 12, walk: 4, ride: 25, hike: 4, "swim-open": 3 };
/** Below this speed the session is standing still. */
export const STILL_SPEED_MS: Record<GpsKind, number> = { run: 0.9, walk: 0.4, ride: 1.6, hike: 0.3, "swim-open": 0.2 };
/** Still for this long (or no fixes for this long) and the clock stops until they move again. */
export const AUTO_PAUSE_AFTER_MS = 8_000;
/** How far back current pace looks. */
export const PACE_WINDOW_MS = 30_000;
/** Climbs smaller than this are altitude noise. */
const ELEVATION_STEP_M = 4;

export type GpsStatus = "recording" | "paused" | "auto-paused";

export type GpsSplit = { n: number; timeSec: number; paceSec: number };

export type GpsRun = {
  id: string;
  kind: GpsKind;
  unit: DistanceUnit;
  /** The plan day it counts for, when started from one. */
  dayId: string | null;
  title: string;
  startedAt: number;
  status: GpsStatus;
  timer: SessionTimer;
  /** Accepted fixes, in order. A pause starts a new segment, so the route never draws a line across a gap. */
  segments: Fix[][];
  distanceM: number;
  /** Where the last split ended: its distance and moving seconds. */
  splits: GpsSplit[];
  splitFromSec: number;
  elevation: { gainM: number; minM: number; maxM: number; ref: number } | null;
  /** When the session first went slow, while still counting. */
  slowSince: number | null;
  lastFixAt: number | null;
  /** The latest usable fix, kept even when it adds nothing to the route, to tell when a stop ends. */
  lastSeen: Fix | null;
  /** Set by tick and each fix, so a closed app knows when it last ran. */
  updatedAt: number;
};

export function startRun(input: { id: string; kind: GpsKind; unit: DistanceUnit; now: number; dayId?: string | null; title?: string | null }): GpsRun {
  return {
    id: input.id,
    kind: input.kind,
    unit: input.unit,
    dayId: input.dayId ?? null,
    title: input.title?.trim() || gpsKind(input.kind).label,
    startedAt: input.now,
    status: "recording",
    timer: startSessionTimer(input.now),
    segments: [[]],
    distanceM: 0,
    splits: [],
    splitFromSec: 0,
    elevation: null,
    slowSince: null,
    lastFixAt: null,
    lastSeen: null,
    updatedAt: input.now,
  };
}

// ---------------------------------------------------------------- Distance

const R = 6_371_008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversineM(a: Pick<Fix, "lat" | "lng">, b: Pick<Fix, "lat" | "lng">): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Total length of a path in metres. */
export function pathLengthM(path: ReadonlyArray<Pick<Fix, "lat" | "lng">>): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += haversineM(path[i - 1]!, path[i]!);
  return total;
}

// ---------------------------------------------------------------- Recording

const lastFix = (r: GpsRun): Fix | null => {
  for (let s = r.segments.length - 1; s >= 0; s--) {
    const seg = r.segments[s]!;
    if (seg.length) return seg[seg.length - 1]!;
  }
  return null;
};
const currentSegment = (r: GpsRun) => r.segments[r.segments.length - 1]!;
const newSegment = (segments: Fix[][]): Fix[][] => (segments[segments.length - 1]!.length ? [...segments, []] : segments);

/** Moving seconds at a moment. */
export const movingSec = (r: Pick<GpsRun, "timer">, now: number) => timerElapsedSeconds(r.timer, now);
const movingMsAt = (r: Pick<GpsRun, "timer">, t: number) => r.timer.accumulatedMs + (r.timer.running && r.timer.startedAtMs !== null ? Math.max(0, t - r.timer.startedAtMs) : 0);

/** Splits each time the distance passes a whole km (or mile), timed where it crossed. */
function addSplits(r: GpsRun, fromM: number, toM: number, fromMs: number, toMs: number): Pick<GpsRun, "splits" | "splitFromSec"> {
  const unitM = METRES_PER[r.unit];
  let { splits, splitFromSec } = r;
  for (let n = splits.length + 1; n * unitM <= toM; n++) {
    const at = toM === fromM ? toMs : fromMs + ((n * unitM - fromM) / (toM - fromM)) * (toMs - fromMs);
    const sec = at / 1000;
    const timeSec = Math.max(1, Math.round(sec - splitFromSec));
    splits = [...splits, { n, timeSec, paceSec: timeSec }];
    splitFromSec = sec;
  }
  return { splits, splitFromSec };
}

function addElevation(e: GpsRun["elevation"], altitude: number | null | undefined): GpsRun["elevation"] {
  if (altitude === null || altitude === undefined || !Number.isFinite(altitude)) return e;
  if (!e) return { gainM: 0, minM: altitude, maxM: altitude, ref: altitude };
  const climb = altitude - e.ref;
  // Count a climb once it is clear of the noise; a drop resets the reference without counting.
  const ref = climb >= ELEVATION_STEP_M || climb <= -ELEVATION_STEP_M ? altitude : e.ref;
  return { gainM: e.gainM + (climb >= ELEVATION_STEP_M ? climb : 0), minM: Math.min(e.minM, altitude), maxM: Math.max(e.maxM, altitude), ref };
}

/** Why a fix was left out, or null when it was used. */
export function fixProblem(r: GpsRun, fix: Fix): "inaccurate" | "old" | "jump" | null {
  if (fix.accuracy !== null && fix.accuracy !== undefined && fix.accuracy > MAX_ACCURACY_M) return "inaccurate";
  const prev = lastFix(r);
  if (fix.t < r.startedAt || (prev && fix.t <= prev.t)) return "old";
  if (prev && currentSegment(r).length) {
    const speed = haversineM(prev, fix) / Math.max(0.001, (fix.t - prev.t) / 1000);
    if (speed > MAX_SPEED_MS[r.kind]) return "jump";
  }
  return null;
}

/** Adds a location fix. Rough fixes and jumps are left out; nothing is added while paused. */
export function addFix(r: GpsRun, fix: Fix): GpsRun {
  if (r.status === "paused") return r;
  const problem = fixProblem(r, fix);
  // A segment's only fix that the next one could not have come from at this activity's top speed was out of date: a
  // cached or simulated place from before the real one. Every later fix would be a jump from it, so the session sat
  // auto-paused (the clock at 00:00) until enough time had passed. The segment starts again from the new fix, with
  // nothing counted, and the old point is never drawn.
  if (problem === "jump" && currentSegment(r).length === 1) return restartSegment(r, fix);
  if (problem) return r;
  const seg = currentSegment(r);
  const prev = seg.length ? seg[seg.length - 1]! : null;
  const seen = r.lastSeen;
  const base = { ...r, lastFixAt: fix.t, lastSeen: fix, updatedAt: Math.max(r.updatedAt, fix.t), elevation: addElevation(r.elevation, fix.altitude) };
  if (!prev) return { ...base, segments: [...r.segments.slice(0, -1), [fix]] };

  const step = haversineM(prev, fix);
  const dt = (fix.t - prev.t) / 1000;
  const still = step / Math.max(0.001, dt) < STILL_SPEED_MS[r.kind];

  if (r.status === "auto-paused") {
    // Moving again is judged from the latest fix, not the route's last point: a stop can last minutes.
    const from = seen && seen.t > prev.t ? seen : prev;
    const speed = haversineM(from, fix) / Math.max(0.001, (fix.t - from.t) / 1000);
    if (speed < STILL_SPEED_MS[r.kind] || step < MIN_STEP_M) return base;
    // Moving again: the clock restarts from the last still fix, and the move from the stop counts.
    const timer = resumeSessionTimer(r.timer, from.t);
    return withStep({ ...base, status: "recording", timer, slowSince: null }, prev, fix, step);
  }

  if (step < MIN_STEP_M) {
    const slowSince = r.slowSince ?? prev.t;
    return fix.t - slowSince >= AUTO_PAUSE_AFTER_MS ? autoPause(base, slowSince) : { ...base, slowSince };
  }
  if (still) {
    const slowSince = r.slowSince ?? prev.t;
    if (fix.t - slowSince >= AUTO_PAUSE_AFTER_MS) return autoPause(base, slowSince);
    return withStep({ ...base, slowSince }, prev, fix, step);
  }
  return withStep({ ...base, slowSince: null }, prev, fix, step);
}

function withStep(r: GpsRun, prev: Fix, fix: Fix, step: number): GpsRun {
  const toM = r.distanceM + step;
  const fromMs = movingMsAt(r, prev.t);
  const toMs = movingMsAt(r, fix.t);
  const seg = currentSegment(r);
  return { ...r, distanceM: toM, segments: [...r.segments.slice(0, -1), [...seg, fix]], ...addSplits(r, r.distanceM, toM, fromMs, toMs) };
}

function restartSegment(r: GpsRun, fix: Fix): GpsRun {
  // The session's very first point also set where climbing is measured from.
  const elevation = r.segments.length === 1 ? addElevation(null, fix.altitude) : r.elevation;
  return { ...r, segments: [...r.segments.slice(0, -1), [fix]], lastFixAt: fix.t, lastSeen: fix, slowSince: null, elevation, updatedAt: Math.max(r.updatedAt, fix.t) };
}

function autoPause(r: GpsRun, at: number): GpsRun {
  return { ...r, status: "auto-paused", timer: pauseSessionTimer(r.timer, Math.max(at, r.timer.startedAtMs ?? at)), slowSince: null };
}

/** Called about once a second. With no fixes for a while (the phone stops sending them when still), the clock stops. */
export function tick(r: GpsRun, now: number): GpsRun {
  if (r.status !== "recording" || r.lastFixAt === null) return { ...r, updatedAt: Math.max(r.updatedAt, now) };
  if (now - r.lastFixAt >= AUTO_PAUSE_AFTER_MS) return { ...autoPause(r, r.slowSince ?? r.lastFixAt), updatedAt: now };
  return { ...r, updatedAt: Math.max(r.updatedAt, now) };
}

export function pauseRun(r: GpsRun, now: number): GpsRun {
  if (r.status === "paused") return r;
  const timer = r.status === "recording" ? pauseSessionTimer(r.timer, now) : r.timer;
  return { ...r, status: "paused", timer, segments: newSegment(r.segments), slowSince: null, updatedAt: now };
}

export function resumeRun(r: GpsRun, now: number): GpsRun {
  if (r.status === "recording") return r;
  return { ...r, status: "recording", timer: resumeSessionTimer(r.timer, now), segments: newSegment(r.segments), slowSince: null, lastFixAt: null, lastSeen: null, updatedAt: now };
}

/**
 * A session found on the phone after the app was closed. The time it was closed does not count: the clock is paused
 * at the last moment it ran, ready to resume or save.
 */
export function recoverRun(r: GpsRun): GpsRun {
  if (r.status === "paused") return r;
  const at = Math.max(r.lastFixAt ?? r.startedAt, r.updatedAt);
  return { ...r, status: "paused", timer: r.status === "recording" ? pauseSessionTimer(r.timer, at) : r.timer, segments: newSegment(r.segments), slowSince: null };
}

// ---------------------------------------------------------------- Reading it

/** Seconds per km (or mile). 0 when there is not enough to say. */
export function paceSecPer(distanceM: number, seconds: number, unit: DistanceUnit): number {
  if (distanceM < 10 || seconds <= 0) return 0;
  return Math.round(seconds / (distanceM / METRES_PER[unit]));
}

/** Average pace over the session's moving time. */
export const averagePace = (r: GpsRun, now: number) => paceSecPer(r.distanceM, movingSec(r, now), r.unit);

/** Pace over the last half minute of moving. 0 while stopped or before there is enough. */
export function currentPace(r: GpsRun): number {
  if (r.status !== "recording") return 0;
  const seg = currentSegment(r);
  const last = seg[seg.length - 1];
  if (!last) return 0;
  let dist = 0;
  let first = last;
  for (let i = seg.length - 1; i > 0; i--) {
    const a = seg[i - 1]!;
    if (last.t - a.t > PACE_WINDOW_MS) break;
    dist += haversineM(a, seg[i]!);
    first = a;
  }
  const sec = (last.t - first.t) / 1000;
  return sec >= 5 ? paceSecPer(dist, sec, r.unit) : 0;
}

/** Distance in the member's unit, as "5.23". */
export function formatGpsDistance(distanceM: number, unit: DistanceUnit): string {
  return (Math.floor((distanceM / METRES_PER[unit]) * 100) / 100).toFixed(2);
}

/** "5:12" (no unit), or "--:--" when there is no pace yet. */
export function formatGpsPace(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0 || sec >= 6000) return "--:--";
  return `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;
}

/** The unit's label after a pace: "/km" or "/mi". */
export const paceUnit = (unit: DistanceUnit) => `/${unit}`;

/** Every fix, as [lat, lng] pairs, one list per segment. */
export const routeSegments = (r: Pick<GpsRun, "segments">): Array<Array<[number, number]>> => r.segments.filter((s) => s.length > 1).map((s) => s.map((f) => [f.lat, f.lng]));

// ---------------------------------------------------------------- Finishing

/** Too short to keep: under 100 m or a minute. */
export const MIN_SAVE = { distanceM: 100, seconds: 60 } as const;
export function canSaveRun(r: GpsRun, now: number): boolean {
  return r.distanceM >= MIN_SAVE.distanceM && movingSec(r, now) >= MIN_SAVE.seconds;
}

/** Drops points closer than `minGapM` to the last kept one, so a long route stays small. The ends are kept. */
export function thinRoute(route: ReadonlyArray<[number, number]>, minGapM = 8, max = 1500): Array<[number, number]> {
  if (route.length <= 2) return [...route];
  let gap = minGapM;
  for (;;) {
    const out: Array<[number, number]> = [route[0]!];
    for (let i = 1; i < route.length - 1; i++) {
      const p = route[i]!;
      const q = out[out.length - 1]!;
      if (haversineM({ lat: q[0], lng: q[1] }, { lat: p[0], lng: p[1] }) >= gap) out.push(p);
    }
    out.push(route[route.length - 1]!);
    if (out.length <= max) return out;
    gap *= 2;
  }
}

/** The session as a cardio summary, kept with the workout. Distances are stored in km whatever the unit. */
export function runCardio(r: GpsRun, now: number): CardioSummary {
  const sec = Math.max(1, movingSec(r, now));
  const km = r.distanceM / 1000;
  // Pauses split the route: the gaps are joined with no point between, which the map draws as one line. A segment of
  // one point added no distance, so it is left off: the line would run to a place the distance never counted.
  const route = thinRoute(r.segments.filter((s) => s.length > 1).flatMap((s) => s.map((f): [number, number] => [Math.round(f.lat * 1e6) / 1e6, Math.round(f.lng * 1e6) / 1e6])));
  const splits: CardioSplit[] = r.splits.map((s) => ({ km: s.n, timeSec: s.timeSec, paceSecKm: r.unit === "km" ? s.paceSec : Math.round(s.paceSec / (METRES_PER.mi / 1000)), unit: r.unit }));
  return {
    trackingType: "cardio",
    distanceKm: Math.round(km * 100) / 100,
    durationSec: sec,
    avgPaceSecKm: km > 0 ? Math.round(sec / km) : 0,
    avgHr: 0,
    maxHr: 0,
    heartRateZones: [],
    steps: 0,
    calories: 0,
    splits,
    route,
    source: "GPS",
    activity: r.kind,
    ...(r.elevation ? { elevationGainM: Math.round(r.elevation.gainM) } : {}),
  };
}

/** The session as a finished workout: one set in minutes, with its cardio. It counts like any workout. */
// ---------------------------------------------------------------- Plan matching

/** A GPS session stands in for the plan's cardio session only from this share of its distance or its time. */
export const PLAN_MATCH_SHARE = 0.8;

export type CardioTarget = { distanceKm: number | null; minutes: number | null };

/** What a plan's cardio day asks for: a distance when its title or an exercise names one, and a time. */
export function plannedCardioTarget(day: Pick<ProgrammeDay, "title" | "estMinutes" | "exercises">): CardioTarget {
  const text = [day.title, ...day.exercises.flatMap((e) => [e.name, e.reps])].join(" ").toLowerCase();
  const km = /(\d+(?:\.\d+)?)\s*km\b/.exec(text);
  const mi = /(\d+(?:\.\d+)?)\s*(?:mi|miles?)\b/.exec(text);
  const distanceKm = km ? Number(km[1]) : mi ? Number(mi[1]) * (METRES_PER.mi / 1000) : null;
  let minutes = 0;
  for (const e of day.exercises) {
    const named = /(\d+(?:\.\d+)?)\s*min/.exec(e.reps.toLowerCase());
    if (named) minutes += Number(named[1]);
    else if (exerciseById(e.id)?.unit === "minutes" && /^\d+(?:\.\d+)?$/.test(e.reps.trim())) minutes += Number(e.reps) * Math.max(1, e.sets);
  }
  if (minutes === 0 && day.estMinutes > 0) minutes = day.estMinutes;
  return { distanceKm: distanceKm && distanceKm > 0 ? distanceKm : null, minutes: minutes > 0 ? minutes : null };
}

/** How much of a planned session was covered, 0 to 1: by distance or by time, whichever is further on. */
export function planShare(done: { distanceKm: number; minutes: number }, target: CardioTarget): number {
  if (target.distanceKm === null && target.minutes === null) return 1;
  const byDistance = target.distanceKm ? done.distanceKm / target.distanceKm : 0;
  const byTime = target.minutes ? done.minutes / target.minutes : 0;
  return Math.min(1, Math.max(0, byDistance, byTime));
}

/**
 * Whether a GPS session counts as the plan day it was started from, or the one it would stand in for. Only at 80% of
 * the planned distance or time. Short of that it is saved as an extra session, with the share it reached: Performance
 * gets that share as partial credit and never closes from it.
 */
export function matchRunToPlan<D extends Pick<ProgrammeDay, "title" | "estMinutes" | "exercises">>(candidate: D | null, done: { distanceKm: number; minutes: number }): { day: D | null; targetShare: number | null } {
  if (!candidate) return { day: null, targetShare: null };
  const share = planShare(done, plannedCardioTarget(candidate));
  if (share >= PLAN_MATCH_SHARE) return { day: candidate, targetShare: null };
  return { day: null, targetShare: Math.floor(share * 1000) / 1000 };
}

/** What a GPS session covered, for matchRunToPlan. Moving time, as everything on the screen. */
export const runDone = (r: GpsRun, now: number) => ({ distanceKm: r.distanceM / 1000, minutes: movingSec(r, now) / 60 });

/** The finish summary's heading: the plan session it counted as, or "Run done: 1.02 km". */
export function runSummaryTitle(entry: Pick<WorkoutEntry, "title" | "dayId" | "cardio">, unit: DistanceUnit): string {
  if (entry.dayId !== OWN_SESSION) return tx("train:gpsRun.done", { title: entry.title });
  const kind = GPS_KINDS.find((k) => k.id === entry.cardio?.activity) ?? GPS_KINDS[0]!;
  return tx("train:gpsRun.done2", { label: kind.label, gpsDistance: formatGpsDistance((entry.cardio?.distanceKm ?? 0) * 1000, unit), unit });
}

const OWN_SESSION = "own-session";

export function runEntry(r: GpsRun, input: { now: number; date: string; programme: Pick<Programme, "id"> | null; day: Pick<ProgrammeDay, "id" | "title"> | null; week: number; targetShare?: number | null }): WorkoutEntry {
  const kind = gpsKind(r.kind);
  const minutes = Math.max(1, Math.round(movingSec(r, input.now) / 60));
  return {
    id: r.id,
    date: input.date,
    week: Math.max(1, input.week),
    programmeId: input.programme?.id ?? "free",
    dayId: input.day?.id ?? OWN_SESSION,
    // Not the plan day's title it may have started from: short of the plan, it is its own session.
    title: input.day?.title ?? gpsKind(r.kind).label,
    durationMin: minutes,
    volumeKg: 0,
    prs: [],
    exercises: [{ exerciseId: kind.exerciseId, name: kind.label, isLower: true, note: tx("train:gpsRun.km", { value: (r.distanceM / 1000).toFixed(2) }), sets: [{ weightKg: 0, reps: minutes, rpe: 6, done: true, setType: "working", completedAt: input.now }] }],
    startedAt: r.startedAt,
    finishedAt: input.now,
    plannedSets: 1,
    cardio: runCardio(r, input.now),
    ...(input.targetShare !== null && input.targetShare !== undefined ? { targetShare: input.targetShare } : {}),
  };
}

// ---------------------------------------------------------------- Sharing

/** How much of each end of a route is hidden on anything shared, so a home or a workplace is never shown. */
export const PRIVACY_TRIM_M = 200;

/** The route without its first and last `trimM` metres. Empty when nothing would be left. */
export function trimRouteEnds(route: ReadonlyArray<[number, number]>, trimM = PRIVACY_TRIM_M): Array<[number, number]> {
  const total = pathLengthM(route.map(([lat, lng]) => ({ lat, lng })));
  if (route.length < 2 || total <= trimM * 2 + 1) return [];
  const pointAt = (target: number): { i: number; p: [number, number] } => {
    let done = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1]!;
      const b = route[i]!;
      const d = haversineM({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] });
      if (done + d >= target) {
        const f = d === 0 ? 0 : (target - done) / d;
        return { i, p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] };
      }
      done += d;
    }
    return { i: route.length - 1, p: route[route.length - 1]! };
  };
  const start = pointAt(trimM);
  const end = pointAt(total - trimM);
  return [start.p, ...route.slice(start.i, end.i), end.p];
}

/** A route fitted into a box, north up, for drawing: [x, y] in the box's units. */
export function routeOutline(route: ReadonlyArray<[number, number]>, box: { w: number; h: number }): Array<[number, number]> {
  if (route.length < 2) return [];
  const midLat = route.reduce((s, p) => s + p[0], 0) / route.length;
  const k = Math.cos(rad(midLat));
  const xs = route.map((p) => p[1] * k);
  const ys = route.map((p) => -p[0]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX;
  const spanY = Math.max(...ys) - minY;
  const scale = Math.min(box.w / (spanX || 1e-9), box.h / (spanY || 1e-9));
  const offX = (box.w - spanX * scale) / 2;
  const offY = (box.h - spanY * scale) / 2;
  return xs.map((x, i) => [Math.round((offX + (x - minX) * scale) * 10) / 10, Math.round((offY + (ys[i]! - minY) * scale) * 10) / 10]);
}

// ---------------------------------------------------------------- Words

export const GPS_STATUS_TEXT: Record<GpsStatus, string> = translatedLabels(["recording", "paused", "auto-paused"], "train:gpsRun.status");

/** The playlist a session suits, when it was not started from a plan day. */
export const gpsMusicSession = (kind: GpsKind): "zone-2" | "recovery" => (kind === "walk" ? "recovery" : "zone-2");

export type SplitRow = { label: string; time: string; fastest: boolean };

/** The splits of a saved session, for the summary: "Km 3, 5:02". The fastest is marked when there are two or more. */
export function splitRows(c: Pick<CardioSummary, "splits">): SplitRow[] {
  const best = c.splits.length > 1 ? Math.min(...c.splits.map((s) => s.timeSec)) : -1;
  return c.splits.map((s) => ({ label: tx(s.unit === "mi" ? "train:gpsRun.splitMile" : "train:gpsRun.splitKm", { n: s.km }), time: formatGpsPace(s.timeSec), fastest: s.timeSec === best }));
}

/** Distance, time and pace of a saved session in the member's unit, for its summary and share card. */
/** The summary's words. Pace is the stored average (from the exact distance), so it matches the share card. */
export function runStats(c: Pick<CardioSummary, "distanceKm" | "durationSec" | "avgPaceSecKm">, unit: DistanceUnit): { distance: string; pace: string; unitLabel: string } {
  const m = c.distanceKm * 1000;
  const pace = c.avgPaceSecKm > 0 ? Math.round(c.avgPaceSecKm * (METRES_PER[unit] / 1000)) : paceSecPer(m, c.durationSec, unit);
  return { distance: formatGpsDistance(m, unit), pace: `${formatGpsPace(pace)} ${paceUnit(unit)}`, unitLabel: unit };
}

/** Whether a plan day can be recorded with GPS, and as what: runs and rides can, classes and gym work cannot. */
export function gpsKindForDay(day: ProgrammeDay): GpsKind | null {
  if (!isCardioDay(day)) return null;
  const id = cardioLogExercise(day);
  return id === "run-minutes" || id === "sport-run" ? "run" : id === "sport-ride" ? "ride" : id === "sport-walk" ? "walk" : null;
}
