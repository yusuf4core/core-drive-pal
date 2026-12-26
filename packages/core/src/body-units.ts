// Body metrics words in the member's units. Display only: checkEntry and checkTarget (body-metrics.ts) still check the
// stored kg and cm against the same limits, and nothing they decide changes. A separate file, so nothing an edge
// function bundles changes. Pure.
import { formatNumber, t } from "./i18n.ts";
import { METRIC_RANGES, type BodyEntry, type EntryCheck, type MetricId, type TargetCheck, type TrendPoint } from "./body-metrics.ts";
import { dayNumber } from "./days.ts";
import { CM_PER_IN, formatWeight, formatWeightRange, inWeightUnit, type HeightUnit, type WeightUnit } from "./units.ts";

/**
 * “Enter a weight from 30 kg to 300 kg.” or “Enter a weight from 67 lb to 661 lb.”: the body weight range, in one
 * sentence wherever a weight is typed (Add reading, Target, Log weight). In pounds it is rounded inwards so both
 * figures are accepted.
 */
export function weightRangeLine(unit: WeightUnit): string {
  const [lo, hi] = formatWeightRange(METRIC_RANGES.weight[0], METRIC_RANGES.weight[1], unit);
  return t("common:units.weightRange", { lo, hi });
}

/** A body weight outside the range checkEntry and checkTarget allow. */
const weightOutOfRange = (kg: number | null | undefined) =>
  kg !== null && kg !== undefined && !Number.isNaN(kg) && !(Number.isFinite(kg) && kg >= METRIC_RANGES.weight[0] && kg <= METRIC_RANGES.weight[1]);

// ---------------------------------------------------------------- The trend a week

/** Under this a week (kg, % or cm) the trend reads as steady, as on main. */
const STEADY_A_WEEK = 0.05;

/**
 * The days trendChange worked its figure out over: from the first to the last reading in its window (the last `days`,
 * 28 as trendChange's own default). The same readings trendChange picks, so the line can name the real span. trendChange
 * itself is untouched. 7 to 28 whenever trendChange gives a figure.
 */
export function trendSpanDays(points: readonly TrendPoint[], today: string, days = 28): number {
  const end = dayNumber(today);
  const inWindow = points.filter((p) => dayNumber(p.date) <= end && dayNumber(p.date) >= end - days);
  if (inWindow.length < 2) return 0;
  return dayNumber(inWindow[inWindow.length - 1]!.date) - dayNumber(inWindow[0]!.date);
}

/**
 * A span in plain words: whole weeks when it is a whole number of weeks (7 days is a week, 28 is 4 weeks), otherwise
 * days (“13 days”). Never under trendChange's 7 days.
 */
export function trendSpan(spanDays: number): { in: "weeks" | "days"; count: number } {
  const days = Math.max(7, Math.round(Number.isFinite(spanDays) ? spanDays : 7));
  return days % 7 === 0 ? { in: "weeks", count: days / 7 } : { in: "days", count: days };
}

const TREND_KEYS = {
  down: { weeks: "screens:body.trendDownWeeks", days: "screens:body.trendDownDays", short: "screens:body.trendDownShort" },
  up: { weeks: "screens:body.trendUpWeeks", days: "screens:body.trendUpDays", short: "screens:body.trendUpShort" },
  steady: { weeks: "screens:body.trendSteadyWeeks", days: "screens:body.trendSteadyDays", short: "screens:body.trendSteadyShort" },
} as const;

/** A no-break space: keeps a figure and its unit, and a count and its “days” or “weeks”, on one line. */
export const NO_BREAK = "\u00a0";

/**
 * The Body trend line, on Today's Body card, the Body metrics card, the chart's label and every metric's tab:
 * “Trend: down 0.8 lb a week over the last 2 weeks”, “Trend: up 0.3% a week over the last 13 days” or “Trend: steady
 * over the last week”. `perWeek` is trendChange's (the smoothed trend line), in kg, % or cm, and `spanDays` the days it
 * was really worked out over (trendSpanDays), so “4 weeks” only when the readings cover 4 weeks. “Trend” says it is the
 * line on the chart, not the weigh-ins the check-in compares. Down or up in words, never a bare minus, to 0.1 in the
 * member's unit, as the weekly check-in writes its own figure. A change too small to show at 0.1 reads as steady.
 * The full line holds a figure and its unit, and the span's count and its word, together with no-break spaces (in the
 * language file and here), so a unit word never sits alone on a line.
 *
 * `short`: Today's Body card, a glance screen that keeps main's one line: “Trend: down 0.8 lb a week”, “Trend: up
 * 0.5 lb a week” or “Trend: steady”, with the same figure and words and no span. Display only.
 */
export function bodyTrendLine(metric: MetricId, perWeek: number, units: { weight: WeightUnit; waist: WaistUnit }, spanDays: number, options: { short?: boolean } = {}): string {
  const span = trendSpan(spanDays);
  const form = options.short ? "short" : span.in;
  const size = Math.abs(perWeek);
  const shown = metric === "weight" ? Math.abs(inWeightUnit(perWeek, units.weight)) : metric === "waist" && units.waist === "in" ? size / CM_PER_IN : size;
  if (!Number.isFinite(perWeek) || size < STEADY_A_WEEK || Math.round(shown * 10) === 0) return t(TREND_KEYS.steady[form], { count: span.count });
  const change = metric === "weight" ? formatWeight(size, units.weight, 1) : metric === "waist" ? formatWaist(size, units.waist, 1) : t("screens:body.percent", { value: formatNumber(size, { maximumFractionDigits: 1 }) });
  return t(TREND_KEYS[perWeek < 0 ? "down" : "up"][form], { change: options.short ? change : change.replace(/ /g, NO_BREAK), count: span.count });
}

