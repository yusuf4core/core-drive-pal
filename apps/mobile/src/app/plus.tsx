// The 4Core Plus paywall, as a sheet. Reached only from Profile > Subscription or from a tapped Plus feature
// (`?feature=<id>` adds the one-line note). Never for an under 18, never with Plus off, never in onboarding.
// The drawing is components/plus/PaywallView.tsx; the store is lib/purchases.ts.
import { isAdultOn, manageUrl, PLUS_FEATURES, type PaywallState, type PlusFeature, type PlusPeriod } from "@4core/core/plus";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { PaywallView } from "@/components/plus/PaywallView";
import { usePlusOffer, usePlusStanding } from "@/data/plus";
import { useProfile } from "@/data/queries";
import { track } from "@/lib/analytics";
import { FEATURES } from "@/lib/features";
import { buyPlus, restorePurchases, thisStore } from "@/lib/purchases";
import { PRIVACY_URL, TERMS_URL } from "@/lib/support";
import { t } from "@/lib/i18n";
import { useToast } from "@/ui";

export default function PlusPaywall() {
  const profile = useProfile().data;
  const adult = profile ? isAdultOn(profile.date_of_birth, Date.now()) : null;
  if (!FEATURES.plus || adult === false) return <Redirect href="/profile" />;
  return <Paywall ready={adult === true} />;
}

function Paywall({ ready }: { ready: boolean }) {
  const toast = useToast();
  const params = useLocalSearchParams<{ feature?: string }>();
  const feature = (PLUS_FEATURES as readonly string[]).includes(params.feature ?? "") ? (params.feature as PlusFeature) : null;
  const { standing, refresh } = usePlusStanding();
  const offer = usePlusOffer(ready);
  const [selected, setSelected] = useState<PlusPeriod | null>(null);
  const [outcome, setOutcome] = useState<PaywallState | null>(null);
  const [buying, setBuying] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    void track("plus_paywall_seen");
  }, []);

  const state: PaywallState =
    outcome === "done" || outcome === "pending" ? outcome
    : standing?.kind === "plus" ? "subscribed"
    : !ready || offer.isPending ? "loading"
    : offer.data && !offer.data.ok ? offer.data.reason
    : offer.isError ? "offline"
    : outcome ?? "ready";

  const subscribe = async () => {
    if (!selected || buying) return;
    setBuying(true);
    setOutcome(null);
    void track("plus_purchase_started");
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

  const prices = offer.data?.ok ? offer.data.offer.prices : { monthly: null, annual: null };
  return (
    <PaywallView
      store={thisStore}
      feature={feature}
      state={state}
      prices={prices}
      selected={selected}
      onSelect={(p) => {
        setSelected(p);
        if (outcome === "cancelled" || outcome === "failed") setOutcome(null);
      }}
      onSubscribe={() => void subscribe()}
      onRetry={() => void offer.refetch()}
      onRestore={() => void restore()}
      restoring={restoring}
      buying={buying}
      onClose={() => router.back()}
      onOpenStore={() => void Linking.openURL(manageUrl(thisStore))}
      onTerms={() => void Linking.openURL(TERMS_URL)}
      onPrivacy={() => void Linking.openURL(PRIVACY_URL)}
    />
  );
}
