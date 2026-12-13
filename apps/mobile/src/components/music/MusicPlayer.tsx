// The round music button and what it opens, for the logger and the run screen: a slim bar, which a tap expands into
// the full panel.
import type { SessionType } from "@4core/core/music";
import { audioApp, problemText, unavailableText, type MusicProblemKind } from "@4core/core/music-player";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ChevronDown, ChevronUp, Music, Pause, Play, SkipBack, SkipForward } from "lucide-react-native";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { canConnect, canControl, chooseApp, command, openApp, useMusic, useNowPlayingPolling, type Command } from "@/lib/music";
import { fixed, IconButton, immersive, touch, radius, space, useToast, Text } from "@/ui";
import { AppIcon } from "./AppIcon";

// Always dark, like the logger's header, so it reads the same over either theme.
const D = { panel: immersive.surface, raised: immersive.raised, text: immersive.text, muted: immersive.muted, accent: immersive.accent };

/** Says what went wrong, in the member's words. */
export function useMusicProblem() {
  const toast = useToast();
  const { active } = useMusic();
  return (kind: MusicProblemKind | null, app = active) => {
    // Not an error: the panel and the chooser say it, and the app still opens.
    if (kind && kind !== "not-invited") toast(problemText(kind, app ? audioApp(app).label : "The app"), kind === "no-device" ? "default" : "error");
  };
}

type ButtonProps = { open: boolean; onPress: () => void; size?: number };

export function MusicButton({ open, onPress, size = 40 }: ButtonProps) {
  const { active } = useMusic();
  return (
    <IconButton
      icon={active ? <AppIcon id={active} size={size * 0.55} /> : <Music size={size * 0.5} color={D.text} />}
      label={`${open ? "Close music" : "Music"}${active ? `, ${audioApp(active).label}` : ""}`}
      size={size}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ backgroundColor: D.panel, borderWidth: 1, borderColor: open ? D.accent : "rgba(255,255,255,0.16)" }}
    />
  );
}

function Pill({ label, icon, onPress }: { label: string; icon?: ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexGrow: 1, minHeight: 44, flexDirection: "row", gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: D.raised, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.75 : 1 })}>
      {icon}
      <Text variant="label" align="center" style={{ color: D.text, flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

/** The slim bar, or the full panel once it is tapped. A new collapseKey (a set starting) goes back to the bar. */
export function MusicPanel({ sessionType, collapseKey = null }: { sessionType: SessionType; collapseKey?: string | null }) {
  const { active } = useMusic();
  // With no app chosen there is nothing to show in a bar.
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (collapseKey !== null) setFull(false);
  }, [collapseKey]);
  return full || active === null ? <FullPanel sessionType={sessionType} onCollapse={() => setFull(false)} /> : <SlimBar onExpand={() => setFull(true)} />;
}