/** A weekly weight trend as it reads: which way, and the figure to 0.1 in the member's unit (none when steady). */
function weightTrendAsRead(kgWeek: number, unit: WeightUnit, steady: (kg: number, tenths: number) => boolean): string {
  const tenths = Math.round(Math.abs(inWeightUnit(kgWeek, unit)) * 10);
  if (!Number.isFinite(kgWeek) || steady(kgWeek, tenths)) return "steady";
  return `${kgWeek < 0 ? "down" : "up"} ${tenths}`;
}

/**
 * Whether Today's check-in card says why its trend and the Body card's can differ (the line Body metrics already shows
 * under its check-in, screens:body.checkInBasis). They differ by design: the check-in fits a straight line through the
 * weigh-ins of its last 2 full weeks (weeklyCheckIn), the Body card follows the smoothed trend line over up to 4 weeks
 * (trendLine, trendChange). Only when the Body card shows a trend and the two figures, as written, are not the same:
 * “was down about 0.4 kg a week” beside “Trend: down 0.5 kg a week”. Neither calculation changes. Display only.
 */
export function checkInBasisOnToday(p: { checkInKgWeek: number; bodyPerWeekKg: number | null | undefined; unit: WeightUnit }): boolean {
  if (p.bodyPerWeekKg === null || p.bodyPerWeekKg === undefined || !Number.isFinite(p.bodyPerWeekKg) || !Number.isFinite(p.checkInKgWeek)) return false;
  // Each as its own line decides steady: the check-in within 0.05 kg either way (checkInTrendWords), the Body card under
  // STEADY_A_WEEK or a figure that rounds to 0 (bodyTrendLine).
  const checkIn = weightTrendAsRead(p.checkInKgWeek, p.unit, (kg) => kg > -0.05 && kg < 0.05);
  const body = weightTrendAsRead(p.bodyPerWeekKg, p.unit, (kg, tenths) => Math.abs(kg) < STEADY_A_WEEK || tenths === 0);
  return checkIn !== body;
}

// ---------------------------------------------------------------- Waist

/** Waist is written in inches for a member whose height is in feet and inches, in cm otherwise. Stored in cm. */
export type WaistUnit = "cm" | "in";

/** The app has no length setting apart from height's, so waist follows it. */
export const waistUnitFor = (height: HeightUnit): WaistUnit => (height === "ft-in" ? "in" : "cm");

const tenth = (n: number) => Math.round(n * 10) / 10;

/** A stored waist (cm) in the member's unit, to 0.1: 81.3 cm is 32 in. */
export const waistValue = (cm: number, unit: WaistUnit) => (unit === "in" ? tenth(cm / CM_PER_IN) : cm);

/** A typed waist back to cm, to 0.1, as checkEntry stores it: 32 in is 81.3 cm. */
export const waistToCm = (value: number, unit: WaistUnit) => (unit === "in" ? tenth(value * CM_PER_IN) : value);

/** “81.3 cm” or “32 in”. A change (a trend a week) goes through the same rule. */
export function formatWaist(cm: number, unit: WaistUnit, dp = 1): string {
  const v = unit === "in" ? cm / CM_PER_IN : cm;
  const value = formatNumber(v, { maximumFractionDigits: dp });
  return unit === "in" ? t("common:units.inches", { num: value }) : t("screens:body.cm", { value });
}

/** “Enter a waist from 16 in to 78 in.”: checkEntry's waist range in inches, rounded inwards so both are accepted. */
export function waistRangeLine(): string {
  const [loCm, hiCm] = METRIC_RANGES.waist;
  const lo = Math.ceil(loCm / CM_PER_IN - 1e-9);
  const hi = Math.floor(hiCm / CM_PER_IN + 1e-9);
  return t("common:units.waistRange", { lo: t("common:units.inches", { num: formatNumber(lo) }), hi: t("common:units.inches", { num: formatNumber(hi) }) });
}

const waistOutOfRange = (cm: number | null | undefined) =>
  cm !== null && cm !== undefined && !Number.isNaN(cm) && !(Number.isFinite(cm) && cm >= METRIC_RANGES.waist[0] && cm <= METRIC_RANGES.waist[1]);

/**
 * checkEntry's mistakes as the member reads them. A weight out of range names the range with its unit, in kilos or
 * pounds (weightRangeLine). With waist in inches, a waist out of range names the range in inches; in cm it reads as
 * checkEntry says it. Everything else is checkEntry's own words.
 */
export function entryErrorsIn(entry: BodyEntry, check: EntryCheck, unit: WeightUnit, waistUnit: WaistUnit = "cm"): Partial<Record<MetricId, string>> {
  if (check.ok) return {};
  const errors = { ...check.errors };
  if (errors.weight && weightOutOfRange(entry.weightKg)) errors.weight = weightRangeLine(unit);
  if (waistUnit === "in" && errors.waist && waistOutOfRange(entry.waistCm)) errors.waist = waistRangeLine();
  return errors;
}

/** checkTarget's answer as the member reads it: an out-of-range target names the range with its unit. */
export function targetCheckIn(check: TargetCheck, unit: WeightUnit): TargetCheck {
  if (check.ok || check.reason !== "out-of-range") return check;
  return { ...check, message: weightRangeLine(unit) };
}
