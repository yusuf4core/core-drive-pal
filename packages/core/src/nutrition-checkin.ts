// The weekly nutrition check-in: the weight trend against the calories logged estimates the member’s real daily
// energy use, and suggests a new calorie target. Nothing changes until the member taps Apply. Pure.
//
// Rules (docs/PLAN_ENGINE.md, Adaptive nutrition):
// - Only with enough data: the last 2 full weeks, at least 5 logged days and 2 weigh-ins in each.
// - Calories move by no more than 150 kcal a week, never below the safe minimum, and never below maintenance under 18.
// - Weight loss is aimed at no more than 1% of body weight a week; losing faster than that never lowers calories.
import { formatNumber, t } from "./i18n.ts";
import { dayNumber } from "./days.ts";
import { SAFE_MIN_KCAL } from "./body-response.ts";
import type { ProfileGoalType, Sex } from "./goals.ts";
import { inWeightUnit, weightWithUnit, type WeightUnit } from "./units.ts";

export const CHECKIN_WEEKS = 2;
export const CHECKIN_MIN_LOGGED_DAYS = 5;
export const CHECKIN_MIN_WEIGH_INS = 2;
/** The most one check-in moves calories. */
export const CHECKIN_MAX_STEP = 150;
/** All changes together stay within this. The database holds the same limit (profiles.kcal_adjust). */
export const CHECKIN_MAX_TOTAL = 1500;
/** Weight loss aimed at no more than this share of body weight a week. */
export const CHECKIN_MAX_LOSS_SHARE = 0.01;
/** A trend this close (kg a week) to the pace the goal needs counts as on pace: home scales cannot tell finer. */
export const PACE_TOLERANCE_KG = 0.1;
/** Below this a change is noise. */
const SMALLEST_CHANGE = 30;
const KCAL_PER_KG = 7700;
/** A logged day under this is probably not the whole day. */
const PARTIAL_DAY_KCAL = 600;
/** An estimate outside this says the logs are incomplete, not that the member burns that much. */
const PLAUSIBLE = [1000, 6000] as const;

/** The weight change a week each goal aims for, as a share of body weight. Under 18s never aim down. */
export function goalShare(goal: ProfileGoalType, age: number): number {
  if (goal === "build") return 0.0025;
  if (goal === "lose") return age < 18 ? 0 : -0.005;
  return 0;
}

/** Monday of a date’s week (YYYY-MM-DD). Check-ins are once a Monday-based week. */
export function checkInWeek(date: string): string {
  const d = dayNumber(date);
  const monday = d - ((d + 3) % 7);
  return new Date(monday * 86_400_000).toISOString().slice(0, 10);
}

export type CheckInInput = {
  weighIns: ReadonlyArray<{ date: string; kg: number }>;
  /** Calories logged each day, any days. */
  intake: ReadonlyArray<{ date: string; kcal: number }>;
  /** Today’s calorie target, every change so far included. */
  currentKcal: number;
  /** What all changes add up to so far. */
  adjustedSoFar: number;
  goal: ProfileGoalType;
  sex: Sex;
  age: number;
  today: string;
  /** From a target weight and date, kg a week (body-metrics.ts checkTarget). Overrides the goal’s pace. */
  targetPerWeekKg?: number | null;
  /** Hide numbers on: the reason says what happens without figures. */
  hideNumbers?: boolean;
  /** The member's weight unit, for the words only. Every sum here stays in kg. */
  weightUnit?: WeightUnit;
};

export type CheckIn =
  | { status: "not-enough"; reason: string; loggedDays: [number, number]; weighIns: [number, number] }
  | { status: "on-track" | "change"; weekOf: string; estimateKcal: number; currentKcal: number; suggestedKcal: number; change: number; kgPerWeek: number; reason: string };

/** The straight line through weigh-ins: kg a day. */
function slope(points: ReadonlyArray<{ day: number; kg: number }>): number {
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.day, 0) / n;
  const my = points.reduce((a, p) => a + p.kg, 0) / n;
  const den = points.reduce((a, p) => a + (p.day - mx) ** 2, 0);
  return den === 0 ? 0 : points.reduce((a, p) => a + (p.day - mx) * (p.kg - my), 0) / den;
}

/**
 * The counts for the progress line while a check-in is not ready (screens:body.checkInNeeds), in the windows
 * weeklyCheckIn really uses: `b`, logged days in the 7 days before today (today is not over); `d`, weigh-ins in those
 * 7 days and today; `a` and `c`, the same in the 7 days before that. Each is never more than is needed, so the line
 * reads “5 of 5”, never “6 of 5”. Display only: what counts as enough is weeklyCheckIn’s.
 */
export function checkInNeedsCounts(c: { loggedDays: readonly [number, number]; weighIns: readonly [number, number] }) {
  const days = (n: number) => Math.min(n, CHECKIN_MIN_LOGGED_DAYS);
  const weighs = (n: number) => Math.min(n, CHECKIN_MIN_WEIGH_INS);
  return { a: days(c.loggedDays[0]), b: days(c.loggedDays[1]), c: weighs(c.weighIns[0]), d: weighs(c.weighIns[1]), days: CHECKIN_MIN_LOGGED_DAYS, weighIns: CHECKIN_MIN_WEIGH_INS };
}

