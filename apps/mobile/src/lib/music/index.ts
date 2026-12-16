// The music player's state: which audio app the member uses, whether it is connected and what is playing. The app is
// remembered on this phone. Nothing about what the member listens to is saved or sent anywhere.
import { AUDIO_APPS, SPOTIFY_STORE, toggledNowPlaying, audioApp, capabilityOf, isAudioAppId, playlistProvider, type AudioAppId, type MusicProblemKind, type NowPlaying } from "@4core/core/music-player";
import { playlistLink, type MusicProvider, type Playlist } from "@4core/core/music";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState, Linking, Platform } from "react-native";
import { services } from "@/lib/env";
import { FEATURES } from "@/lib/features";
import { appleMusic } from "./apple-music";
import { fakePlayer } from "./fake";
import { spotify } from "./spotify";
import { MusicProblem, type MusicPlayer } from "./types";

const PLAYERS: Partial<Record<AudioAppId, MusicPlayer>> = services.fakeMusic
  ? { spotify: fakePlayer(services.fakeMusic), "apple-music": fakePlayer(services.fakeMusic) }
  : { spotify, "apple-music": appleMusic };

/** What an app can do here, whoever is signed in to it. */
export const capability = (id: AudioAppId) => (services.fakeMusic && PLAYERS[id] ? "control" : capabilityOf(id, { spotifyClientId: services.spotifyClientId, appleMusicKit: FEATURES.appleMusicKit }));
const playerFor = (id: AudioAppId | null) => (id && capability(id) === "control" ? (PLAYERS[id] ?? null) : null);

type State = {
  uid: string | null;
  active: AudioAppId | null;
  connected: boolean;
  /** A free account, which Spotify lets nobody control. Only Open is offered. */
  free: boolean;
  /** Spotify does not let this account use 4Core yet. Only Open is offered. */
  unavailable: boolean;
  now: NowPlaying | null;
};

const EMPTY: State = { uid: null, active: null, connected: false, free: false, unavailable: false, now: null };
const KEY = (uid: string) => `fourcore-audio-app:${uid}`;
let state = EMPTY;
const listeners = new Set<() => void>();

function set(change: Partial<State>) {
  state = { ...state, ...change };
  for (const l of listeners) l();
}

function remember() {
  if (state.uid) void AsyncStorage.setItem(KEY(state.uid), JSON.stringify({ active: state.active, free: state.free, unavailable: state.unavailable })).catch(() => undefined);
}

/** Loads the member's audio app. On sign-out, their Spotify sign-in leaves the phone with them. */
export async function loadMusic(uid: string | null): Promise<void> {
  if (uid === state.uid) return;
  const leaving = state.uid !== null;
  state = { ...EMPTY, uid };
  set({});
  if (leaving) await PLAYERS.spotify?.disconnect().catch(() => undefined);
  if (!uid) return;
  try {
    const raw = await AsyncStorage.getItem(KEY(uid));
    const saved = raw ? (JSON.parse(raw) as { active?: unknown; free?: unknown; unavailable?: unknown }) : {};
    if (state.uid !== uid || !isAudioAppId(saved.active)) return;
    const active = saved.active;
    const connected = (await playerFor(active)?.isConnected()) ?? false;
    if (state.uid === uid && state.active === null) set({ active, free: saved.free === true, unavailable: saved.unavailable === true, connected });
  } catch {
    // The member picks again.
  }
}

export const useMusic = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => state);

/** Whether the panel can play, pause and skip right now. */
export const canControl = (s: Pick<State, "active" | "connected" | "free" | "unavailable">) => s.connected && !s.free && !s.unavailable && playerFor(s.active) !== null;
/** Whether the app could be controlled, once the member connects it. */
export const canConnect = (s: Pick<State, "active" | "connected" | "free" | "unavailable">) => !s.connected && !s.free && !s.unavailable && playerFor(s.active) !== null;

const kindOf = (e: unknown): MusicProblemKind => (e instanceof MusicProblem ? e.kind : "refused");

/** Notes what a problem means for the state, and opens the app when that is what puts it right. */
function handle(kind: MusicProblemKind): MusicProblemKind {
  if (kind === "premium") {
    set({ free: true });
    remember();
  }
  if (kind === "not-invited") {
    set({ unavailable: true, connected: false, now: null });
    remember();
    // Choosing the app again signs in afresh, for when they have been let in.
    if (state.active) void PLAYERS[state.active]?.disconnect().catch(() => undefined);
  }
  if (kind === "signed-out") set({ connected: false, now: null });
  if (kind === "no-device" && state.active) void openApp(state.active);
  return kind;
}

