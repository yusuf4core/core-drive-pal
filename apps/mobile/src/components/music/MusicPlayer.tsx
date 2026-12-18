// The round music button and what it opens, for the logger and the run screen: a slim bar, which a tap expands into
// the full panel.
import { t } from "@/lib/i18n";
import type { SessionType } from "@4core/core/music";
import { audioApp, problemText, spotifyLinkLabel, unavailableText, type MusicProblemKind, type PlayerControl } from "@4core/core/music-player";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ChevronDown, ChevronUp, Music, Pause, Play, SkipBack, SkipForward } from "lucide-react-native";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { FEATURES } from "@/lib/features";
import { canConnect, canControl, chooseApp, command, openNowPlaying, openSpotifyStore, useInstalledApps, useMusic, useNowPlayingPolling, type Command } from "@/lib/music";
import { fixed, IconButton, immersive, touch, radius, space, useToast, Text } from "@/ui";
import { AppIcon } from "./AppIcon";
import { SpotifyLogo } from "./SpotifyLogo";

// Spotify's design guidelines (developer.spotify.com/documentation/design): the full logo beside anything from Spotify,
// the icon alone (never under 21 points) only where there is no room, as on the slim bar; artwork whole, 4 point corners,
// nothing on top; the artwork and track link back to Spotify, and the button says OPEN SPOTIFY, or GET SPOTIFY FREE when
// the app is not on the phone. Controls Spotify says it will not do are greyed out. Nothing here reaches a share card.
const LOGO = 21;

// Always dark, like the logger's header, so it reads the same over either theme.
const D = { panel: immersive.surface, raised: immersive.raised, text: immersive.text, muted: immersive.muted, accent: immersive.accent };

/** Says what went wrong, in the member's words. */
export function useMusicProblem() {
  const toast = useToast();
  const { active } = useMusic();
  return (kind: MusicProblemKind | null, app = active) => {
    // Not an error: the panel and the chooser say it, and the app still opens.
    if (kind && kind !== "not-invited") toast(problemText(kind, app ? audioApp(app).label : t("screens:music.musicPlayer.theApp")), kind === "no-device" ? "default" : "error");
  };
}

type ButtonProps = { open: boolean; onPress: () => void; size?: number };

export function MusicButton({ open, onPress, size = 40 }: ButtonProps) {
  const { active } = useMusic();
  return (
    <IconButton
      icon={active ? <AppIcon id={active} size={size * 0.55} /> : <Music size={size * 0.5} color={D.text} />}
      label={active ? t("screens:music.musicPlayer.withApp", { label: open ? t("screens:music.musicPlayer.closeMusic") : t("screens:music.musicPlayer.music"), app: audioApp(active).label }) : open ? t("screens:music.musicPlayer.closeMusic") : t("screens:music.musicPlayer.music")}
      size={size}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ backgroundColor: D.panel, borderWidth: 1, borderColor: open ? D.accent : "rgba(255,255,255,0.16)" }}
    />
  );
}

