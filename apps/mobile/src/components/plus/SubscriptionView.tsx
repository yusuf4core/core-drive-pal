// Profile > Subscription with 4Core Plus on, drawn from props alone so the development preview can show every state
// (fourcore://dev/plus). With Plus off, src/app/settings/subscription.tsx shows what it always has instead.
// Under 18s see only that 4Core is free to use: no prices, no Plus words, no paywall.
//
// For a member with Plus: the plan, the renewal date and price, Manage or cancel (the store's own subscription
// screen), what cancelling does, where to cancel when it was bought on the other store, and that refunds are the
// store's, with a link. Words: subscriptionLines in packages/core/src/plus.ts.
import { subscriptionLines, type PlusStanding, type Store } from "@4core/core/plus";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { ListGroup, ListRow, space, Text } from "@/ui";

export type SubscriptionProps = {
  standing: PlusStanding;
  /** This phone's store. */
  here: Store;
  date: (iso: string) => string;
  onSeePlus: () => void;
  onManage: () => void;
  onRefund: () => void;
  onRestore: () => void;
  restoring: boolean;
};

export function SubscriptionView({ standing, here, date, onSeePlus, onManage, onRefund, onRestore, restoring }: SubscriptionProps) {
  const s = subscriptionLines(standing, date, here);
  const youth = standing.kind === "youth";
  const billing = standing.kind === "plus" && standing.billingIssue;
  return (
    <View style={{ gap: space.xl }}>
      <ListGroup title={t("plus:subscription.yourPlan")}>
        <ListRow label={s.plan} />
      </ListGroup>
      <View accessibilityLiveRegion="polite" style={{ gap: space.sm, paddingHorizontal: space.xs }}>
        {s.lines.map((line, i) => (
          <Text key={line} tone={billing && i === 0 ? "danger" : i === 0 ? "default" : "muted"} variant={i === 0 ? "body" : "caption"}>{line}</Text>
        ))}
        {s.otherStore ? <Text variant="caption" tone="muted">{s.otherStore}</Text> : null}
      </View>
      {youth ? null : (
        <ListGroup>
          {standing.kind === "free" || standing.kind === "ended" ? <ListRow label={t("plus:subscription.seePlus")} onPress={onSeePlus} /> : null}
          {billing ? <ListRow label={t("plus:subscription.fixPayment")} onPress={onManage} accessibilityHint={t("plus:subscription.manageHint")} /> : null}
          {s.manage ? <ListRow label={s.manage} onPress={onManage} accessibilityHint={t("plus:subscription.manageHint")} /> : null}
          {standing.kind !== "unavailable" ? <ListRow label={restoring ? t("plus:state.restoring") : t("plus:paywall.restore")} detail={t("plus:subscription.restoreHint")} onPress={restoring ? undefined : onRestore} /> : null}
        </ListGroup>
      )}
      {s.refund ? (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{s.refund.line}</Text>
          <ListGroup>
            <ListRow label={s.refund.link} onPress={onRefund} />
          </ListGroup>
        </View>
      ) : null}
    </View>
  );
}
