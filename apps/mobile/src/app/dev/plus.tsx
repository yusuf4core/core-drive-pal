// Development only: every 4Core Plus state, drawn from fixed props, to check light, dark and the largest text before
// Plus is switched on. Nothing here buys, saves or opens anything. Open fourcore://dev/plus?view=<view>:
//   paywall, monthly, feature, loading, offline, unavailable, cancelled, failed, not-saved, pending, done, year-only,
//   month-only                     (the paywall: the mark, the free versus Plus list, every row, then the plans, yearly
//                                   first and chosen as it opens; `monthly` with monthly picked instead; `year-only` and
//                                   `month-only` with the store offering one plan, which is then chosen)
//   free, ended, subscribed, ending, billing, other-store, other-store-ending, store-unavailable, youth            (Profile > Subscription)
//   help, delete                                                   (the Help row and the Delete account line, with Plus)
//   marks, mark-a, mark-b, mark-c                                         (the 4Core Plus mark options, for the owner)
//   coach-card, coach-plus, profile-card, recap-last, wrapped-last, streak, preview&feature=<id>     (the offers)
// Add &age=16 to any view for what an under 18 sees (nothing of Plus), &plus=1 for a member who has Plus. The style
// pack price is a stand-in for the store's own.
import { chosenPlan, doneSummary, type PaywallState, type PlusPeriod, type PlusStanding } from "@4core/core/plus";
import { formatDate } from "@4core/core/i18n";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PaywallView } from "@/components/plus/PaywallView";
import { OFFER_VIEWS, PlusOffersPreview, type OfferView } from "@/components/plus/PlusOffersPreview";
import { Under18PreviewNote } from "@/components/plus/Under18PreviewNote";
import { PlusDeleteNoteView } from "@/components/plus/PlusDeleteNoteView";
import { SubscriptionView } from "@/components/plus/SubscriptionView";
import { t } from "@/lib/i18n";
import { Header, ListGroup, ListRow, Screen, space, Text, useColours } from "@/ui";

const PRICES = { monthly: { priceString: "£4.99", price: 4.99, currencyCode: "GBP" }, annual: { priceString: "£37.99", price: 37.99, currencyCode: "GBP" } };
const store = Platform.OS === "ios" ? "app_store" : "play";
const inDays = (n: number) => new Date(Date.UTC(2027, 0, 20) + n * 864e5).toISOString();
const noop = () => undefined;
const longDate = (iso: string) => formatDate(Date.parse(iso), { day: "numeric", month: "long", year: "numeric" });

/** A stand-in for the store's own price for one style pack, so the row reads as it will once packs are on sale. */
const PACK_PRICE = "£1.99";

/** `picked`: the plan the member tapped; without one the paywall's own rule chooses (chosenPlan in core: yearly, or the only plan offered). */
const PAYWALL: Record<string, { state: PaywallState; picked?: PlusPeriod; feature?: boolean; yearOnly?: boolean; monthOnly?: boolean }> = {
  paywall: { state: "ready" },
  monthly: { state: "ready", picked: "monthly" },
  feature: { state: "ready", feature: true },
  loading: { state: "loading" },
  offline: { state: "offline" },
  unavailable: { state: "unavailable" },
  cancelled: { state: "cancelled", picked: "monthly" },
  failed: { state: "failed" },
  "not-saved": { state: "notSaved" },
  "year-only": { state: "ready", yearOnly: true },
  "month-only": { state: "ready", monthOnly: true },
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
  const { view = "paywall", age: ageParam, plus, feature } = useLocalSearchParams<{ view?: string; age?: string; plus?: string; feature?: string }>();
  const insets = useSafeAreaInsets();
  const c = useColours();
  if (!__DEV__) return <Redirect href="/" />;
  const age = Number(ageParam) || 30;
  if ((OFFER_VIEWS as readonly string[]).includes(view)) return <PlusOffersPreview view={view as OfferView} age={age} plus={plus === "1"} feature={feature} />;
  // An under 18 never reaches the paywall or a Plus Subscription screen: the screen they get is plain.
  // The preview says so in one line (Under18PreviewNote), so blank on purpose is not mistaken for broken.
  if (age < 18 && view !== "youth") return <Screen header={<Header title={t("screens:settings.subscription.subscription")} />}><Under18PreviewNote /></Screen>;
  const p = PAYWALL[view];
  if (p) {
    const prices = p.state === "loading" ? { monthly: null, annual: null } : p.yearOnly ? { monthly: null, annual: PRICES.annual } : p.monthOnly ? { monthly: PRICES.monthly, annual: null } : PRICES;
    // The real paywall is a sheet below the status bar; drawn here as a full screen, it starts below it too.
    return (
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: c.surface }}>
      <PaywallView
        key={view}
        store={store}
        feature={p.feature ? "aiUses" : null}
        state={p.state}
        prices={prices}
        selected={chosenPlan(p.picked ?? null, prices)}
        packPrice={PACK_PRICE}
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
      </View>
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
