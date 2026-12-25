import { areaName } from "@4core/core/metrics";
import { useOnePush } from "@/lib/use-one-push";
import { useMetrics } from "@/data/metrics";
import { listParts, t } from "@/lib/i18n";
import { ListGroup, ListRow } from "@/ui";

/**
 * The way into Metrics, the same on Today and in Profile: the areas there are, the first sync awaited, or what to
 * connect. Nothing while it loads.
 */
export function MetricsListRow() {
  const { view, status, connectText } = useMetrics();
  const go = useOnePush();
  const detail = status.show === "loading" ? undefined : view.state === "cards" ? listParts(view.cards.map((c) => areaName(c.area))) : view.state === "waiting" ? t("metrics:row.waiting") : connectText("row.none");
  return <ListRow label={t("metrics:row.label")} {...(detail ? { detail } : {})} onPress={() => go("/metrics")} />;
}

/** The Metrics row on Today, in a group of its own. */
export function MetricsRow() {
  return (
    <ListGroup>
      <MetricsListRow />
    </ListGroup>
  );
}