/** Artwork, track and play or pause, on one line. */
function SlimBar({ onExpand }: { onExpand: () => void }) {
  const music = useMusic();
  const problem = useMusicProblem();
  useNowPlayingPolling(true);
  const { active, now } = music;
  const app = active ? audioApp(active) : null;
  const control = canControl(music);
  const track = control ? (now?.title ?? "Nothing playing") : (app?.label ?? "Choose a music app");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 52, paddingHorizontal: space.sm, borderRadius: radius.inner, backgroundColor: D.panel }}>
      <Pressable
        onPress={() => {
          haptic.tap();
          onExpand();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${track}${control && now?.artist ? `, ${now.artist}` : ""}`}
        accessibilityHint="Opens the music player"
        style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.sm, opacity: pressed ? 0.75 : 1 })}
      >
        {control && now?.artworkUrl ? (
          <Image source={{ uri: now.artworkUrl }} style={{ width: 36, height: 36, borderRadius: 4, backgroundColor: D.raised }} contentFit="contain" accessibilityIgnoresInvertColors />
        ) : (
          <View style={{ width: 36, height: 36, borderRadius: 4, backgroundColor: D.raised, alignItems: "center", justifyContent: "center" }}>
            {app ? <AppIcon id={app.id} size={20} /> : <Music size={18} color={D.text} />}
          </View>
        )}
        <Text variant="label" numberOfLines={1} maxFontSizeMultiplier={1.5} style={{ color: D.text, flex: 1 }}>{track}</Text>
        <ChevronDown size={18} color={D.muted} />
      </Pressable>
      {control ? (
        <IconButton
          icon={now?.isPlaying ? <Pause size={18} color={fixed.black} fill={fixed.black} /> : <Play size={18} color={fixed.black} fill={fixed.black} />}
          label={now?.isPlaying ? "Pause" : "Play"}
          size={40}
          onPress={() => {
            haptic.tap();
            void command(now?.isPlaying ? "pause" : "play").then((k) => problem(k));
          }}
          style={{ backgroundColor: D.text }}
        />
      ) : null}
    </View>
  );
}

/** What is playing, with controls where the app allows them. Opens the app where it does not. */
function FullPanel({ sessionType, onCollapse }: { sessionType: SessionType; onCollapse: () => void }) {
  const music = useMusic();
  const toast = useToast();
  const problem = useMusicProblem();
  const still = useReduceMotion();
  useNowPlayingPolling(true);
  const { active, now } = music;
  const app = active ? audioApp(active) : null;
  const control = canControl(music);

  const tell = async (what: Command) => {
    haptic.tap();
    problem(await command(what));
  };
  const open = async () => {
    if (app && !(await openApp(app.id))) toast(`${app.label} is not on this phone.`, "error");
  };

  return (
    <Animated.View {...(still ? {} : { entering: FadeInUp.duration(180), exiting: FadeOutUp.duration(140) })} style={{ backgroundColor: D.panel, borderRadius: radius.inner, padding: space.lg, gap: space.md }}>
      {!app ? (
        <View style={{ gap: space.xs }}>
          <Text variant="subheading" style={{ color: D.text }}>Music while you train</Text>
          <Text variant="caption" style={{ color: D.muted }}>Choose the app you listen with.</Text>
        </View>
      ) : control ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            {now?.artworkUrl ? (
              // Artwork is shown whole, with small corners, as Spotify asks.
              <Image source={{ uri: now.artworkUrl }} style={{ width: 64, height: 64, borderRadius: 4, backgroundColor: D.raised }} contentFit="contain" accessibilityIgnoresInvertColors />
            ) : (
              <View style={{ width: 64, height: 64, borderRadius: 4, backgroundColor: D.raised, alignItems: "center", justifyContent: "center" }}>
                <AppIcon id={app.id} size={32} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                <AppIcon id={app.id} size={16} />
                <Text variant="caption" style={{ color: D.muted, flexShrink: 1 }}>{app.label}</Text>
              </View>
              <Text variant="subheading" numberOfLines={2} style={{ color: D.text }}>{now?.title ?? "Nothing playing"}</Text>
              <Text variant="caption" numberOfLines={1} style={{ color: D.muted }}>{now?.artist || "Start a song, or pick a 4Core playlist."}</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xxl }}>
            <IconButton icon={<SkipBack size={24} color={D.text} fill={D.text} />} label="Previous" onPress={() => void tell("previous")} style={{ backgroundColor: D.raised }} />
            <IconButton
              icon={now?.isPlaying ? <Pause size={26} color={fixed.black} fill={fixed.black} /> : <Play size={26} color={fixed.black} fill={fixed.black} />}
              label={now?.isPlaying ? "Pause" : "Play"}
              size={touch + 8}
              onPress={() => void tell(now?.isPlaying ? "pause" : "play")}
              style={{ backgroundColor: D.text }}
            />
            <IconButton icon={<SkipForward size={24} color={D.text} fill={D.text} />} label="Next" onPress={() => void tell("next")} style={{ backgroundColor: D.raised }} />
          </View>
        </>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <AppIcon id={app.id} size={36} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="subheading" style={{ color: D.text }}>{app.label}</Text>
            <Text variant="caption" style={{ color: D.muted }}>{music.unavailable ? unavailableText(app.label) : music.free ? `Controls need ${app.label} Premium.` : canConnect(music) ? "Connect it to play, pause and skip here." : `Play, pause and skip in ${app.label}.`}</Text>
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {app && canConnect(music) ? <Pill label={`Connect ${app.label}`} onPress={() => void chooseApp(app.id).then((k) => problem(k, app.id))} /> : null}
        {app ? <Pill label={`Open ${app.label}`} onPress={() => void open()} /> : null}
        <Pill label="Audio apps" onPress={() => router.push("/music/apps")} />
        {app ? <Pill label="Show less" icon={<ChevronUp size={16} color={D.text} />} onPress={onCollapse} /> : null}
        <Pill label="Show list" onPress={() => router.push({ pathname: "/music/list", params: { type: sessionType } })} />
      </View>
    </Animated.View>
  );
}