/**
 * What Body metrics says while the check-in is not ready. Still short of days or weigh-ins: what is needed and how far
 * each window has got. Every count met but not ready for another reason (the logs look incomplete): that reason, as
 * weeklyCheckIn gives it, never a line saying more is needed. Display only.
 */
export function checkInNotReadyLine(c: { reason: string; loggedDays: readonly [number, number]; weighIns: readonly [number, number] }): string {
  const met = c.loggedDays.every((n) => n >= CHECKIN_MIN_LOGGED_DAYS) && c.weighIns.every((n) => n >= CHECKIN_MIN_WEIGH_INS);
  return met ? c.reason : t("screens:body.checkInNeeds", checkInNeedsCounts(c));
}

/**
 * A weekly weight change as the reason reads it ("0.4 kg", "0.9 lb"): body weight to 0.1 in the member's unit. Display
 * only. Which words show (down, up or steady) is still decided on the kg figure, so both units say the same thing.
 */
export function weeklyWeight(kgWeek: number, unit: WeightUnit = "kg"): string {
  return weightWithUnit(formatNumber(Math.abs(inWeightUnit(kgWeek, unit)), { maximumFractionDigits: 1 }), unit);
}

/** Where the weight trend sits against the pace the goal needs (within PACE_TOLERANCE_KG is on pace). */
export type CheckInPace = "below" | "on" | "above";

/** “was down about 1.2 lb a week”, “was up about 0.4 kg a week” or “held steady”: the two weeks' trend, in words. */
export function checkInTrendWords(kgWeek: number, unit: WeightUnit = "kg"): string {
  return t(kgWeek <= -0.05 ? "plan:checkIn.trendDown" : kgWeek >= 0.05 ? "plan:checkIn.trendUp" : "plan:checkIn.trendSteady", { weight: weeklyWeight(kgWeek, unit) });
}

/** “to gain 0.5 lb a week”, “to lose 0.4 kg a week” or “to keep your weight steady”: what the goal asks for. */
export function checkInGoalWords(needKgWeek: number, unit: WeightUnit = "kg"): string {
  return t(needKgWeek <= -0.05 ? "plan:checkIn.goalDown" : needKgWeek >= 0.05 ? "plan:checkIn.goalUp" : "plan:checkIn.goalSteady", { weight: weeklyWeight(needKgWeek, unit) });
}

/**
 * The check-in's first sentence: the trend, then what the goal asks for, joined as one thought. Off pace it says
 * “but”: “Over the last 2 weeks, your weight was down about 1.2 lb a week, but your goal is to gain 0.5 lb a week.”
 * On pace (a change forced only by the safe floor or the limits): “…, about what your goal needs.” Words only: the
 * numbers, the pace and what the check-in suggests are weeklyCheckIn's, unchanged.
 */
export function checkInTrendLine(kgWeek: number, needKgWeek: number, pace: CheckInPace, unit: WeightUnit = "kg"): string {
  const trend = checkInTrendWords(kgWeek, unit);
  return pace === "on" ? t("plan:checkIn.trendOnPace", { trend }) : t("plan:checkIn.trendOffPace", { trend, goal: checkInGoalWords(needKgWeek, unit) });
}

