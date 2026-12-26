import { t, locale, translatedLabels } from "./i18n.ts";
import type { Exercise } from "./exercises.ts";
import { formatPace as formatPaceIn, METRIC, liftFigure, liftWeightValue, type DistanceUnit, type WeightUnit } from "./units.ts";
import type { ProgrammeDay, WorkoutEntry } from "./programmes.ts";

export type TrackingType = "strength" | "weighted-bodyweight" | "bodyweight" | "band" | "loaded-time" | "time" | "cardio" | "intervals";

/** What a set's number counts when it is not reps or seconds. */
export type SetUnit = "metres" | "minutes" | "rounds" | "calories";

/** "800 m", "45 min", "1 round", "15 cal". */
export function unitAmount(n: number, unit: SetUnit): string {
  const v = n.toLocaleString(locale());
  if (unit === "metres") return `${v} m`;
  if (unit === "minutes") return t("train:tracking.min", { v });
  if (unit === "calories") return t("train:tracking.cal", { v });
  return t("train:tracking.round", { count: n, v });
}

/** The unit after a range in a plan: "800 m", "6-8 rounds". */
const SET_UNITS: readonly SetUnit[] = ["metres", "minutes", "rounds", "calories"];
export const UNIT_WORDS: Record<SetUnit, string> = translatedLabels(SET_UNITS, "train:tracking.unitWords");
export const UNIT_LABELS: Record<SetUnit, string> = translatedLabels(SET_UNITS, "train:tracking.unitLabels");
/** How much one tap of the stepper adds. Loaded distances are short, so they move in smaller steps. */
export function unitStep(unit: SetUnit, loaded = false): number {
  if (unit === "metres") return loaded ? 5 : 50;
  return unit === "minutes" ? 5 : 1;
}

export function trackingTypeForExercise(
  exercise: Pick<Exercise, "id" | "name" | "type" | "equipment" | "movementPattern">,
): TrackingType {
  const text = `${exercise.id} ${exercise.name}`.toLowerCase();
  if (exercise.type === "cardio") {
    if (/interval|hiit|sprint|circuit|metcon|threshold/.test(text)) return "intervals";
    if (/run|walk|cycle|bike|row|swim|sport/.test(text)) return "cardio";
    return "time";
  }
  if (exercise.type === "mobility") return "time";
  if (exercise.movementPattern === "carry") return "loaded-time";
  if (/weighted|loaded/.test(text) && exercise.equipment === "bodyweight") return "weighted-bodyweight";
  if (exercise.equipment === "band") return "band";
  if (exercise.equipment === "bodyweight") {
    if (/plank|hold/.test(text)) return "time";
    return "bodyweight";
  }
  return "strength";
}

export function showsRepsInput(type: TrackingType): boolean {
  return type === "strength" || type === "weighted-bodyweight" || type === "bodyweight" || type === "band";
}

export function showsWeightInput(type: TrackingType): boolean {
  return type === "strength" || type === "weighted-bodyweight" || type === "loaded-time";
}

export function formatTrackedWeight(weightKg: number, type: TrackingType, assistance = false, unit: WeightUnit = METRIC.weight, grouped = false): string {
  // `grouped`: through the app's number formatting (liftFigure), as the logger's set rows write it. Off elsewhere.
  const w = `${grouped ? liftFigure(weightKg, unit) : liftWeightValue(weightKg, unit)} ${unit}`;
  if (assistance) return t("train:tracking.assistance", { w });
  return `${type === "weighted-bodyweight" ? "+" : ""}${w}`;
}

export function isAssistedExercise(exercise: (Pick<Exercise, "id" | "name" | "equipment"> & { assisted?: boolean | undefined }) | undefined): boolean {
  if (exercise?.assisted) return true;
  return Boolean(exercise && (exercise.equipment === "machine" || exercise.equipment === "cable") && /assisted/i.test(`${exercise.id} ${exercise.name}`));
}

export type SessionTimer = {
  running: boolean;
  startedAtMs: number | null;
  accumulatedMs: number;
};

export function startSessionTimer(nowMs: number, previous?: SessionTimer): SessionTimer {
  return {
    running: true,
    startedAtMs: nowMs,
    accumulatedMs: Math.max(0, previous?.accumulatedMs ?? 0),
  };
}

export function pauseSessionTimer(timer: SessionTimer, nowMs: number): SessionTimer {
  if (!timer.running || timer.startedAtMs === null) return timer;
  return {
    running: false,
    startedAtMs: null,
    accumulatedMs: timer.accumulatedMs + Math.max(0, nowMs - timer.startedAtMs),
  };
}

