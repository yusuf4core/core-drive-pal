// Apple Music through MusicKit and the phone's own Music player. Behind FEATURES.appleMusicKit until MusicKit is
// switched on for the App ID. The native side is modules/apple-music.
import { playableId } from "@4core/core/music-player";
import { AppleMusic } from "../../../modules/apple-music";
import { MusicProblem, type MusicPlayer } from "./types";

function native() {
  if (!AppleMusic) throw new MusicProblem("refused");
  return AppleMusic;
}

const ask = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch {
    throw new MusicProblem("refused");
  }
};

export const appleMusic: MusicPlayer = {
  isConnected: async () => AppleMusic?.access() === "authorized",
  connect: async () => (await native().requestAccess()) === "authorized",
  // Access is the phone's to take back, in Settings.
  disconnect: async () => undefined,
  nowPlaying: async () => {
    const t = await ask(native().nowPlaying());
    return t ? { title: t.title, artist: t.artist, artworkUrl: t.artworkUrl ?? null, isPlaying: t.isPlaying, link: null, blocked: [] } : null;
  },
  play: () => ask(native().play()),
  pause: () => ask(native().pause()),
  next: () => ask(native().next()),
  previous: () => ask(native().previous()),
  async playPlaylist(playlist) {
    const id = playableId(playlist, "apple-music");
    if (!id) return false;
    await ask(native().playPlaylist(id));
    return true;
  },
};