function Pill({ label, icon, onPress, a11y }: { label: string; icon?: ReactNode; onPress: () => void; a11y?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => ({ flexGrow: 1, minHeight: 44, flexDirection: "row", gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: D.raised, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.75 : 1 })}>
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
  const track = control ? (now?.title ?? t("screens:music.musicPlayer.nothingPlaying")) : (app?.label ?? t("screens:music.musicPlayer.chooseAMusicApp"));
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 52, paddingHorizontal: space.sm, borderRadius: radius.inner, backgroundColor: D.panel }}>
      <Pressable
        onPress={() => {
          haptic.tap();
          onExpand();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${track}${control && now?.artist ? `, ${now.artist}` : ""}`}
        accessibilityHint={t("screens:music.musicPlayer.opensTheMusicPlayer")}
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
        {control && app ? <AppIcon id={app.id} size={LOGO} /> : null}
        <ChevronDown size={18} color={D.muted} />
      </Pressable>
      {control ? (
        <IconButton
          icon={now?.isPlaying ? <Pause size={18} color={fixed.black} fill={fixed.black} /> : <Play size={18} color={fixed.black} fill={fixed.black} />}
          label={now?.isPlaying ? t("screens:music.musicPlayer.pause") : t("screens:music.musicPlayer.play")}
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
  const installed = useInstalledApps();
  const spotifyHere = installed === null || installed.includes("spotify");
  const blocked = (c: PlayerControl) => control && (now?.blocked.includes(c) ?? false);

  const tell = async (what: Command) => {
    haptic.tap();
    problem(await command(what));
  };
  const open = async () => {
    if (app && !(await openNowPlaying(app.id, control ? (now?.link ?? null) : null))) toast(t("errors:music.musicPlayer.isNotOnThisPhone", { label: app.label }), "error");
  };

  return (
    <Animated.View {...(still ? {} : { entering: FadeInUp.duration(180), exiting: FadeOutUp.duration(140) })} style={{ backgroundColor: D.panel, borderRadius: radius.inner, padding: space.lg, gap: space.md }}>
      {!app ? (
        <View style={{ gap: space.xs }}>
          <Text variant="subheading" style={{ color: D.text }}>{t("screens:music.musicPlayer.musicWhileYouTrain")}</Text>
          <Text variant="caption" style={{ color: D.muted }}>{t("screens:music.musicPlayer.chooseTheAppYouListen")}</Text>
        </View>
      ) : control ? (
        <>
          {app.id === "spotify" ? (
            // Clear space of half the icon's height: the panel's padding gives the rest.
            <View style={{ alignSelf: "flex-start", paddingBottom: space.xs }}>
              <SpotifyLogo />
            </View>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
              <AppIcon id={app.id} size={LOGO} />
              <Text variant="caption" style={{ color: D.muted, flexShrink: 1 }}>{app.label}</Text>
            </View>
          )}
          {/* The track links back to where it plays. */}
          <Pressable
            onPress={() => void open()}
            disabled={!now}
            accessibilityRole="link"
            accessibilityLabel={now ? `${now.title}${now.artist ? `, ${now.artist}` : ""}` : t("screens:music.musicPlayer.nothingPlaying")}
            accessibilityHint={now ? t("screens:music.musicPlayer.opensIn", { label: app.label }) : undefined}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, opacity: pressed ? 0.75 : 1 })}
          >
            {now?.artworkUrl ? (
              <Image source={{ uri: now.artworkUrl }} style={{ width: 64, height: 64, borderRadius: 4, backgroundColor: D.raised }} contentFit="contain" accessibilityIgnoresInvertColors />
            ) : (
              <View style={{ width: 64, height: 64, borderRadius: 4, backgroundColor: D.raised, alignItems: "center", justifyContent: "center" }}>
                <AppIcon id={app.id} size={32} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="subheading" numberOfLines={2} style={{ color: D.text }}>{now?.title ?? t("screens:music.musicPlayer.nothingPlaying")}</Text>
              <Text variant="caption" numberOfLines={1} style={{ color: D.muted }}>{now?.artist || (FEATURES.musicPlaylists ? t("screens:music.musicPlayer.startASongOrPick") : t("screens:music.musicPlayer.startASongIn", { label: app.label }))}</Text>
            </View>
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xxl }}>
            <IconButton icon={<SkipBack size={24} color={D.text} fill={D.text} />} label={t("screens:music.musicPlayer.previous")} disabled={blocked("previous")} onPress={() => void tell("previous")} style={{ backgroundColor: D.raised }} />
            <IconButton
              icon={now?.isPlaying ? <Pause size={26} color={fixed.black} fill={fixed.black} /> : <Play size={26} color={fixed.black} fill={fixed.black} />}
              label={now?.isPlaying ? t("screens:music.musicPlayer.pause") : t("screens:music.musicPlayer.play")}
              size={touch + 8}
              disabled={blocked(now?.isPlaying ? "pause" : "play")}
              onPress={() => void tell(now?.isPlaying ? "pause" : "play")}
              style={{ backgroundColor: D.text }}
            />
            <IconButton icon={<SkipForward size={24} color={D.text} fill={D.text} />} label={t("screens:music.musicPlayer.next")} disabled={blocked("next")} onPress={() => void tell("next")} style={{ backgroundColor: D.raised }} />
          </View>
        </>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <AppIcon id={app.id} size={36} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="subheading" style={{ color: D.text }}>{app.label}</Text>
            <Text variant="caption" style={{ color: D.muted }}>{music.unavailable ? unavailableText(app.label) : music.free ? t("screens:music.musicPlayer.controlsNeedPremium", { label: app.label }) : canConnect(music) ? t("screens:music.musicPlayer.connectItToPlayPause") : t("screens:music.musicPlayer.playPauseAndSkipIn", { label: app.label })}</Text>
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {app && canConnect(music) ? <Pill label={t("screens:music.musicPlayer.connect", { label: app.label })} onPress={() => void chooseApp(app.id).then((k) => problem(k, app.id))} /> : null}
        {app?.id === "spotify" ? (
          spotifyHere ? <Pill label={spotifyLinkLabel(true)} a11y="Open Spotify" onPress={() => void open()} /> : <Pill label={spotifyLinkLabel(false)} a11y="Get Spotify free" onPress={() => void openSpotifyStore()} />
        ) : app ? (
          <Pill label={t("screens:music.musicPlayer.open", { label: app.label })} onPress={() => void open()} />
        ) : null}
        <Pill label={t("screens:music.musicPlayer.audioApps")} onPress={() => router.push("/music/apps")} />
        {app ? <Pill label={t("screens:music.musicPlayer.showLess")} icon={<ChevronUp size={16} color={D.text} />} onPress={onCollapse} /> : null}
        {FEATURES.musicPlaylists ? <Pill label={t("screens:music.musicPlayer.showList")} onPress={() => router.push({ pathname: "/music/list", params: { type: sessionType } })} /> : null}
      </View>
    </Animated.View>
  );
}
