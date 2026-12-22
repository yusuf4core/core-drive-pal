// Development only: every 4Core Plus state, drawn from fixed props, to check light, dark and the largest text before
// Plus is switched on. Nothing here buys, saves or opens anything. Open fourcore://dev/plus?view=<view>:
//   paywall, chosen, feature, everything, loading, offline, unavailable, cancelled, failed, pending, done   (the paywall)
//   free, subscribed, ending, billing, store-unavailable, youth                                             (Profile > Subscription)
import type { PaywallState, PlusPeriod, PlusStanding } from "@4core/core/plus";
import { formatDate } from "@4core/core/i18n";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { PaywallView } from "@/components/plus/PaywallView";
import { SubscriptionView } from "@/components/plus/SubscriptionView";
import { t } from "@/lib/i18n";
import { Header, Screen } from "@/ui";

const PRICES = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
const store = Platform.OS === "ios" ? "app_store" : "play";
const inDays = (n: number) => new Date(Date.UTC(2027, 0, 20) + n * 864e5).toISOString();
const noop = () => undefined;

const PAYWALL: Record<string, { state: PaywallState; selected?: PlusPeriod; feature?: boolean; all?: boolean }> = {
  paywall: { state: "ready" },
  chosen: { state: "ready", selected: "annual" },
  feature: { state: "ready", feature: true },
  everything: { state: "ready", all: true, selected: "monthly" },
  loading: { state: "loading" },
  offline: { state: "offline" },
  unavailable: { state: "unavailable" },
  cancelled: { state: "cancelled", selected: "monthly" },
  failed: { state: "failed", selected: "annual" },
  pending: { state: "pending" },
  done: { state: "done" },
};

const STANDING: Record<string, PlusStanding> = {
  free: { kind: "free" },
  subscribed: { kind: "plus", period: "annual", periodEnd: inDays(300), willRenew: true, billingIssue: false, store },
  ending: { kind: "plus", period: "monthly", periodEnd: inDays(12), willRenew: false, billingIssue: false, store },
  billing: { kind: "plus", period: "monthly", periodEnd: inDays(3), willRenew: true, billingIssue: true, store },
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
        store={store}
        feature={p.feature ? "aiUses" : null}
        state={p.state}
        prices={p.state === "loading" ? { monthly: null, annual: null } : PRICES}
        selected={p.selected ?? null}
        allBenefits={p.all}
        onSelect={noop}
        onSubscribe={noop}
        onRetry={noop}
        onRestore={noop}
        restoring={false}
        buying={false}
        onClose={noop}
        onOpenStore={noop}
        onTerms={noop}
        onPrivacy={noop}
      />
    );
  }
  const standing = STANDING[view] ?? STANDING.free!;
  return (
    <Screen header={<Header title={t("screens:settings.subscription.subscription")} />}>
      <SubscriptionView standing={standing} date={(iso) => formatDate(Date.parse(iso), { day: "numeric", month: "long", year: "numeric" })} onSeePlus={noop} onManage={noop} onRestore={noop} restoring={false} />
    </Screen>
  );
}
