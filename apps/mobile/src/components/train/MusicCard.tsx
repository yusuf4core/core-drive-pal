// The music card in the logger: 4Core's playlist for this session type, opened in Spotify or Apple Music, and Open
// for other listening apps on the phone. Remembers only which playlist was picked per session type. Never reads
// listening history, and has no playback controls yet.
import { OTHER_APPS, SESSION_TYPE_LABELS, playlistLink, sessionTypeForWorkout, suggestPlaylists, type MusicProvider, type Playlist } from "@4core/core/music";
import type { LiveWorkout } from "@4core/core/workout-session";
import { Music } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useMusicPicks, useSaveMusicPick } from "@/data/progress";
import { Card, Chip, radius, space, Text, useColours, useToast } from "@/ui";

export function MusicCard({ w }: { w: LiveWorkout }) {
  const c = useColours();
  const toast = useToast();
  const picks = useMusicPicks();
  const savePick = useSaveMusicPick();
  const type = sessionTypeForWorkout(w);
  const { suggested, others, remembered, provider } = suggestPlaylists(type, picks.data ?? []);
  const [chosen, setChosen] = useState<Playlist | null>(null);
  const playlist = chosen ?? suggested;
  const [installed, setInstalled] = useState<string[]>([]);

  // Open buttons only for apps the phone has (the schemes are listed in app.config.ts).
  useEffect(() => {
    let live = true;
    void Promise.all(OTHER_APPS.map(async (a) => ((await Linking.canOpenURL(a.scheme).catch(() => false)) ? a.id : null))).then((ids) => {
      if (live) setInstalled(ids.flatMap((x) => (x ? [x] : [])));
    });
    return () => {
      live = false;
    };
  }, []);

  const open = async (via: MusicProvider) => {
    savePick.mutate({ sessionType: type, provider: via, playlistId: playlist.id });
    try {
      await Linking.openURL(playlistLink(playlist, via));
    } catch {
      toast(`Could not open ${via === "spotify" ? "Spotify" : "Apple Music"}.`, "error");
    }
  };

  const ProviderButton = ({ via, label }: { via: MusicProvider; label: string }) => {
    const primary = provider ? provider === via : via === "spotify";
    return (
      <Pressable onPress={() => void open(via)} accessibilityRole="button" accessibilityLabel={`Open ${playlist.name} in ${label}`} style={({ pressed }) => ({ flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: space.md, backgroundColor: primary ? c.accent : c.surface2, opacity: pressed ? 0.8 : 1 })}>
        <Text variant="label" style={{ color: primary ? c.onAccent : c.text }} numberOfLines={1}>{`Open in ${label}`}</Text>
      </Pressable>
    );
  };

  return (
    <Card style={{ gap: space.md, padding: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <Music size={20} color={c.accentText} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="caption" tone="muted">{SESSION_TYPE_LABELS[type]}{remembered && !chosen ? ", your pick last time" : ""}</Text>
          <Text variant="subheading">4Core {playlist.name}</Text>
        </View>
      </View>
      {others.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {[suggested, ...others].map((p) => <Chip key={p.id} label={p.name} selected={p.id === playlist.id} onPress={() => setChosen(p)} />)}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <ProviderButton via="spotify" label="Spotify" />
        <ProviderButton via="apple-music" label="Apple Music" />
      </View>
      {installed.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {OTHER_APPS.filter((a) => installed.includes(a.id)).map((a) => (
            <Chip key={a.id} label={`Open ${a.label}`} onPress={() => void Linking.openURL(a.scheme).catch(() => toast(`Could not open ${a.label}.`, "error"))} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
