// Body metrics: weight, body fat %, skeletal muscle %, waist and a target weight with a date. Pure.
// All optional. BMI is worked out from height and weight, never asked for. No “ideal” value is ever shown to anyone:
// the only fixed numbers here are safety floors, used to refuse a target, never displayed as a goal.
// Under 18s: no body fat %, BMI or waist, and no target below their current weight.
// Explicit .ts imports so Deno can bundle this file (game-sync, coach).
import { t } from "./i18n.ts";
import { dayNumber } from "./days.ts";
import type { ProfileGoalType } from "./goals.ts";

export const YOUTH_AGE = 18;
/** Unknown age (0) counts as under 18 here: these rules fail safe. */
export const isYouth = (age: number) => !(age >= YOUTH_AGE);

export type MetricId = "weight" | "bodyFat" | "muscle" | "waist";
export const METRICS: readonly MetricId[] = ["weight", "bodyFat", "muscle", "waist"];
export type MetricSource = "manual" | "google_health" | "health_connect" | "apple_health";

/** One day’s readings. Any of them may be missing. */
export type BodyEntry = {
  date: string;
  weightKg?: number | null;
  bodyFatPct?: number | null;
  musclePct?: number | null;
  waistCm?: number | null;
  source?: MetricSource;
};

const FIELD: Record<MetricId, "weightKg" | "bodyFatPct" | "musclePct" | "waistCm"> = { weight: "weightKg", bodyFat: "bodyFatPct", muscle: "musclePct", waist: "waistCm" };
export const fieldOf = (m: MetricId) => FIELD[m];

/** What a reading may be. The database holds the same limits. */
export const METRIC_RANGES: Record<MetricId, readonly [number, number]> = { weight: [30, 300], bodyFat: [3, 60], muscle: [10, 70], waist: [40, 200] };

/** The metrics a member may track. Under 18s: weight and skeletal muscle only. */
export function metricsFor(age: number): MetricId[] {
  return isYouth(age) ? ["weight", "muscle"] : [...METRICS];
}

export const metricAllowed = (m: MetricId, age: number) => metricsFor(age).includes(m);

/** The whole-sentence key naming each set of metrics metricsFor can give. */
const ROW_DETAIL: Record<string, string> = {
  "weight,bodyFat,muscle,waist": "screens:body.profileRowDetail",
  "weight,muscle": "screens:body.profileRowDetailWeightAndMuscle",
};

/** The Body metrics row’s subtitle on Profile: only what this member can log (metricsFor). */
export function bodyRowDetail(age: number): string {
  const key = ROW_DETAIL[metricsFor(age).join(",")];
  if (!key) throw new Error(`No Body metrics subtitle for ${metricsFor(age).join(", ")}`);
  return t(key);
}

export type EntryCheck = { ok: true; entry: BodyEntry } | { ok: false; errors: Partial<Record<MetricId, string>> };

