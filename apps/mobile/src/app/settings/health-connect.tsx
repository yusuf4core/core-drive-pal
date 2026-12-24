// Settings > Connected apps > Health Connect: what 4Core reads and why, then Android's own permission sheet. Read only.
import { ageOn } from "@4core/core/game-replay";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { HealthConnectPrimer } from "@/components/HealthConnectPrimer";
import { useConnectionActions } from "@/data/connections";
import { useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { healthConnectReady, healthConnectStatus, openHealthConnectInStore, type HealthConnectStatus } from "@/lib/health-connect";
import { t } from "@/lib/i18n";
import { ChevronLeft, Header, IconButton, Screen, useColours, useToast } from "@/ui";

export default function HealthConnectScreen() {
  const c = useColours();
  const toast = useToast();
  const age = ageOn(useProfile().data?.date_of_birth, Date.now());
  const { connect } = useConnectionActions();
  const [status, setStatus] = useState<HealthConnectStatus | "checking">("checking");
  const [busy, setBusy] = useState(false);

  // Checked again on coming back from Google Play, after Health Connect is installed or updated.
  useEffect(() => {
    const check = () => void healthConnectStatus().then(setStatus);
    check();
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => sub.remove();
  }, []);

  async function onContinue() {
    haptic.selection();
    setBusy(true);
    try {
      const { result } = await connect("health_connect");
      toast(
        result === "ok"
          ? t("screens:settings.connected.connectedYourRecentActivityIs")
          : result === "empty"
            ? t("screens:settings.healthConnect.nothingYet")
            : result === "unread"
              ? t("screens:settings.healthConnect.couldNotRead")
              : result === "denied"
                ? t("screens:settings.connected.notConnected4coreNeedsTo")
                : t("screens:settings.connected.thatDidnTWorkTry"),
      );
      if (result === "ok" || result === "empty" || result === "unread") router.back();
    } catch {
      toast(t("screens:settings.connected.thatDidnTWorkTry"));
    } finally {
      setBusy(false);
    }
  }

  // Off with the feature (FEATURES.healthConnect) and away from Android: a link here goes to Connected apps instead.
  if (!healthConnectReady()) return <Redirect href="/settings/connected" />;
  return (
    <Screen header={<Header title={t("screens:settings.healthConnect.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.connected.back")} onPress={() => router.back()} />} />}>
      <HealthConnectPrimer age={age} status={status} busy={busy} onContinue={() => void onContinue()} onGetApp={() => void openHealthConnectInStore()} onNotNow={() => router.back()} />
    </Screen>
  );
}
