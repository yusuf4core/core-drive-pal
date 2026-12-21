import { areaName } from "@4core/core/metrics";
import { router } from "expo-router";
import { useMetrics } from "@/data/metrics";
import { listParts, t } from "@/lib/i18n";
import { ListGroup, ListRow } from "@/ui";

/** The way into Metrics from Today. With no readings yet it says how to start. */
export function MetricsRow() {
  const { view } = useMetrics();
  return (
    <ListGroup>
      <ListRow label={t("metrics:row.label")} detail={view.state === "cards" ? listParts(view.cards.map((c) => areaName(c.area))) : t("metrics:row.none")} onPress={() => router.push("/metrics")} />
    </ListGroup>
  );
}
