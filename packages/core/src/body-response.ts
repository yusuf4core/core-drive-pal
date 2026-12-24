// “How does your body usually respond?” and how calories adapt to what the scales say. Pure.
// The answer only sets where calories start. After 14 days of weigh-ins, the member’s own weight decides.
import { t } from "./i18n.ts";
import type { GoalType, ProfileGoalType, Sex } from "./goals.ts";
import { dayNumber } from "./days.ts";

export type BodyResponse = "hard-gain" | "between" | "easy-gain" | "not-sure";

export const BODY_RESPONSES: ReadonlyArray<{ id: BodyResponse; label: string }> = [
  { id: "hard-gain", get label() { return t("train:bodyResponse.iFindItHardTo"); } },
  { id: "between", get label() { return t("train:bodyResponse.somewhereInBetweenMesomorph"); } },
  { id: "easy-gain", get label() { return t("train:bodyResponse.iGainFatEasilyEndomorph"); } },
  { id: "not-sure", get label() { return t("train:bodyResponse.notSure"); } },
];

/** BODY_RESPONSES in plain words (the app's onboardingPlainWords flag): no body-type names. */
export const BODY_RESPONSES_PLAIN: typeof BODY_RESPONSES = [
  { id: "hard-gain", get label() { return t("train:bodyResponse.iFindItHardToPlain"); } },
  { id: "between", get label() { return t("train:bodyResponse.somewhereInBetweenMesomorphPlain"); } },
  { id: "easy-gain", get label() { return t("train:bodyResponse.iGainFatEasilyEndomorphPlain"); } },
  { id: "not-sure", get label() { return t("train:bodyResponse.notSure"); } },
];

export const BODY_RESPONSE_QUESTION = () => t("train:bodyResponse.question");
export const BODY_RESPONSE_INFO = () => t("train:bodyResponse.info");

export const isBodyResponse = (x: unknown): x is BodyResponse => BODY_RESPONSES.some((r) => r.id === x);

/** How far the answer moves starting calories: 5% up, 5% down or not at all. Under 18s are never moved down. */
export function bodyResponseShare(response: BodyResponse | null | undefined, goal: GoalType, age: number): number {
  if (response === "hard-gain" && goal === "build") return 0.05;
  if (response === "easy-gain" && goal === "lean" && age >= 18) return -0.05;
  return 0;
}

/** The lowest daily calories any adjustment may take a member to. */
export const SAFE_MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };

// ---------------------------------------------------------------- Adapting to weigh-ins

export type WeighIn = { date: string; kg: number };
export type CalorieChange = { date: string; kcal: number; message: string };

export const ADAPT_AFTER_DAYS = 14;
export const ADAPT_MIN_WEIGH_INS = 6;
export const ADAPT_EVERY_DAYS = 7;
export const ADAPT_MAX_SHARE = 0.05;
/** All changes together stay within this. The database holds the same limit. */
export const ADAPT_MAX_TOTAL = 600;
/** Below this a change is noise. */
const SMALLEST_CHANGE = 30;
/** How far off the expected rate a week, as a share of bodyweight, before anything changes. */
const TOLERANCE = 0.0015;
/** Under this a week, a weight is steady. */
const STEADY = 0.001;
const KCAL_PER_KG = 7700;

/** The weight change a week each goal aims for, as a share of bodyweight. Under 18s are never aimed down. */
export function expectedWeeklyShare(goal: ProfileGoalType, age: number): number {
  if (goal === "build") return 0.0025;
  // Lose fat aims down. Recover better is at maintenance (PLAN_ENGINE.md), so it holds weight like More energy.
  if (goal === "lose") return age < 18 ? 0 : -0.005;
  return 0;
}

/** The straight line through the weigh-ins: kilograms a week, and the weight at the end of it. Null with too few. */
export function weightTrend(weighIns: readonly WeighIn[], today: string): { kgPerWeek: number; kg: number } | null {
  const end = dayNumber(today);
  // Weigh-ins from 14 days ago to today, one a day.
  const byDay = new Map<number, number>();
  for (const w of weighIns) {
    const d = dayNumber(w.date);
    if (Number.isFinite(d) && d <= end && d >= end - ADAPT_AFTER_DAYS && w.kg > 0) byDay.set(d, w.kg);
  }
  if (byDay.size < ADAPT_MIN_WEIGH_INS) return null;
  const xs = [...byDay.keys()];
  const n = xs.length;
  // All in a few days says nothing about two weeks.
  if (Math.max(...xs) - Math.min(...xs) < 10) return null;
  const mx = xs.reduce((a, x) => a + x, 0) / n;
  const my = xs.reduce((a, x) => a + byDay.get(x)!, 0) / n;
  const slope = xs.reduce((a, x) => a + (x - mx) * (byDay.get(x)! - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return { kgPerWeek: slope * 7, kg: my + slope * (end - mx) };
}

export type AdaptInput = {
  weighIns: readonly WeighIn[];
  /** Changes made so far. */
  changes: ReadonlyArray<Pick<CalorieChange, "date" | "kcal">>;
  goal: ProfileGoalType;
  sex: Sex;
  age: number;
  /** The member’s calorie target now, with every change so far. */
  kcal: number;
  today: string;
};

/** Whether calories should change today, by how much and why. At most 5% a week, and never below the safe minimum. */
export function adaptCalories(i: AdaptInput): CalorieChange | null {
  const now = dayNumber(i.today);
  if (!i.weighIns.some((w) => dayNumber(w.date) <= now - ADAPT_AFTER_DAYS)) return null;
  const last = i.changes.reduce((m, c) => Math.max(m, dayNumber(c.date)), -Infinity);
  if (now - last < ADAPT_EVERY_DAYS) return null;
  const trend = weightTrend(i.weighIns, i.today);
  if (!trend) return null;
  const share = trend.kgPerWeek / trend.kg;
  const gap = expectedWeeklyShare(i.goal, i.age) - share;
  if (Math.abs(gap) <= TOLERANCE) return null;
  if (gap < 0 && i.age < 18) return null;

  const cap = i.kcal * ADAPT_MAX_SHARE;
  const total = i.changes.reduce((n, c) => n + c.kcal, 0);
  let kcal = Math.max(-cap, Math.min(cap, (gap * trend.kg * KCAL_PER_KG) / 7));
  kcal = Math.max(-ADAPT_MAX_TOTAL - total, Math.min(ADAPT_MAX_TOTAL - total, kcal));
  if (kcal < 0) kcal = Math.min(0, Math.max(kcal, SAFE_MIN_KCAL[i.sex] - i.kcal));
  // Rounded towards no change, so a limit is never passed.
  kcal = Math.trunc(kcal / 10) * 10;
  if (Math.abs(kcal) < SMALLEST_CHANGE) return null;

  const moved = Math.abs(share) < STEADY ? t("train:bodyResponse.hasHeldSteady") : share > 0 ? (gap > 0 ? t("train:bodyResponse.hasGoneUpSlowly") : t("train:bodyResponse.hasGoneUp")) : gap < 0 ? t("train:bodyResponse.hasGoneDownSlowly") : t("train:bodyResponse.hasGoneDown");
  const message = (kcal > 0 ? t("train:bodyResponse.yourWeightFor2WeeksRaised", { moved, kcal: Math.abs(kcal) }) : t("train:bodyResponse.yourWeightFor2WeeksLowered", { moved, kcal: Math.abs(kcal) }));
  return { date: i.today, kcal, message };
}
