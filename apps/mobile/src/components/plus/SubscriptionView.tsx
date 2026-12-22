// Profile > Subscription with 4Core Plus on, drawn from props alone so the development preview can show every state
// (fourcore://dev/plus). With Plus off, src/app/settings/subscription.tsx shows what it always has instead.
// Under 18s see only that 4Core is free to use: no prices, no Plus words, no paywall.
import { subscriptionLines, type PlusStanding } from "@4core/core/plus";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { ListGroup, ListRow, space, Text } from "@/ui";

export type SubscriptionProps = {
  standing: PlusStanding;
  date: (iso: string) => string;
  onSeePlus: () => void;
  onManage: () => void;
  onRestore: () => void;
  restoring: boolean;
};

export function SubscriptionView({ standing, date, onSeePlus, onManage, onRestore, restoring }: SubscriptionProps) {
  const { plan, lines } = subscriptionLines(standing, date);
  const youth = standing.kind === "youth";
  const plus = standing.kind === "plus";
  const billing = plus && standing.billingIssue;
  return (
    <View style={{ gap: space.xl }}>
      <ListGroup title={t("plus:subscription.yourPlan")}>
        <ListRow label={plan} />
      </ListGroup>
      <View accessibilityLiveRegion="polite" style={{ gap: space.sm, paddingHorizontal: space.xs }}>
        {lines.map((line, i) => (
          <Text key={line} tone={billing && i === 0 ? "danger" : i === 0 ? "default" : "muted"} variant={i === 0 ? "body" : "caption"}>{line}</Text>
        ))}
      </View>
      {youth ? null : (
        <ListGroup>
          {standing.kind === "free" ? <ListRow label={t("plus:subscription.seePlus")} onPress={onSeePlus} /> : null}
          {billing ? <ListRow label={t("plus:subscription.fixPayment")} onPress={onManage} accessibilityHint={t("plus:subscription.manageHint")} /> : null}
          {plus && !billing ? <ListRow label={t("plus:subscription.manage")} onPress={onManage} accessibilityHint={t("plus:subscription.manageHint")} /> : null}
          {standing.kind !== "unavailable" ? <ListRow label={restoring ? t("plus:state.restoring") : t("plus:paywall.restore")} onPress={restoring ? undefined : onRestore} /> : null}
        </ListGroup>
      )}
    </View>
  );
}