export function resumeSessionTimer(timer: SessionTimer, nowMs: number): SessionTimer {
  if (timer.running) return timer;
  return { ...timer, running: true, startedAtMs: nowMs };
}

export function timerElapsedSeconds(timer: SessionTimer, nowMs: number): number {
  const live = timer.running && timer.startedAtMs !== null ? Math.max(0, nowMs - timer.startedAtMs) : 0;
  return Math.floor((timer.accumulatedMs + live) / 1000);
}

export function paceSecondsPerKm(elapsedSeconds: number, distanceKm: number): number {
  if (!Number.isFinite(elapsedSeconds) || !Number.isFinite(distanceKm) || elapsedSeconds <= 0 || distanceKm <= 0) return 0;
  return Math.round(elapsedSeconds / distanceKm);
}

export function speedKmh(elapsedSeconds: number, distanceKm: number): number {
  if (elapsedSeconds <= 0 || distanceKm <= 0) return 0;
  return Math.round((distanceKm / (elapsedSeconds / 3600)) * 10) / 10;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatPace(secondsPerKm: number, unit: DistanceUnit = "km"): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return "--:--";
  if (unit === "mi") return formatPaceIn(secondsPerKm, "mi");
  const rounded = Math.round(secondsPerKm);
  return t("train:tracking.km", { value: Math.floor(rounded / 60), padStart: String(rounded % 60).padStart(2, "0") });
}

export type CardioPlan = {
  title: string;
  trackingType: "cardio" | "intervals" | "time";
  targetDistanceKm: number;
  workSec: number;
  restSec: number;
  rounds: number;
  outdoor: boolean;
};

export function cardioPlanForDay(day: ProgrammeDay): CardioPlan {
  const exercise = day.exercises[0];
  const text = `${day.title} ${exercise?.name ?? ""}`.toLowerCase();
  const intervals = /interval|threshold|hiit|sprint/.test(text);
  const distanceMatch = text.match(/(\d+(?:\.\d+)?)\s*km/);
  const targetDistanceKm = distanceMatch ? Number(distanceMatch[1]) : intervals ? 4 : /bike|cycle/.test(text) ? 20 : 8;
  return {
    title: day.title,
    trackingType: intervals ? "intervals" : "cardio",
    targetDistanceKm,
    workSec: intervals ? 240 : 0,
    restSec: intervals ? 90 : 0,
    rounds: intervals ? Math.max(1, exercise?.sets ?? 4) : 1,
    outdoor: /run|walk|cycle|sport/.test(text),
  };
}

export function simulatedDistanceKm(elapsedSeconds: number, targetDistanceKm = 8): number {
  const secondsPerKm = targetDistanceKm >= 15 ? 240 : 300;
  return Math.round((Math.max(0, elapsedSeconds) / secondsPerKm) * 100) / 100;
}

export function intervalState(plan: CardioPlan, elapsedSeconds: number): {
  round: number;
  phase: "work" | "rest" | "done";
  remainingSec: number;
} {
  if (plan.trackingType !== "intervals") return { round: 1, phase: "work", remainingSec: 0 };
  const cycle = plan.workSec + plan.restSec;
  const total = plan.rounds * cycle;
  const elapsed = Math.max(0, Math.floor(elapsedSeconds));
  if (elapsed >= total) return { round: plan.rounds, phase: "done", remainingSec: 0 };
  const round = Math.floor(elapsed / cycle) + 1;
  const within = elapsed % cycle;
  if (within < plan.workSec) return { round, phase: "work", remainingSec: plan.workSec - within };
  return { round, phase: "rest", remainingSec: cycle - within };
}

export type LiveCardioMetrics = {
  heartRate: number;
  steps: number;
  calories: number;
};

export function simulateLiveCardio(elapsedSeconds: number, distanceKm: number, connected = true): LiveCardioMetrics {
  const elapsed = Math.max(0, elapsedSeconds);
  const ramp = 1 - Math.exp(-elapsed / 95);
  const wave = Math.sin(elapsed / 13) * 3;
  return {
    heartRate: connected && elapsed > 0 ? Math.round(78 + ramp * 82 + wave) : 0,
    steps: connected ? Math.max(Math.round(elapsed * 2.65), Math.round(distanceKm * 1325)) : 0,
    calories: Math.round(elapsed * 0.155 + distanceKm * 24),
  };
}