/** Checks a reading before it is saved: in range, allowed for the age, and at least one value. Rounded to 0.1. */
export function checkEntry(entry: BodyEntry, age: number): EntryCheck {
  const errors: Partial<Record<MetricId, string>> = {};
  const out: BodyEntry = { date: entry.date, source: entry.source ?? "manual" };
  let any = false;
  for (const m of METRICS) {
    const v = entry[FIELD[m]];
    if (v === null || v === undefined || Number.isNaN(v)) continue;
    if (!metricAllowed(m, age)) {
      errors[m] = t("plan:bodyMetrics.notUnder18");
      continue;
    }
    const [lo, hi] = METRIC_RANGES[m];
    if (!Number.isFinite(v) || v < lo || v > hi) {
      errors[m] = t("plan:bodyMetrics.between", { lo, hi });
      continue;
    }
    out[FIELD[m]] = Math.round(v * 10) / 10;
    any = true;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  if (!any) return { ok: false, errors: { weight: t("plan:bodyMetrics.addOne") } };
  return { ok: true, entry: out };
}

/** Body mass index, to 1 decimal place. Null under 18 or without height and weight. Never labelled as good or bad. */
export function bmi(heightCm: number | null | undefined, weightKg: number | null | undefined, age: number): number | null {
  if (isYouth(age) || !heightCm || !weightKg || heightCm < 100 || weightKg <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** Lean (fat-free) mass from a measured body fat %. */
export function leanMassKg(weightKg: number, bodyFatPct: number): number {
  return weightKg * (1 - Math.max(0, Math.min(100, bodyFatPct)) / 100);
}

/** The body fat % to use for targets: adults only, and only a reading in range. */
export function usableBodyFat(pct: number | null | undefined, age: number): number | null {
  if (isYouth(age) || pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  const [lo, hi] = METRIC_RANGES.bodyFat;
  return pct >= lo && pct <= hi ? pct : null;
}

/** Readings of one metric, one a day (a reading entered by hand wins over an app’s), oldest first. */
export function series(entries: readonly BodyEntry[], metric: MetricId): Array<{ date: string; value: number }> {
  const byDay = new Map<string, { value: number; manual: boolean }>();
  for (const e of entries) {
    const v = e[FIELD[metric]];
    if (v === null || v === undefined || !Number.isFinite(v) || !Number.isFinite(dayNumber(e.date))) continue;
    const manual = (e.source ?? "manual") === "manual";
    const held = byDay.get(e.date);
    if (!held || manual || !held.manual) byDay.set(e.date, { value: v, manual });
  }
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, { value }]) => ({ date, value }));
}

export type TrendPoint = { date: string; value: number; trend: number };

/** How fast the trend follows a new reading, per day. Home scales move day to day, so it is slow. */
export const TREND_SMOOTHING = 0.15;

/**
 * The smoothed trend through readings: each reading pulls the line a little, more after a longer gap. Shown as the
 * line on the charts, with the readings as dots, so a single high or low reading is not taken for progress.
 */
export function trendLine(points: ReadonlyArray<{ date: string; value: number }>): TrendPoint[] {
  const out: TrendPoint[] = [];
  let prev: { day: number; trend: number } | null = null;
  for (const p of [...points].sort((a, b) => a.date.localeCompare(b.date))) {
    const day = dayNumber(p.date);
    if (!prev) prev = { day, trend: p.value };
    else {
      const gap = Math.max(1, day - prev.day);
      const pull = 1 - (1 - TREND_SMOOTHING) ** gap;
      prev = { day, trend: prev.trend + pull * (p.value - prev.trend) };
    }
    out.push({ date: p.date, value: p.value, trend: Math.round(prev.trend * 100) / 100 });
  }
  return out;
}

/** The trend’s change over the last `days`: null with fewer than 3 readings or under a week between them. */
export function trendChange(points: readonly TrendPoint[], today: string, days = 28): { change: number; perWeek: number } | null {
  const end = dayNumber(today);
  const inWindow = points.filter((p) => dayNumber(p.date) <= end && dayNumber(p.date) >= end - days);
  if (inWindow.length < 3) return null;
  const first = inWindow[0]!;
  const last = inWindow[inWindow.length - 1]!;
  const span = dayNumber(last.date) - dayNumber(first.date);
  if (span < 7) return null;
  const change = last.trend - first.trend;
  return { change: Math.round(change * 10) / 10, perWeek: Math.round((change / span) * 7 * 100) / 100 };
}

/** A trend needs two readings: one dot on its own axis says nothing. */
export const TREND_CHART_MIN = 2;

/**
 * What a metric's chart space shows: nothing with no readings (the figure already says "No readings yet"), a short line
 * asking for one more with a single reading, and the chart from two readings on.
 */
export function trendChartView(readings: number): { kind: "none" } | { kind: "wait"; line: string } | { kind: "chart" } {
  if (readings >= TREND_CHART_MIN) return { kind: "chart" };
  if (readings === 1) return { kind: "wait", line: t("metrics:bodyChart.needsTwo") };
  return { kind: "none" };
}

/** Shown with the charts of readings that come from scales: weight, body fat and skeletal muscle. */
export const SCALES_VARY = () => t("plan:bodyMetrics.scalesVary");

/** Shown with the waist chart: a waist comes from a tape measure, not scales. */
export const TAPE_VARIES = () => t("plan:bodyMetrics.tapeVaries");

/** The note under a metric's chart: the tape note for waist, the scales note for every reading scales give. */
export function metricNote(metric: MetricId): string {
  return metric === "waist" ? TAPE_VARIES() : SCALES_VARY();
}

/** Why skeletal muscle and waist sit next to weight. */
export const MUSCLE_NOTE = () => t("plan:bodyMetrics.muscleNote");

// ---------------------------------------------------------------- Target weight and date

/** Below this BMI a target is refused. A safety floor, never shown as a goal or an “ideal”. */
export const MIN_TARGET_BMI = 18.5;
/** Without a height, targets under this are refused. */
export const MIN_TARGET_KG = 40;
/** Weight loss is capped at about 1% of body weight a week. */
export const MAX_LOSS_SHARE = 0.01;
/** Gaining faster than this mostly adds fat. */
export const MAX_GAIN_SHARE = 0.005;

export type TargetInput = {
  goal: ProfileGoalType;
  targetKg: number | null;
  targetDate: string | null;
  currentKg: number | null;
  heightCm: number | null;
  age: number;
  today: string;
};

export type TargetRefusal = "youth-loss" | "too-low" | "out-of-range" | "too-fast" | "date-past" | "wrong-way";

export type TargetCheck =
  | { ok: true; perWeekKg: number | null }
  | { ok: false; reason: TargetRefusal; message: string; /** Show the support line: the coach’s EATING_HELP list (coach.ts). */ support: boolean; /** For too fast: the soonest safe date. */ soonest?: string };

const addDays = (date: string, n: number) => new Date((dayNumber(date) + n) * 86_400_000).toISOString().slice(0, 10);

/** The kinds of target a member is offered. Under 18s are never offered weight loss: only gaining or keeping steady. */
export type TargetKind = "none" | "gain" | "maintain" | "lose";
export const targetKinds = (age: number): TargetKind[] => (isYouth(age) ? ["none", "gain", "maintain"] : ["none", "gain", "maintain", "lose"]);

/** Which kind a saved target is, against the current weight (within half a kilo is keeping steady). */
export function targetKindOf(targetKg: number | null, currentKg: number | null): TargetKind {
  if (targetKg === null) return "none";
  if (currentKg === null || Math.abs(targetKg - currentKg) <= 0.5) return "maintain";
  return targetKg > currentKg ? "gain" : "lose";
}

/**
 * The refusal of an under 18's target below their weight: the line and the support box (the coach’s EATING_HELP).
 * checkTarget gives it, and so does the target sheet when the database refuses a save (its newest weigh-in can be
 * newer than the one on the phone).
 */
export const youthTargetRefusal = (): Extract<TargetCheck, { ok: false }> => ({ ok: false, reason: "youth-loss", message: t("plan:bodyMetrics.youthNoLoss"), support: true });

/** Whether a goal may have a target below the current weight. Under 18s never aim down. */
export const goalAllowedFor = (goal: ProfileGoalType, age: number) => !(goal === "lose" && isYouth(age));

/**
 * Checks a target weight and date. Very low targets are refused kindly, with the same support line as the coach.
 * A date that needs more than about 1% of body weight lost a week is refused with the soonest safe date.
 */
export function checkTarget(i: TargetInput): TargetCheck {
  if (i.targetKg === null) return { ok: true, perWeekKg: null };
  const [lo, hi] = METRIC_RANGES.weight;
  if (!Number.isFinite(i.targetKg) || i.targetKg < lo || i.targetKg > hi) return { ok: false, reason: "out-of-range", message: t("plan:bodyMetrics.between", { lo, hi }), support: false };
  const down = i.currentKg !== null && i.targetKg < i.currentKg;
  if (isYouth(i.age) && (down || i.goal === "lose")) return youthTargetRefusal();
  const tooLow = i.heightCm && i.heightCm >= 100 ? i.targetKg / (i.heightCm / 100) ** 2 < MIN_TARGET_BMI : i.targetKg < MIN_TARGET_KG;
  if (tooLow) return { ok: false, reason: "too-low", message: t("plan:bodyMetrics.tooLow"), support: true };
  if (i.currentKg !== null && ((i.goal === "lose" && !down && i.targetKg !== i.currentKg) || (i.goal === "build" && down))) {
    return { ok: false, reason: "wrong-way", message: t("plan:bodyMetrics.wrongWay"), support: false };
  }
  if (!i.targetDate || i.currentKg === null) return { ok: true, perWeekKg: null };
  const days = dayNumber(i.targetDate) - dayNumber(i.today);
  if (!Number.isFinite(days) || days < 7) return { ok: false, reason: "date-past", message: t("plan:bodyMetrics.datePast"), support: false };
  const weeks = days / 7;
  const perWeek = (i.targetKg - i.currentKg) / weeks;
  const cap = i.currentKg * (perWeek < 0 ? MAX_LOSS_SHARE : MAX_GAIN_SHARE);
  if (Math.abs(perWeek) > cap) {
    const soonest = addDays(i.today, Math.ceil((Math.abs(i.targetKg - i.currentKg) / cap) * 7));
    return { ok: false, reason: "too-fast", message: t(perWeek < 0 ? "plan:bodyMetrics.tooFastLoss" : "plan:bodyMetrics.tooFastGain"), support: false, soonest };
  }
  return { ok: true, perWeekKg: Math.round(perWeek * 100) / 100 };
}

// ---------------------------------------------------------------- Readings from other apps

/**
 * Where a day's reading comes from, best first. Google Health often also writes the same scale reading into Health
 * Connect on the phone, so both can send it: the day keeps one, from the best source, and never flips between them.
 */
export const BODY_SOURCE_RANK: readonly MetricSource[] = ["manual", "google_health", "health_connect", "apple_health"];

const bodyRank = (s: string) => {
  const i = (BODY_SOURCE_RANK as readonly string[]).indexOf(s);
  return i === -1 ? BODY_SOURCE_RANK.length : i;
};

/**
 * Whether a reading may be written over what is held for that day. Never over one entered by hand, and never over one
 * from a better source; the same source may update its own.
 */
export function shouldWriteBodyReading(incoming: MetricSource, held: MetricSource | string | null | undefined): boolean {
  if (incoming === "manual" || !held) return true;
  if (held === "manual") return false;
  return bodyRank(incoming) <= bodyRank(held);
}

/** A reading from Google Health or Health Connect, made safe: out-of-range values dropped, under-18 rules applied. */
export function importedReading(r: { date: string; weightKg?: number | null; bodyFatPct?: number | null }, source: Exclude<MetricSource, "manual">, age: number): BodyEntry | null {
  const inRange = (m: MetricId, v: number | null | undefined) => (v !== null && v !== undefined && Number.isFinite(v) && v >= METRIC_RANGES[m][0] && v <= METRIC_RANGES[m][1] ? Math.round(v * 10) / 10 : null);
  const weightKg = inRange("weight", r.weightKg);
  const bodyFatPct = metricAllowed("bodyFat", age) ? inRange("bodyFat", r.bodyFatPct) : null;
  if (weightKg === null && bodyFatPct === null) return null;
  return { date: r.date, source, ...(weightKg !== null ? { weightKg } : {}), ...(bodyFatPct !== null ? { bodyFatPct } : {}) };
}
