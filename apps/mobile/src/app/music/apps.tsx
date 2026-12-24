import { t } from "@/lib/i18n";
import { acceptsAppChoice, AUDIO_APPS, audioAppsNote, capabilityLine, musicReach, noAudioAppLine, showTurnOffAccess, type AudioAppId } from "@4core/core/music-player";
import { router } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { AppIcon } from "@/components/music/AppIcon";
import { useMusicProblem } from "@/components/music/MusicPlayer";
import { haptic } from "@/lib/haptics";
import { capability, chooseApp, hasMediaControls, hasNotificationAccess, openApp, useInstalledApps, useMusic } from "@/lib/music";
import { disabledOpacity, radioRole, radius, space, Text, useColours } from "@/ui";
import { spokenLine } from "@4core/core/spoken-text";

/**
 * "Music app": pick the one to use. Ones 4Core can control connect; the rest open. An app not on this phone is dimmed
 * and takes no tap; with none of them here, one line says so (noAudioAppLine in core).
 */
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
    if (!kind && router.canGoBack()) router.back();
  };

  const none = noAudioAppLine(installed);
  return (
    <SheetScreen title={t("screens:music.apps.title")}>
      {none ? <Text>{none}</Text> : null}
      <View style={{ gap: space.sm }}>
        {AUDIO_APPS.map((a) => {
          const here = installed === null || installed.includes(a.id);
          const on = music.active === a.id;
          const line = capabilityLine(a.id, { capability: capability(a.id), installed: here });
          return (
            <Pressable key={a.id} disabled={!here} onPress={() => void choose(a.id)} {...radioRole(on, { disabled: !here, busy: busy === a.id })} accessibilityLabel={spokenLine(a.label, line)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.inner, backgroundColor: c.surface2, borderWidth: 1, borderColor: on ? c.accentText : "transparent", opacity: !here ? disabledOpacity : pressed ? 0.75 : 1 })}>
              <AppIcon id={a.id} size={32} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong">{a.label}</Text>
                <Text variant="caption" tone="muted">{line}</Text>
              </View>
              {busy === a.id ? <ActivityIndicator color={c.accentText} /> : on ? <Check size={20} color={c.accentText} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" tone="muted">{audioAppsNote(musicReach({ anyControl: AUDIO_APPS.some((a) => capability(a.id) === "control"), mediaControls: hasMediaControls, hasAccess: hasNotificationAccess() }))}</Text>
      {showTurnOffAccess({ mediaControls: hasMediaControls, hasAccess: hasNotificationAccess() }) ? <Text variant="caption" tone="muted">{t("screens:music.apps.turnOffAccess")}</Text> : null}
    </SheetScreen>
  );
}
