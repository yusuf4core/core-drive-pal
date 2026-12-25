import type { MetricId } from "@4core/core/body-metrics";
import { formatWaist, waistUnitFor } from "@4core/core/body-units";
import { formatNumber } from "@4core/core/i18n";
import { formatWeight } from "@4core/core/units";
import { t } from "@/lib/i18n";
import { useUnits } from "@/lib/prefs";

/** How a metric reads: weight in the member’s unit, waist in inches or cm (as their height), the rest in %. */
export function useMetricFormat() {
  const units = useUnits();
  const waistUnit = waistUnitFor(units.height);
  return (metric: MetricId, v: number, dp = 1) =>
    metric === "weight" ? formatWeight(v, units.weight, dp) : metric === "waist" ? formatWaist(v, waistUnit, dp) : t("screens:body.percent", { value: formatNumber(v, { maximumFractionDigits: dp }) });
}
