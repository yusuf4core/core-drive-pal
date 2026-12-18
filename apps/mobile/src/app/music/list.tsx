import { t as tx } from "@/lib/i18n";
import { PROVIDER_LABELS, SESSION_TYPES, SESSION_TYPE_LABELS, isPlaceholderLink, playlistLink, type MusicProvider, type Playlist, type SessionType } from "@4core/core/music";
import { playlistProvider, playlistRows, spotifyLinkLabel } from "@4core/core/music-player";
import { router, useLocalSearchParams } from "expo-router";
import { Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useMusicProblem } from "@/components/music/MusicPlayer";
import { useMusicPicks, useSaveMusicPick } from "@/data/progress";
import { FEATURES } from "@/lib/features";
import { canControl, startPlaylist, useMusic } from "@/lib/music";
import { Button, Card, space, Text, useColours } from "@/ui";

/** Off until every playlist has a real link (`FEATURES.musicPlaylists`): an old link to this sheet just closes it. */
export default function MusicListScreen() {
  useEffect(() => {
    if (!FEATURES.musicPlaylists && router.canGoBack()) router.back();
  }, []);
  return FEATURES.musicPlaylists ? <PlaylistList /> : null;
}

/** "Show list": today's 4Core playlist, and the one picked last time for this kind of session. */
function PlaylistList() {
  const c = useColours();
  const { type: raw } = useLocalSearchParams<{ type?: string }>();
  const type: SessionType = SESSION_TYPES.find((t) => t === raw) ?? "upper";
  const picks = useMusicPicks();
  const save = useSaveMusicPick();
  const music = useMusic();
  const problem = useMusicProblem();
  const [busy, setBusy] = useState<string | null>(null);
  const active = playlistProvider(music.active);
  const via: MusicProvider[] = active ? [active] : ["spotify", "apple-music"];

  const start = async (p: Playlist, provider: MusicProvider) => {
    setBusy(`${p.id}-${provider}`);
    save.mutate({ sessionType: type, provider, playlistId: p.id });
    const kind = await startPlaylist(p, provider);
    setBusy(null);
    problem(kind, provider);
    if (!kind && router.canGoBack()) router.back();
  };
  const label = (p: Playlist, provider: MusicProvider) => {
    const plays = provider === active && canControl(music) && !isPlaceholderLink(provider === "spotify" ? p.spotify : p.appleMusic);
    return plays ? tx("screens:music.list.play") : provider === "spotify" ? spotifyLinkLabel(true) : tx("screens:music.list.openIn", { value: PROVIDER_LABELS[provider] });
  };

  return (
    <SheetScreen title={tx("screens:music.list.n4corePlaylists")} subtitle={SESSION_TYPE_LABELS[type]}>
      {playlistRows(type, picks.data ?? []).map(({ playlist, label: why }, i) => (
        <Card key={playlist.id} style={{ gap: space.md, backgroundColor: c.surface2 }}>
          <View>
            <Text variant="caption" tone="muted">{why}</Text>
            <Text variant="subheading">{tx("screens:music.list.n4core", { name: playlist.name })}</Text>
            {/* Spotify's rules: a playlist played from here also links back to it. */}
            {active && label(playlist, active) === "Play" ? (
              <Pressable onPress={() => void Linking.openURL(playlistLink(playlist, active))} accessibilityRole="link" hitSlop={8} style={{ alignSelf: "flex-start", paddingVertical: space.xs }}>
                <Text variant="label" tone="accent">{active === "spotify" ? spotifyLinkLabel(true) : tx("screens:music.list.openIn", { value: PROVIDER_LABELS[active] })}</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {via.map((v) => {
              const primary = i === 0 && v === via[0];
              return <Button key={v} label={label(playlist, v)} icon={<Play size={16} color={primary ? c.onAccent : c.text} />} variant={primary ? "primary" : "secondary"} loading={busy === `${playlist.id}-${v}`} onPress={() => void start(playlist, v)} style={{ flexGrow: 1, ...(primary ? {} : { backgroundColor: c.surface }) }} />;
            })}
          </View>
        </Card>
      ))}
    </SheetScreen>
  );
}
