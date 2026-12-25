// Body metrics words for a member on pounds. Display only: checkEntry and checkTarget (body-metrics.ts) still check the
// stored kg against the same limits, and their kilo words stay exactly as they are. A separate file, so nothing an edge
// function bundles changes. Pure.
import { t } from "./i18n.ts";
import { METRIC_RANGES, type BodyEntry, type EntryCheck, type MetricId, type TargetCheck } from "./body-metrics.ts";
import { formatWeightRange, type WeightUnit } from "./units.ts";

/** “Between 67 lb and 661 lb.”: the weight range, rounded inwards so both figures are accepted. */
export function weightRangeLine(unit: WeightUnit): string {
  const [lo, hi] = formatWeightRange(METRIC_RANGES.weight[0], METRIC_RANGES.weight[1], unit);
  return t("plan:bodyMetrics.between", { lo, hi });
}

/** A body weight outside the range checkEntry and checkTarget allow. */
const weightOutOfRange = (kg: number | null | undefined) =>
  kg !== null && kg !== undefined && !Number.isNaN(kg) && !(Number.isFinite(kg) && kg >= METRIC_RANGES.weight[0] && kg <= METRIC_RANGES.weight[1]);

/**
 * checkEntry's mistakes as the member reads them. In pounds, a weight out of range names the range in pounds (in kilos
 * checkEntry says “Between 30 and 300.”, the numbers the field takes). Everything else is checkEntry's own words.
 */
export function entryErrorsIn(entry: BodyEntry, check: EntryCheck, unit: WeightUnit): Partial<Record<MetricId, string>> {
  if (check.ok) return {};
  if (unit === "kg" || !check.errors.weight || !weightOutOfRange(entry.weightKg)) return check.errors;
  return { ...check.errors, weight: weightRangeLine(unit) };
}

/** checkTarget's answer as the member reads it: in pounds, an out-of-range target names the range in pounds. */
export function targetCheckIn(check: TargetCheck, unit: WeightUnit): TargetCheck {
  if (check.ok || unit === "kg" || check.reason !== "out-of-range") return check;
  return { ...check, message: weightRangeLine(unit) };
}
