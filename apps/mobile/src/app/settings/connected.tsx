// Settings > Connected apps: Strava, Google Health and, on Android, Health Connect. Connecting opens the app's own
// sign-in page. Disconnecting removes access and deletes what came from it. Spotify is here too, for the music card:
// its sign-in stays on this phone, so disconnecting forgets it here.
import { connectionLine, type Provider } from "@4core/core/activity-sources";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Platform, View } from "react-native";
import { AppIcon } from "@/components/music/AppIcon";
import { useMusicProblem } from "@/components/music/MusicPlayer";
import { ConnectWithStrava, PoweredByStrava } from "@/components/strava/StravaBrand";
import { useConnectedApps, useConnectionActions, type ConnectResult } from "@/data/connections";
import { haptic } from "@/lib/haptics";
import { healthConnectReady } from "@/lib/health-connect";
import { capability, chooseApp, disconnectApp, useMusic } from "@/lib/music";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const NAMES: Record<Provider, string> = { strava: "Strava", google_health: "Google Health", health_connect: "Health Connect" };

const RESULT_COPY: Partial<Record<ConnectResult, string>> = {
  ok: "Connected. Your recent activity is coming in.",
  denied: "Not connected. 4Core needs to read your activities to bring them in.",
  error: "That didn’t work. Try again in a minute.",
  full: "Google Health is full for the beta. We’ll let you know when there’s room.",
};

export default function ConnectedAppsScreen() {
  const c = useColours();
  const toast = useToast();
  const apps = useConnectedApps();
  const { connect, disconnect, syncNow } = useConnectionActions();
  const [busy, setBusy] = useState<Provider | "sync" | "spotify" | null>(null);
  const music = useMusic();
  const musicProblem = useMusicProblem();
  const spotifyOn = music.active === "spotify" && music.connected;
  const now = Date.now();

  async function onConnectSpotify() {
    haptic.selection();
    setBusy("spotify");
    const kind = await chooseApp("spotify");
    setBusy(null);
    musicProblem(kind, "spotify");
  }

  function onDisconnectSpotify() {
    Alert.alert("Disconnect Spotify?", "4Core forgets your Spotify sign-in on this phone. Nothing from Spotify is kept.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Disconnect",
        style: "destructive",
        onPress: async () => {
          await disconnectApp("spotify");
          toast("Spotify disconnected.");
        },
      },
    ]);
  }

  const shown = (apps.data ?? []).filter((a) => (a.provider === "health_connect" ? healthConnectReady() : Platform.OS !== "web"));
  const anyConnected = shown.some((a) => a.status === "connected");

  async function onConnect(provider: Provider) {
    haptic.selection();
    setBusy(provider);
    try {
      const { result, setupUrl } = await connect(provider);
      if (result === "not_linked") {
        Alert.alert("Set up Google Health first", "Your Google account isn’t set up in the Google Health app yet. Set it up with your Fitbit or Pixel Watch, then connect again.", [
          { text: "Not now", style: "cancel" },
          { text: "Set up Google Health", onPress: () => void Linking.openURL(setupUrl ?? "https://fitbit.google.com/auth/signup") },
        ]);
      } else if (RESULT_COPY[result]) toast(RESULT_COPY[result]!);
    } catch (e) {
      toast(e instanceof Error ? e.message : RESULT_COPY.error!);
    } finally {
      setBusy(null);
    }
  }

  function onDisconnect(provider: Provider) {
    const name = NAMES[provider];
    Alert.alert(`Disconnect ${name}?`, `4Core stops reading ${name} and deletes everything it brought in from it. Your own logs stay.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Disconnect",
        style: "destructive",
        onPress: async () => {
          setBusy(provider);
          try {
            await disconnect(provider);
            toast(`${name} disconnected.`);
          } catch {
            toast(RESULT_COPY.error!);
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  async function onSync() {
    setBusy("sync");
    try {
      await syncNow();
      toast("Up to date.");
    } catch {
      toast(RESULT_COPY.error!);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen header={<Header title="Connected apps" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      {apps.isPending ? (
        <View style={{ padding: space.xl, alignItems: "center" }}>
          <ActivityIndicator color={c.textMuted} />
        </View>
      ) : apps.isError ? (
        <Text variant="body" tone="muted" style={{ paddingHorizontal: space.xs }}>Couldn’t load connected apps. Check your connection and try again.</Text>
      ) : (
        <>
          <ListGroup title="Apps">
            {shown.map((a) => {
              const connected = a.status === "connected";
              const line = !a.available && !a.status ? "Coming soon" : connectionLine(a.provider, a.status, a.lastSyncedAt ? Date.parse(a.lastSyncedAt) : null, now);
              // Strava connects only through its own button, below.
              const stravaButton = a.provider === "strava" && !connected;
              return (
                <ListRow
                  key={a.provider}
                  label={a.name}
                  detail={`${a.what}\n${line}`}
                  value={busy === a.provider ? "..." : connected ? "Disconnect" : a.available && !stravaButton ? "Connect" : undefined}
                  onPress={busy ? undefined : connected ? () => onDisconnect(a.provider) : a.available && !stravaButton ? () => void onConnect(a.provider) : undefined}
                />
              );
            })}
          </ListGroup>
          {capability("spotify") === "control" ? (
            <>
              <ListGroup title="Music">
                <ListRow
                  label="Spotify"
                  icon={<AppIcon id="spotify" size={24} />}
                  detail={`Music in your workouts.\n${spotifyOn ? "Connected" : music.unavailable ? "Not available for your account yet" : "Not connected"}`}
                  value={busy === "spotify" ? "..." : spotifyOn ? "Disconnect" : "Connect"}
                  onPress={busy ? undefined : spotifyOn ? onDisconnectSpotify : () => void onConnectSpotify()}
                />
              </ListGroup>
              <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
                4Core uses only what is playing. Nothing is stored or used for recommendations or marketing. Disconnect any time.
              </Text>
            </>
          ) : null}
          {shown.some((a) => a.provider === "strava" && a.available && a.status !== "connected") ? (
            <ConnectWithStrava disabled={busy !== null} onPress={() => void onConnect("strava")} style={{ marginHorizontal: space.xs }} />
          ) : null}
          {anyConnected ? (
            <ListGroup>
              <ListRow label={busy === "sync" ? "Syncing..." : "Sync now"} onPress={busy ? undefined : () => void onSync()} />
            </ListGroup>
          ) : null}
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
            Runs, walks and rides come in as sessions and count for Performance. Sleep and resting heart rate feed Recovery. If 4Core recorded the same session, we keep 4Core’s.
          </Text>
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
            Strava activities are private to you. They count for your own Performance and plan, but earn no XP, never appear in Squad and are never sent to an AI service.
          </Text>
          {shown.some((a) => a.provider === "strava") ? <PoweredByStrava style={{ paddingHorizontal: space.xs }} /> : null}
        </>
      )}
    </Screen>
  );
}
