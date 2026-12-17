// Subscription: 4Core Plus is on its way. Restore purchases is here now because Apple requires it; it does the work
// once purchases arrive (RevenueCat).
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Linking, Platform } from "react-native";
import { restorePurchases } from "@/lib/purchases";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const MANAGE_URL = Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";

export default function SubscriptionScreen() {
  const c = useColours();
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
    <Screen header={<Header title={t("screens:settings.subscription.subscription")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.subscription.back")} onPress={() => router.back()} />} />}>
      <ListGroup title={t("screens:settings.subscription.yourPlan")}>
        <ListRow label={t("screens:settings.subscription.n4core")} value={t("screens:settings.subscription.free")} />
        <ListRow label={t("screens:settings.subscription.n4corePlus")} detail={t("screens:settings.subscription.comingSoon")} />
      </ListGroup>
      <ListGroup>
        <ListRow label={busy ? t("screens:settings.subscription.restoring") : t("screens:settings.subscription.restorePurchases")} onPress={busy ? undefined : () => void restore()} accessibilityHint={t("screens:settings.subscription.checksTheStoreForAnything")} />
        <ListRow label={t("screens:settings.subscription.manageSubscriptions")} onPress={() => void Linking.openURL(MANAGE_URL)} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.subscription.subscriptionsAreBilledAndCancelled")}{" "}{Platform.OS === "ios" ? t("screens:settings.subscription.appStore") : t("screens:settings.subscription.googlePlay")} {" "}{t("screens:settings.subscription.account")}</Text>
    </Screen>
  );
}