export const HYDE_PARK_ROUTE: Array<[number, number]> = [
  [51.5073, -0.1657],
  [51.5082, -0.1712],
  [51.5068, -0.1765],
  [51.5037, -0.1741],
  [51.5024, -0.1682],
  [51.5038, -0.1614],
  [51.5062, -0.1589],
  [51.5073, -0.1657],
];

export function routeSlice(progress: number): Array<[number, number]> {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const count = Math.max(2, Math.ceil(clamped * (HYDE_PARK_ROUTE.length - 1)) + 1);
  return HYDE_PARK_ROUTE.slice(0, count);
}

/** km is the split's number. GPS sessions in miles mark unit "mi": then km counts miles and timeSec is per mile. */
export type CardioSplit = { km: number; timeSec: number; paceSecKm: number; unit?: "km" | "mi" };

export type CardioSummary = {
  trackingType: "cardio" | "intervals" | "time";
  distanceKm: number;
  durationSec: number;
  avgPaceSecKm: number;
  avgHr: number;
  maxHr: number;
  heartRateZones: number[];
  steps: number;
  calories: number;
  splits: CardioSplit[];
  route: Array<[number, number]>;
  source: "Apple Health" | "Manual" | "GPS" | "Strava" | "Google Health" | "Health Connect";
  /** What it was, for GPS sessions: run, walk or ride. */
  activity?: string;
  /** Metres climbed, when the phone measured altitude. */
  elevationGainM?: number;
};

export function buildCardioSplits(distanceKm: number, durationSec: number): CardioSplit[] {
  const completeKm = Math.floor(Math.max(0, distanceKm));
  if (completeKm < 1 || durationSec <= 0) return [];
  const average = durationSec / Math.max(0.01, distanceKm);
  return Array.from({ length: completeKm }, (_, idx) => {
    const factor = [1.04, 1, 0.97, 1.02, 0.96][idx % 5] ?? 1;
    const pace = Math.round(average * factor);
    return { km: idx + 1, timeSec: pace, paceSecKm: pace };
  });
}

export function heartRateZones(durationSec: number): number[] {
  const total = Math.max(1, durationSec);
  return [0.08, 0.24, 0.43, 0.2, 0.05].map((share) => Math.round((total * share) / 60));
}

export function buildCardioSummary(args: {
  plan: CardioPlan;
  durationSec: number;
  distanceKm: number;
  appleConnected: boolean;
}): CardioSummary {
  const live = simulateLiveCardio(args.durationSec, args.distanceKm, args.appleConnected);
  return {
    trackingType: args.plan.trackingType,
    distanceKm: Math.round(args.distanceKm * 100) / 100,
    durationSec: Math.max(1, Math.round(args.durationSec)),
    avgPaceSecKm: paceSecondsPerKm(args.durationSec, args.distanceKm),
    avgHr: live.heartRate > 0 ? Math.max(1, live.heartRate - 8) : 0,
    maxHr: live.heartRate > 0 ? live.heartRate + 11 : 0,
    heartRateZones: heartRateZones(args.durationSec),
    steps: live.steps,
    calories: live.calories,
    splits: buildCardioSplits(args.distanceKm, args.durationSec),
    route: args.plan.outdoor ? routeSlice(args.distanceKm / Math.max(0.1, args.plan.targetDistanceKm)) : [],
    source: args.appleConnected ? "Apple Health" : "Manual",
  };
}

export function cardioPrs(history: WorkoutEntry[], candidate: CardioSummary): string[] {
  const previous = history.flatMap((workout) => workout.cardio ? [workout.cardio] : []);
  const prs: string[] = [];
  if (candidate.distanceKm >= 1 && candidate.splits[0]) {
    const best = Math.min(...previous.flatMap((entry) => entry.splits[0] ? [entry.splits[0].paceSecKm] : []), Number.POSITIVE_INFINITY);
    if (candidate.splits[0].paceSecKm < best) prs.push(t("train:tracking.fastest1Km", { replace: formatPace(candidate.splits[0].paceSecKm).replace(" /km", "") }));
  }
  if (candidate.distanceKm >= 5) {
    const candidate5k = candidate.splits.slice(0, 5).reduce((sum, split) => sum + split.timeSec, 0);
    const previous5k = previous
      .filter((entry) => entry.distanceKm >= 5)
      .map((entry) => entry.splits.slice(0, 5).reduce((sum, split) => sum + split.timeSec, 0))
      .filter((value) => value > 0);
    const best = Math.min(...previous5k, Number.POSITIVE_INFINITY);
    if (candidate5k > 0 && candidate5k < best) prs.push(t("train:tracking.fastest5Km", { duration: formatDuration(candidate5k) }));
  }
  return prs;
}
