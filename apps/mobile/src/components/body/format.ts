import type { MetricId } from "@4core/core/body-metrics";
import { formatNumber } from "@4core/core/i18n";
import { formatWeight } from "@4core/core/units";
import { t } from "@/lib/i18n";
import { useUnits } from "@/lib/prefs";

/** How a metric reads: weight in the member’s unit, the rest in % or cm. */
export function useMetricFormat() {
  const unit = useUnits().weight;
  return (metric: MetricId, v: number, dp = 1) =>
    metric === "weight" ? formatWeight(v, unit, dp) : t(metric === "waist" ? "screens:body.cm" : "screens:body.percent", { value: formatNumber(v, { maximumFractionDigits: dp }) });
}