/** This week’s check-in: not enough data yet, on track, or a suggested change with the reason. */
export function weeklyCheckIn(i: CheckInInput): CheckIn {
  const end = dayNumber(i.today);
  // The two full weeks before today: [end-14, end-8] and [end-7, end-1].
  const weekOfDay = (d: number) => (d >= end - 14 && d <= end - 8 ? 0 : d >= end - 7 && d <= end - 1 ? 1 : -1);

  const days = new Map<number, number>();
  for (const x of i.intake) {
    const d = dayNumber(x.date);
    if (Number.isFinite(d) && weekOfDay(d) >= 0) days.set(d, (days.get(d) ?? 0) + Math.max(0, x.kcal));
  }
  const logged = [...days.entries()].filter(([, kcal]) => kcal >= PARTIAL_DAY_KCAL);
  const loggedDays: [number, number] = [0, 0];
  for (const [d] of logged) loggedDays[weekOfDay(d) as 0 | 1]++;

  const weights = new Map<number, number>();
  for (const w of i.weighIns) {
    const d = dayNumber(w.date);
    if (Number.isFinite(d) && w.kg > 0 && d >= end - 14 && d <= end) weights.set(d, w.kg);
  }
  const weighIns: [number, number] = [0, 0];
  for (const d of weights.keys()) weighIns[d >= end - 7 ? 1 : 0]++;

  if (loggedDays.some((n) => n < CHECKIN_MIN_LOGGED_DAYS) || weighIns.some((n) => n < CHECKIN_MIN_WEIGH_INS)) {
    return { status: "not-enough", reason: t("plan:checkIn.notEnough", { days: CHECKIN_MIN_LOGGED_DAYS }), loggedDays, weighIns };
  }

  const perDay = slope([...weights.entries()].map(([day, kg]) => ({ day, kg })));
  const kgPerWeek = Math.round(perDay * 7 * 100) / 100;
  const kg = [...weights.entries()].sort(([a], [b]) => b - a)[0]![1];
  const intake = logged.reduce((a, [, kcal]) => a + kcal, 0) / logged.length;
  // Energy in, less what was stored (or plus what was used from the body).
  const estimate = Math.round((intake - perDay * KCAL_PER_KG) / 10) * 10;
  if (estimate < PLAUSIBLE[0] || estimate > PLAUSIBLE[1]) {
    return { status: "not-enough", reason: t("plan:checkIn.logsLookIncomplete"), loggedDays, weighIns };
  }

  const youth = i.age < 18;
  let share = i.targetPerWeekKg != null ? i.targetPerWeekKg / kg : goalShare(i.goal, i.age);
  share = Math.max(-CHECKIN_MAX_LOSS_SHARE, Math.min(0.005, share));
  if (youth) share = Math.max(0, share);
  const aim = estimate + (share * kg * KCAL_PER_KG) / 7;
  // Which way calories may move comes from the trend against the pace the goal needs, never from the maths alone:
  // weight going down faster (or up slower) than needed is never met with fewer calories, and the other way round.
  const needKg = share * kg;
  const pace = kgPerWeek < needKg - PACE_TOLERANCE_KG ? "below" : kgPerWeek > needKg + PACE_TOLERANCE_KG ? "above" : "on";

  const raw = Math.max(-CHECKIN_MAX_STEP, Math.min(CHECKIN_MAX_STEP, aim - i.currentKcal));
  let change = pace === "below" ? Math.max(raw, 0) : pace === "above" ? Math.min(raw, 0) : 0;
  const losingFast = kgPerWeek < 0 && -kgPerWeek / kg > CHECKIN_MAX_LOSS_SHARE;
  if (losingFast) change = Math.max(change, 0);
  // Never below the safe minimum, nor below maintenance under 18. A target already under them is raised.
  const floor = Math.max(SAFE_MIN_KCAL[i.sex], youth ? estimate : 0);
  if (i.currentKcal + change < floor) change = Math.min(CHECKIN_MAX_STEP, floor - i.currentKcal);
  change = Math.max(-CHECKIN_MAX_TOTAL - i.adjustedSoFar, Math.min(CHECKIN_MAX_TOTAL - i.adjustedSoFar, change));
  // Rounded towards no change, so a limit is never passed.
  change = Math.trunc(change / 10) * 10;
  if (Math.abs(change) < SMALLEST_CHANGE) change = 0;

  const weekOf = checkInWeek(i.today);
  const base = { weekOf, estimateKcal: estimate, currentKcal: i.currentKcal, suggestedKcal: i.currentKcal + change, change, kgPerWeek };
  const words = { trend: checkInTrendWords(kgPerWeek, i.weightUnit), trendLine: checkInTrendLine(kgPerWeek, needKg, pace, i.weightUnit), estimate: formatNumber(estimate) };
  if (change === 0) {
    // Off pace, but the calories already allow for the right pace: the gap is in what is eaten, not the target.
    const keep = pace === "on" ? "onTrack" : pace === "below" ? "keepEatUp" : "keepEatLess";
    return { status: "on-track", ...base, reason: i.hideNumbers ? t(`plan:checkIn.${keep}NoNumbers`) : t(`plan:checkIn.${keep}`, words) };
  }
  const why = losingFast ? t("plan:checkIn.losingFast") : change > 0 ? t("plan:checkIn.whyUp") : t("plan:checkIn.whyDown");
  const reason = i.hideNumbers
    ? t(change > 0 ? "plan:checkIn.raiseNoNumbers" : "plan:checkIn.lowerNoNumbers", { why })
    : t(change > 0 ? "plan:checkIn.raise" : "plan:checkIn.lower", { ...words, kcal: formatNumber(Math.abs(change)), why });
  return { status: "change", ...base, reason };
}

/**
 * This week’s check-in twice: `shown` in the member’s weight unit, for the screen, and `saved` in kilos, for the answer
 * (plan_checkins.reason, which the coach reads beside body lines in kilos). Only the reason’s words differ.
 */
export function checkInToShowAndSave(i: CheckInInput): { shown: CheckIn; saved: CheckIn } {
  const { weightUnit, ...kilos } = i;
  const saved = weeklyCheckIn(kilos);
  return { saved, shown: !weightUnit || weightUnit === "kg" ? saved : weeklyCheckIn(i) };
}

/** Whether to show this week’s check-in: not yet answered this week. */
export function checkInDue(answeredWeeks: readonly string[], today: string): boolean {
  return !answeredWeeks.includes(checkInWeek(today));
}

/** The short note kept with an applied change (calorie_adjustments.message, at most 200 characters). */
export function appliedMessage(change: number): string {
  return t(change > 0 ? "plan:checkIn.appliedUp" : "plan:checkIn.appliedDown", { kcal: formatNumber(Math.abs(change)) });
}