/** Makes an app the active one, connecting it if it can be controlled. Returns what went wrong, if anything. */
export async function chooseApp(id: AudioAppId): Promise<MusicProblemKind | null> {
  const player = playerFor(id);
  set({ active: id, free: false, unavailable: false, now: null, connected: false });
  remember();
  if (!player) return null;
  try {
    const connected = (await player.isConnected()) || (await player.connect());
    if (state.active !== id) return null;
    set({ connected });
    if (connected) {
      await player.checkAccount?.().catch((e) => {
        // Only what is about the account matters here: the rest comes up again when a control is used.
        if (["premium", "not-invited", "signed-out"].includes(kindOf(e))) throw e;
      });
      if (state.active !== id) return null;
      await refreshNow();
    }
    return null;
  } catch (e) {
    return state.active === id ? handle(kindOf(e)) : null;
  }
}

export async function disconnectApp(id: AudioAppId): Promise<void> {
  await PLAYERS[id]?.disconnect().catch(() => undefined);
  if (state.active === id) set({ connected: false, now: null });
}

/** Asks what is playing. Quiet when it fails: the last answer stays up. */
export async function refreshNow(): Promise<void> {
  const id = state.active;
  const player = playerFor(id);
  if (!player || !state.connected) return;
  try {
    const now = await player.nowPlaying();
    if (state.active === id) set({ now });
  } catch (e) {
    const kind = kindOf(e);
    if ((kind === "signed-out" || kind === "not-invited") && state.active === id) handle(kind);
  }
}

export type Command = "play" | "pause" | "next" | "previous";

export async function command(what: Command): Promise<MusicProblemKind | null> {
  const id = state.active;
  const player = playerFor(id);
  if (!player) return null;
  const before = state.now;
  // The button answers at once, and goes back if the app says no.
  if (before && (what === "play" || what === "pause")) set({ now: toggledNowPlaying(before, what === "play") });
  try {
    await player[what]();
    // Spotify takes a moment to know its own new track.
    setTimeout(() => void refreshNow(), services.fakeMusic ? 0 : 500);
    return null;
  } catch (e) {
    if (state.active === id) set({ now: before });
    return handle(kindOf(e));
  }
}

/** Plays a 4Core playlist here when it can, else opens it in the app. */
export async function startPlaylist(playlist: Playlist, via: MusicProvider): Promise<MusicProblemKind | null> {
  if (state.active === via && canControl(state)) {
    try {
      if (await playerFor(via)!.playPlaylist(playlist)) {
        setTimeout(() => void refreshNow(), services.fakeMusic ? 0 : 700);
        return null;
      }
    } catch (e) {
      const kind = handle(kindOf(e));
      // Nothing went wrong that opening the playlist there does not put right.
      if (kind !== "not-invited") return kind;
    }
  }
  if (state.active === null) {
    set({ active: via });
    remember();
  }
  return (await Linking.openURL(playlistLink(playlist, via)).then(() => true, () => false)) ? null : "refused";
}

const WEB: Partial<Record<AudioAppId, string>> = { spotify: "https://open.spotify.com", "apple-music": "https://music.apple.com" };

/** Opens an audio app. False when it is not there. */
/** OPEN SPOTIFY: what is playing, in the app it came from, or the app itself when there is no link. */
export async function openNowPlaying(id: AudioAppId, link: string | null): Promise<boolean> {
  if (link && (await Linking.openURL(link).then(() => true, () => false))) return true;
  return openApp(id);
}

/** Get Spotify Free: the store, where Spotify asks a link back to go when its app is not on the phone. */
export async function openSpotifyStore(): Promise<boolean> {
  return Linking.openURL(Platform.OS === "android" ? SPOTIFY_STORE.android : SPOTIFY_STORE.ios).then(() => true, () => false);
}

export async function openApp(id: AudioAppId): Promise<boolean> {
  for (const url of [audioApp(id).scheme, WEB[id]]) {
    if (url && (await Linking.openURL(url).then(() => true, () => false))) return true;
  }
  return false;
}

/** The audio apps on this phone. Their schemes are listed in app.config.ts. */
export function useInstalledApps(): AudioAppId[] | null {
  const [ids, setIds] = useState<AudioAppId[] | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all(AUDIO_APPS.map(async (a) => ((services.fakeMusic && PLAYERS[a.id]) || (await Linking.canOpenURL(a.scheme).catch(() => false)) ? a.id : null))).then((found) => {
      if (live) setIds(found.flatMap((x) => x ?? []));
    });
    return () => {
      live = false;
    };
  }, []);
  return ids;
}

/** Keeps what is playing up to date while the panel is open and the app is on screen. */
export function useNowPlayingPolling(on: boolean) {
  const { active, connected } = useMusic();
  useEffect(() => {
    if (!on || !connected) return;
    const tick = () => {
      if (AppState.currentState === "active") void refreshNow();
    };
    tick();
    const timer = setInterval(tick, 5000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [on, active, connected]);
}

export { playlistProvider };
