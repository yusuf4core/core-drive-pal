// Subscription. With 4Core Plus off (FEATURES.plus) this is exactly what it was before Plus: 4Core is free, Plus is
// coming, and Restore purchases is here because Apple requires it. With Plus on, it shows the member's plan
// (components/plus/SubscriptionView.tsx): under 18s see only that 4Core is free to use.
import { manageUrl, refundUrl } from "@4core/core/plus";
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Platform } from "react-native";
import { SubscriptionView } from "@/components/plus/SubscriptionView";
import { usePlusStanding } from "@/data/plus";
import { FEATURES } from "@/lib/features";
import { formatDate } from "@4core/core/i18n";
import { restorePurchases, thisStore } from "@/lib/purchases";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

const MANAGE_URL = Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";

export default function SubscriptionScreen() {
  const c = useColours();
  return (
    <Screen header={<Header title={t("screens:settings.subscription.subscription")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.subscription.back")} onPress={() => router.back()} />} />}>
      {FEATURES.plus ? <WithPlus /> : <BeforePlus />}
    </Screen>
  );
}

function WithPlus() {
  const c = useColours();
  const toast = useToast();
  const { standing, refresh } = usePlusStanding();
  const [restoring, setRestoring] = useState(false);
  if (!standing) return <ActivityIndicator color={c.textMuted} style={{ marginTop: space.xxl }} />;
  const restore = async () => {
    setRestoring(true);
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
  const store = standing.kind === "plus" ? standing.store : thisStore;
  return (
    <SubscriptionView
      standing={standing}
      here={thisStore}
      date={(iso) => formatDate(Date.parse(iso), { day: "numeric", month: "long", year: "numeric" })}
      onSeePlus={() => router.push("/plus")}
      onManage={() => void Linking.openURL(manageUrl(store))}
      onRefund={() => void Linking.openURL(refundUrl(store))}
      onRestore={() => void restore()}
      restoring={restoring}
    />
  );
}

/** What Subscription showed before 4Core Plus, kept exactly while the flag is off. */
function BeforePlus() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const restore = async () => {
    setBusy(true);
    try {
      const r = await restorePurchases();
      toast(r === "restored" ? t("screens:settings.subscription.yourPurchasesAreRestored") : t("screens:settings.subscription.noPurchasesToRestore"));
    } catch {
      toast(t("errors:settings.subscription.couldNotReachTheStore"), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <ListGroup title={t("screens:settings.subscription.yourPlan")}>
        <ListRow label={t("screens:settings.subscription.n4core")} value={t("screens:settings.subscription.free")} />
        <ListRow label={t("screens:settings.subscription.n4corePlus")} detail={t("screens:settings.subscription.comingSoon")} />
      </ListGroup>
      <ListGroup>
        <ListRow label={busy ? t("screens:settings.subscription.restoring") : t("screens:settings.subscription.restorePurchases")} onPress={busy ? undefined : () => void restore()} accessibilityHint={t("screens:settings.subscription.checksTheStoreForAnything")} />
        <ListRow label={t("screens:settings.subscription.manageSubscriptions")} onPress={() => void Linking.openURL(MANAGE_URL)} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.subscription.subscriptionsAreBilledAndCancelled")}{" "}{Platform.OS === "ios" ? t("screens:settings.subscription.appStore") : t("screens:settings.subscription.googlePlay")} {" "}{t("screens:settings.subscription.account")}</Text>
    </>
  );
}
