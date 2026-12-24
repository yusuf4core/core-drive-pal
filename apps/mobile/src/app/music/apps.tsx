import { t } from "@/lib/i18n";
import { acceptsAppChoice, AUDIO_APPS, capabilityLine, type AudioAppId } from "@4core/core/music-player";
import { router } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { AppIcon } from "@/components/music/AppIcon";
import { useMusicProblem } from "@/components/music/MusicPlayer";
import { haptic } from "@/lib/haptics";
import { capability, chooseApp, disconnectApp, openApp, useInstalledApps, useMusic } from "@/lib/music";
import { Button, radioRole, radius, space, Text, useColours } from "@/ui";
import { spokenLine } from "@4core/core/spoken-text";

/** "Audio apps": pick the one to use. Ones 4Core can control connect; the rest open. */
export default function AudioAppsScreen() {
  const c = useColours();
  const music = useMusic();
  const installed = useInstalledApps();
  const problem = useMusicProblem();
  const [busy, setBusy] = useState<AudioAppId | null>(null);
  // A second tap on the music bar can land on a row as this sheet rises: rows take no taps until it settles.
  const [openedAt] = useState(() => Date.now());

  const choose = async (id: AudioAppId) => {
    if (busy || !acceptsAppChoice(openedAt, Date.now())) return;
    haptic.tap();
    setBusy(id);
    const kind = await chooseApp(id);
    if (capability(id) === "open") await openApp(id);
    setBusy(null);
    problem(kind, id);
    if ((!kind || kind === "not-invited") && router.canGoBack()) router.back();
  };

  return (
    <SheetScreen title={t("screens:music.apps.audioApps")} subtitle={t("screens:music.apps.chooseTheAppYouListen")}>
      <View style={{ gap: space.sm }}>
        {AUDIO_APPS.map((a) => {
          const here = installed === null || installed.includes(a.id);
          const on = music.active === a.id;
          const line = capabilityLine(a.id, { capability: capability(a.id), installed: here, free: on && music.free, unavailable: on && music.unavailable });
          return (
            <Pressable key={a.id} disabled={!here} onPress={() => void choose(a.id)} {...radioRole(on, { disabled: !here, busy: busy === a.id })} accessibilityLabel={spokenLine(a.label, line)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.inner, backgroundColor: c.surface2, borderWidth: 1, borderColor: on ? c.accentText : "transparent", opacity: pressed ? 0.75 : 1 })}>
              <View style={{ opacity: here ? 1 : 0.4 }}><AppIcon id={a.id} size={32} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" tone={here ? "default" : "muted"}>{a.label}</Text>
                <Text variant="caption" tone="muted">{line}</Text>
              </View>
              {busy === a.id ? <ActivityIndicator color={c.accentText} /> : on ? <Check size={20} color={c.accentText} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" tone="muted">{t("screens:music.apps.n4coreShowsWhatIsPlaying")}</Text>
      {music.active === "spotify" && music.connected ? <Button label={t("screens:music.apps.disconnectSpotify")} variant="ghost" onPress={() => void disconnectApp("spotify")} /> : null}
    </SheetScreen>
  );
}
