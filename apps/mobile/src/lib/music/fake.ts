// A pretend player for the simulator, where Spotify and Apple Music do not run. Development only, switched on with
// EXPO_PUBLIC_FAKE_MUSIC: "1" works as Premium would, "free" as a free account, "no-device" with nothing open,
// "not-invited" as an account Spotify does not allow yet.
import { t } from "@/lib/i18n";
import { Image } from "react-native";
import { MusicProblem, type MusicPlayer } from "./types";

const ART = Image.resolveAssetSource(require("../../../assets/images/icon.png"))?.uri ?? null;
const TRACKS = [
  { get title() { return t("screens:music.fake.warmUp"); }, get artist() { return t("screens:music.fake.testArtist"); } },
  { get title() { return t("screens:music.fake.aVeryLongTrackName"); }, get artist() { return t("screens:music.fake.testArtistAnotherTestArtist"); } },
  { get title() { return t("screens:music.fake.lastRep"); }, get artist() { return t("screens:music.fake.sampleBand"); } },
];

export function fakePlayer(mode: string): MusicPlayer {
  let connected = false;
  let at = 0;
  let isPlaying = true;
  let list: string | null = null;
  const command = async (change: () => void) => {
    await new Promise((r) => setTimeout(r, 250));
    if (mode === "free") throw new MusicProblem("premium");
    if (mode === "no-device") throw new MusicProblem("no-device");
    change();
  };
  return {
    isConnected: async () => connected,
    connect: async () => (connected = true),
    checkAccount: async () => {
      if (mode === "not-invited") throw new MusicProblem("not-invited");
    },
    disconnect: async () => void (connected = false),
    nowPlaying: async () => (mode === "no-device" ? null : { ...TRACKS[at]!, ...(list ? { artist: t("screens:music.fake.n4core", { list }) } : {}), artworkUrl: ART, isPlaying, link: `https://open.spotify.com/search/${encodeURIComponent(TRACKS[at]!.title)}`, blocked: [] }),
    play: () => command(() => void (isPlaying = true)),
    pause: () => command(() => void (isPlaying = false)),
    next: () => command(() => void (at = (at + 1) % TRACKS.length)),
    previous: () => command(() => void (at = (at + TRACKS.length - 1) % TRACKS.length)),
    playPlaylist: async (p) => {
      await command(() => {
        list = p.name;
        at = 0;
        isPlaying = true;
      });
      return true;
    },
  };
}
