// Settings > Connected apps: Strava, Google Health and, on Android, Health Connect. Connecting opens the app's own
// sign-in page. Disconnecting removes access and deletes what came from it.
import { t } from "@/lib/i18n";
import { memberMessage } from "@4core/api";
import { connectionLine, type Provider } from "@4core/core/activity-sources";
import { stackLines } from "@4core/core/spoken-text";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform, View } from "react-native";
import { ConnectWithStrava, PoweredByStrava } from "@/components/strava/StravaBrand";
import { useConnectedApps, useConnectionActions, type ConnectResult } from "@/data/connections";
import { haptic } from "@/lib/haptics";
import { healthConnectReady } from "@/lib/health-connect";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

const NAMES: Record<Provider, string> = { strava: "Strava", get google_health() { return t("screens:settings.connected.googleHealth"); }, get health_connect() { return t("screens:settings.connected.healthConnect"); } };

const RESULT_COPY: Partial<Record<ConnectResult, string>> = {
  get ok() { return t("screens:settings.connected.connectedYourRecentActivityIs"); },
  get denied() { return t("screens:settings.connected.notConnected4coreNeedsTo"); },
  get error() { return t("screens:settings.connected.thatDidnTWorkTry"); },
  get full() { return t("screens:settings.connected.googleHealthIsFullFor"); },
};

export default function ConnectedAppsScreen() {
  const c = useColours();
  const toast = useToast();
  const apps = useConnectedApps();
  const { connect, disconnect, syncNow } = useConnectionActions();
  const [busy, setBusy] = useState<Provider | "sync" | null>(null);
  const now = Date.now();

  const shown = (apps.data ?? []).filter((a) => (a.provider === "health_connect" ? healthConnectReady() : Platform.OS !== "web"));
  const anyConnected = shown.some((a) => a.status === "connected");

  async function onConnect(provider: Provider) {
    haptic.selection();
    // Health Connect first says what it reads and why, then shows Android's permission sheet.
    if (provider === "health_connect") return router.push("/settings/health-connect");
    setBusy(provider);
    try {
      const { result, setupUrl } = await connect(provider);
      if (result === "not_linked") {
        Alert.alert(t("screens:settings.connected.setUpGoogleHealthFirst"), t("screens:settings.connected.yourGoogleAccountIsnT"), [
          { text: t("screens:settings.connected.notNow"), style: "cancel" },
          { text: t("screens:settings.connected.setUpGoogleHealth"), onPress: () => void Linking.openURL(setupUrl ?? "https://fitbit.google.com/auth/signup") },
        ], { cancelable: true });
      } else if (RESULT_COPY[result]) toast(RESULT_COPY[result]!);
    } catch (e) {
      toast(memberMessage(e, RESULT_COPY.error), "error");
    } finally {
      setBusy(null);
    }
  }

  function onDisconnect(provider: Provider) {
    const name = NAMES[provider];
    const hc = provider === "health_connect";
    Alert.alert(hc ? t("screens:settings.healthConnect.disconnectTitle") : t("screens:settings.connected.disconnect2", { name }), hc ? t("screens:settings.healthConnect.disconnectBody") : t("screens:settings.connected.n4coreStopsReadingAndDeletes", { name }), [
      { text: t("screens:settings.connected.cancel"), style: "cancel" },
      {
        text: t("screens:settings.connected.disconnect"),
        style: "destructive",
        onPress: async () => {
          setBusy(provider);
          try {
            await disconnect(provider);
            toast(t("screens:settings.connected.disconnected", { name }));
          } catch {
            toast(RESULT_COPY.error!);
          } finally {
            setBusy(null);
          }
        },
      },
    ], { cancelable: true });
  }

  async function onSync() {
    setBusy("sync");
    try {
      await syncNow();
      toast(t("screens:settings.connected.upToDate"));
    } catch {
      toast(RESULT_COPY.error!);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen header={<Header title={t("screens:settings.connected.connectedApps")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.connected.back")} onPress={() => router.back()} />} />}>
      {apps.isPending ? (
        <View style={{ padding: space.xl, alignItems: "center" }}>
          <ActivityIndicator color={c.textMuted} />
        </View>
      ) : apps.isError ? (
        <Text variant="body" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.connected.couldnTLoadConnectedApps")}</Text>
      ) : (
        <>
          <ListGroup title={t("screens:settings.connected.apps")}>
            {shown.map((a) => {
              const connected = a.status === "connected";
              const line = !a.available && !a.status ? t("screens:settings.connected.comingSoon") : connectionLine(a.provider, a.status, a.lastSyncedAt ? Date.parse(a.lastSyncedAt) : null, now);
              // Strava connects only through its own button, below.
              const stravaButton = a.provider === "strava" && !connected;
              return (
                <ListRow
                  key={a.provider}
                  label={a.name}
                  detail={stackLines([a.what, line])}
                  detailWhole
                  value={busy === a.provider ? t("screens:settings.connected.busy") : connected ? t("screens:settings.connected.disconnect") : a.available && !stravaButton ? t("screens:settings.connected.connect") : undefined}
                  onPress={busy ? undefined : connected ? () => onDisconnect(a.provider) : a.available && !stravaButton ? () => void onConnect(a.provider) : undefined}
                />
              );
            })}
          </ListGroup>
          {shown.some((a) => a.provider === "strava" && a.available && a.status !== "connected") ? (
            <ConnectWithStrava disabled={busy !== null} onPress={() => void onConnect("strava")} style={{ marginHorizontal: space.xs }} />
          ) : null}
          {anyConnected ? (
            <ListGroup>
              <ListRow label={busy === "sync" ? t("screens:settings.connected.syncing") : t("screens:settings.connected.syncNow")} onPress={busy ? undefined : () => void onSync()} />
            </ListGroup>
          ) : null}
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
            {t("screens:settings.connected.runsWalksAndRidesCome")}</Text>
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
            {t("screens:settings.connected.stravaActivitiesArePrivateTo")}</Text>
          {shown.some((a) => a.provider === "strava") ? <PoweredByStrava style={{ paddingHorizontal: space.xs }} /> : null}
        </>
      )}
    </Screen>
  );
}
