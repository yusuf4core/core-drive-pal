import { areaName } from "@4core/core/metrics";
import { router } from "expo-router";
import { useMetrics } from "@/data/metrics";
import { listParts, t } from "@/lib/i18n";
import { ListGroup, ListRow } from "@/ui";

/** The way into Metrics from Today: the areas there are, the first sync awaited, or how to start. Nothing while it loads. */
export function MetricsRow() {
  const { view, loading } = useMetrics();
  const detail = loading ? undefined : view.state === "cards" ? listParts(view.cards.map((c) => areaName(c.area))) : view.state === "waiting" ? t("metrics:row.waiting") : t("metrics:row.none");
  return (
    <ListGroup>
      <ListRow label={t("metrics:row.label")} {...(detail ? { detail } : {})} onPress={() => router.push("/metrics")} />
    </ListGroup>
  );
}
