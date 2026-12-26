// The 4Core Plus paywall, as a sheet. Reached from Profile, Profile > Subscription, an offer card or a tapped Plus
// feature (`?feature=<id>` adds the one-line note). Never for an under 18, never with Plus off. Never in onboarding:
// the route exists only once onboarding is finished (the root layout's `home` step). Never during a live workout, a
// GPS session or a training together session (plusBusy in core): opened then, by a link or otherwise, it goes back to
// where the member was.
// The drawing is components/plus/PaywallView.tsx; the store is lib/purchases.ts.
import { chosenPlan, doneSummary, isAdultOn, PAYWALL_COPY_VERSION, PLUS_CATALOGUE, PLUS_FEATURES, plusPrice, type PaywallState, type PlusFeature, type PlusPeriod } from "@4core/core/plus";
import { ActivityIndicator, View } from "react-native";
import { recordPlusPurchase } from "@4core/api";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { formatDate } from "@4core/core/i18n";
import { Linking } from "react-native";
import { PaywallView } from "@/components/plus/PaywallView";
import { usePlusStoreOffer, usePlusStanding } from "@/data/plus";
import { usePlusWhere } from "@/lib/plus-offers";
import { plusBusy } from "@4core/core/plus-offers";
import { useProfile } from "@/data/queries";
import { track } from "@/lib/analytics";
import { FEATURES } from "@/lib/features";
import { buyPlus, fakeStore, restorePurchases, thisStore } from "@/lib/purchases";
import { db } from "@/lib/supabase";
import { PRIVACY_URL, TERMS_URL } from "@/lib/support";
import { t } from "@/lib/i18n";
import { useColours, useToast } from "@/ui";

export default function PlusPaywall() {
  const profile = useProfile().data;
  const adult = profile ? isAdultOn(profile.date_of_birth, Date.now()) : null;
  const { where, known } = usePlusWhere();
  const busy = plusBusy(where);
  useEffect(() => {
    if (FEATURES.plus && busy) {
      if (router.canGoBack()) router.back();
      else router.replace("/");
    }
  }, [busy]);
  if (!FEATURES.plus || adult === false) return <Redirect href="/profile" />;
  // Until the member is KNOWN to be an adult (profile loading, or offline with none), nothing of Plus renders: no
  // title, no benefits, no prices. An unknown age is treated as under 18 (tests/purchases-gate.test.ts checks).
  // The same while a workout, GPS or training together session is on, or not yet known: it goes back.
  if (adult !== true || busy || !known) return <AgeUnknown />;
  return <Paywall />;
}

/** A plain spinner with no words, while the member's age is not known. */
function AgeUnknown() {
  const c = useColours();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.surface }}>
      <ActivityIndicator color={c.textMuted} />
    </View>
  );
}

/** Only ever rendered for a member known to be an adult. */
function Paywall() {
  const toast = useToast();
  const params = useLocalSearchParams<{ feature?: string }>();
  const feature = (PLUS_FEATURES as readonly string[]).includes(params.feature ?? "") ? (params.feature as PlusFeature) : null;
  const { standing, refresh } = usePlusStanding();
  const offer = usePlusStoreOffer(true);
  // The plan the member tapped, if any. Until they tap one, yearly is chosen once the store has given its price
  // (chosenPlan in core: the owner, 26 December 2026); monthly is one tap away.
  const [picked, setPicked] = useState<PlusPeriod | null>(null);
  const [outcome, setOutcome] = useState<PaywallState | null>(null);
  const [buying, setBuying] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    void track("plus_paywall_seen");
  }, []);

  const state: PaywallState =
    outcome === "done" || outcome === "pending" ? outcome
    : standing?.kind === "plus" ? "subscribed"
    : offer.isPending ? "loading"
    : offer.data && !offer.data.ok ? offer.data.reason
    : offer.isError ? "offline"
    : outcome ?? "ready";

  const prices = offer.data?.ok ? offer.data.offer.prices : { monthly: null, annual: null };
  const selected = chosenPlan(picked, prices);

  const subscribe = async () => {
    if (!selected || buying) return;
    setBuying(true);
    setOutcome(null);
    void track("plus_purchase_started");
    // What the member was shown is kept before the store's sheet opens (plus_purchase_records): a dispute under the UK
    // subscription rules needs it. If it cannot be kept, nothing is bought. Never with the pretend store.
    if (!fakeStore) {
      const shown = prices[selected];
      const priceShown = plusPrice(selected, shown);
      // No store price, nothing to keep: the plan is not offered (PaywallView never lets it be chosen).
      if (!priceShown) {
        setBuying(false);
        setOutcome("notSaved");
        return;
      }
      try {
        await recordPlusPurchase(db, {
          copyVersion: PAYWALL_COPY_VERSION,
          product: thisStore === "play" ? PLUS_CATALOGUE[selected].playProduct : PLUS_CATALOGUE[selected].appStoreProduct,
          priceShown,
          price: shown?.price ?? null,
          currency: shown?.currencyCode ?? null,
          store: thisStore === "play" ? "play_store" : "app_store",
        });
      } catch {
        // The record could not be kept: the store's sheet never opens, nothing is bought, and the words say so.
        setBuying(false);
        setOutcome("notSaved");
        return;
      }
    }
    const r = await buyPlus(selected);
    setBuying(false);
    if (r === "done") {
      void track("plus_purchase_done");
      await refresh();
    }
    setOutcome(r === "offline" ? "failed" : r);
  };

  const restore = async () => {
    setRestoring(true);
    void track("plus_restore");
    try {
      const r = await restorePurchases();
      await refresh();
      toast(r === "restored" ? t("plus:state.restored") : t("plus:state.nothingToRestore"));
    } catch {
      toast(t("plus:state.restoreFailed"), "error");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <PaywallView
      store={thisStore}
      feature={feature}
      state={state}
      prices={prices}
      selected={selected}
      onSelect={(p) => {
        setPicked(p);
        if (outcome === "cancelled" || outcome === "failed" || outcome === "notSaved") setOutcome(null);
      }}
      onSubscribe={() => void subscribe()}
      onRetry={() => void offer.refetch()}
      onRestore={() => void restore()}
      restoring={restoring}
      buying={buying}
      onClose={() => router.back()}
      onTerms={() => void Linking.openURL(TERMS_URL)}
      onPrivacy={() => void Linking.openURL(PRIVACY_URL)}
      // The same standing and date format Profile > Subscription shows.
      summary={doneSummary(standing, (iso) => formatDate(Date.parse(iso), { day: "numeric", month: "long", year: "numeric" }))}
    />
  );
}
