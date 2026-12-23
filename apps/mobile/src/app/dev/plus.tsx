// Development only: every 4Core Plus state, drawn from fixed props, to check light, dark and the largest text before
// Plus is switched on. Nothing here buys, saves or opens anything. Open fourcore://dev/plus?view=<view>:
//   paywall, chosen, feature, everything, loading, offline, unavailable, cancelled, failed, not-saved, pending, done,
//   year-only                                                                                              (the paywall)
//   free, ended, subscribed, ending, billing, other-store, other-store-ending, store-unavailable, youth            (Profile > Subscription)
//   help, delete                                                   (the Help row and the Delete account line, with Plus)
import { doneSummary, type PaywallState, type PlusPeriod, type PlusStanding } from "@4core/core/plus";
import { formatDate } from "@4core/core/i18n";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { PaywallView } from "@/components/plus/PaywallView";
import { PlusDeleteNoteView } from "@/components/plus/PlusDeleteNoteView";
import { SubscriptionView } from "@/components/plus/SubscriptionView";
import { t } from "@/lib/i18n";
import { Header, ListGroup, ListRow, Screen, space, Text } from "@/ui";

const PRICES = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
const store = Platform.OS === "ios" ? "app_store" : "play";
const inDays = (n: number) => new Date(Date.UTC(2027, 0, 20) + n * 864e5).toISOString();
const noop = () => undefined;
const longDate = (iso: string) => formatDate(Date.parse(iso), { day: "numeric", month: "long", year: "numeric" });

const PAYWALL: Record<string, { state: PaywallState; selected?: PlusPeriod; feature?: boolean; all?: boolean; yearOnly?: boolean }> = {
  paywall: { state: "ready" },
  chosen: { state: "ready", selected: "annual" },
  feature: { state: "ready", feature: true },
  everything: { state: "ready", all: true, selected: "monthly" },
  loading: { state: "loading" },
  offline: { state: "offline" },
  unavailable: { state: "unavailable" },
  cancelled: { state: "cancelled", selected: "monthly" },
  failed: { state: "failed", selected: "annual" },
  "not-saved": { state: "notSaved", selected: "annual" },
  "year-only": { state: "ready", yearOnly: true },
  pending: { state: "pending" },
  done: { state: "done" },
};

const STANDING: Record<string, PlusStanding> = {
  free: { kind: "free" },
  ended: { kind: "ended", endedOn: inDays(-12) },
  subscribed: { kind: "plus", period: "annual", periodEnd: inDays(300), willRenew: true, billingIssue: false, store, price: "£37.99" },
  ending: { kind: "plus", period: "monthly", periodEnd: inDays(12), willRenew: false, billingIssue: false, store, price: "£4.99" },
  billing: { kind: "plus", period: "monthly", periodEnd: inDays(3), willRenew: true, billingIssue: true, store, price: "£4.99" },
  "other-store": { kind: "plus", period: "monthly", periodEnd: inDays(20), willRenew: true, billingIssue: false, store: store === "play" ? "app_store" : "play" },
  "other-store-ending": { kind: "plus", period: "monthly", periodEnd: inDays(20), willRenew: false, billingIssue: false, store: store === "play" ? "app_store" : "play" },
  "store-unavailable": { kind: "unavailable" },
  youth: { kind: "youth" },
};

export default function PlusPreview() {
  const { view = "paywall" } = useLocalSearchParams<{ view?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const p = PAYWALL[view];
  if (p) {
    return (
      <PaywallView
        key={view}
        store={store}
        feature={p.feature ? "aiUses" : null}
        state={p.state}
        prices={p.state === "loading" ? { monthly: null, annual: null } : p.yearOnly ? { monthly: null, annual: PRICES.annual } : PRICES}
        selected={p.selected ?? null}
        allBenefits={p.all}
        onSelect={noop}
        onSubscribe={noop}
        onRetry={noop}
        onRestore={noop}
        restoring={false}
        buying={false}
        onClose={noop}
        onTerms={noop}
        onPrivacy={noop}
        summary={p.state === "done" ? doneSummary(STANDING["subscribed"]!, longDate) : null}
      />
    );
  }
  if (view === "help") {
    return (
      <Screen header={<Header title={t("screens:settings.help.helpAndFeedback")} />}>
        <ListGroup>
          <ListRow label={t("screens:settings.help.help")} detail={t("screens:settings.help.answersToCommonQuestions")} onPress={noop} />
          <ListRow label={t("screens:settings.help.contactSupport")} onPress={noop} />
          <ListRow label={t("plus:subscription.helpManage")} onPress={noop} />
        </ListGroup>
      </Screen>
    );
  }
  if (view === "delete") {
    return (
      <Screen header={<Header title={t("screens:settings.account.account")} />}>
        <PlusDeleteNoteView onManage={noop} />
        <ListGroup>
          <ListRow label={t("screens:settings.account.deleteAccount")} destructive onPress={noop} />
        </ListGroup>
        <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.account.yourAccountClosesStraightAway")}</Text>
      </Screen>
    );
  }
  const standing = STANDING[view] ?? STANDING.free!;
  return (
    <Screen header={<Header title={t("screens:settings.subscription.subscription")} />}>
      <SubscriptionView standing={standing} date={longDate} here={store} onSeePlus={noop} onManage={noop} onRefund={noop} onRestore={noop} restoring={false} />
    </Screen>
  );
}
