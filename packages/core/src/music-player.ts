// The music player in the workout logger: which apps it knows and what each can do, the playlists it offers, Spotify's
// link back (OPEN SPOTIFY), and what Android's media sessions report. The app does the talking; nothing here touches
// the network. There is no Spotify Web API: Spotify only opens, and on Android it is controlled like any other app.
import { t as tx } from "./i18n.ts";
import { PLAYLISTS, isPlaceholderLink, suggestPlaylists, type MusicPick, type MusicProvider, type Playlist, type SessionType } from "./music.ts";

export const AUDIO_APPS = [
  { id: "spotify", get label() { return tx("train:musicPlayer.spotify"); }, scheme: "spotify://", android: ["com.spotify.music"] },
  { id: "apple-music", get label() { return tx("train:musicPlayer.appleMusic"); }, scheme: "music://", android: ["com.apple.android.music"] },
  { id: "audible", get label() { return tx("train:musicPlayer.audible"); }, scheme: "audible://", android: ["com.audible.application"] },
  { id: "amazon-music", get label() { return tx("train:musicPlayer.amazonMusic"); }, scheme: "amznmp3://", android: ["com.amazon.mp3"] },
  { id: "youtube-music", get label() { return tx("train:musicPlayer.youtubeMusic"); }, scheme: "youtubemusic://", android: ["com.google.android.apps.youtube.music"] },
] as const;
export type AudioAppId = (typeof AUDIO_APPS)[number]["id"];

export const audioApp = (id: AudioAppId) => AUDIO_APPS.find((a) => a.id === id)!;
export const isAudioAppId = (x: unknown): x is AudioAppId => AUDIO_APPS.some((a) => a.id === x);
/** Only these two have 4Core playlists. */
export const playlistProvider = (id: AudioAppId | null): MusicProvider | null => (id === "spotify" || id === "apple-music" ? id : null);

/**
 * How long the Audio apps sheet ignores taps on its app rows after it opens, in ms. A fast second tap on the music bar
 * (a double tap is two taps under about 300 ms apart) can land on a row while the sheet is still rising, and choose an
 * app the member never meant to. Longer than that, and about as long as the sheet takes to open.
 */
export const AUDIO_APPS_SETTLE_MS = 500;

/** Whether a tap on an app row counts: the sheet opened at `openedAt` and has settled. A clock set back never locks it. */
export function acceptsAppChoice(openedAt: number, now: number): boolean {
  const since = now - openedAt;
  return since < 0 || since >= AUDIO_APPS_SETTLE_MS;
}

/** "control" plays, pauses and skips from 4Core. "open" only opens the app. */
export type Capability = "control" | "open";
export type CapabilityInput = {
  /** Apple Music through MusicKit, on iPhone. */
  appleMusicKit: boolean;
  /** Android media sessions, once the member has given notification access: the apps they can reach. */
  mediaSessions?: readonly AudioAppId[];
};

export function capabilityOf(id: AudioAppId, on: CapabilityInput): Capability {
  if (on.mediaSessions?.includes(id)) return "control";
  if (id === "apple-music") return on.appleMusicKit ? "control" : "open";
  return "open";
}

/** What an app can do, as the chooser says it. */
export function capabilityLine(id: AudioAppId, o: { capability: Capability; installed: boolean }): string {
  if (!o.installed) return tx("train:musicPlayer.notOnThisPhone");
  return o.capability === "control" ? tx("train:musicPlayer.playPauseAndSkipHere2") : tx("train:musicPlayer.opensTheApp");
}

/**
 * The music chooser's footnote: what 4Core sees of the music. "control": an app can be controlled now, so 4Core shows
 * what is playing. "needs-access": Android could control them, but notification access is off, so 4Core sees nothing
 * yet. "open": 4Core only opens the app (an iPhone without MusicKit) and never sees what is playing.
 */
export type MusicReach = "control" | "needs-access" | "open";
export const audioAppsNote = (reach: MusicReach): string =>
  reach === "control" ? tx("screens:music.apps.n4coreShowsWhatIsPlaying") : reach === "needs-access" ? tx("screens:music.apps.showsOnceAccess") : tx("screens:music.apps.n4coreOpensTheApp");

/**
 * How far 4Core reaches into the music apps on this phone: `anyControl` (one can be controlled), `mediaControls`
 * (Android's controls are in this build), `hasAccess` (the member allowed notification access).
 */
export const musicReach = (o: { anyControl: boolean; mediaControls: boolean; hasAccess: boolean }): MusicReach =>
  !o.anyControl ? "open" : o.mediaControls && !o.hasAccess ? "needs-access" : "control";

/** Training > Music app, on Android: the controls, only as far as they go (the listed apps, once access is allowed). */
export const androidControlsLine = (hasAccess: boolean): string =>
  hasAccess ? tx("screens:settings.training.androidControlsOn") : tx("screens:settings.training.androidControls");

/**
 * The chooser's line when none of the listed apps is on this phone: every row is then dimmed, and this says why and
 * that music from any other app still plays. Null while the phone has not said, or when one of them is there.
 */
export const noAudioAppLine = (installed: readonly string[] | null): string | null =>
  installed !== null && !AUDIO_APPS.some((a) => installed.includes(a.id)) ? tx("screens:music.apps.noneOnThisPhone") : null;

/** The music card's way into the chooser: “Choose app” until one is chosen, then “Change app”. */
export const chooseAppLabel = (chosen: boolean): string => (chosen ? tx("screens:music.musicPlayer.changeApp") : tx("screens:music.musicPlayer.chooseApp"));

/** Training > Music app: a row whose app is not on this phone says so, as Audio apps does. Null when it is, or not known yet. */
export const musicAppRowNote = (installed: boolean | null): string | null => (installed === false ? tx("train:musicPlayer.notOnThisPhone") : null);

/**
 * The Android line on how to stop 4Core controlling music: only to a member who gave notification access. To anyone
 * else it would read as if they had.
 */
export const showTurnOffAccess = (o: { mediaControls: boolean; hasAccess: boolean }): boolean => o.mediaControls && o.hasAccess;

/** `link` opens the track or episode in the app it came from (OPEN SPOTIFY). Null when there is none. */
/** A control the card offers. */
export type PlayerControl = "play" | "pause" | "next" | "previous";

/** `blocked`: controls the app says it will not do for this track or account. The card greys them out. */
export type NowPlaying = { title: string; artist: string; artworkUrl: string | null; isPlaying: boolean; link: string | null; blocked: PlayerControl[] };

export type PlaylistRow = { playlist: Playlist; label: string };

/** "Show list": today's 4Core playlist, then the one remembered for this kind of session, then the rest for it. */
export function playlistRows(type: SessionType, picks: MusicPick[], all: readonly Playlist[] = PLAYLISTS): PlaylistRow[] {
  const { suggested: today } = suggestPlaylists(type, [], all);
  const { suggested, remembered, others } = suggestPlaylists(type, picks, all);
  const rows: PlaylistRow[] = [{ playlist: today, label: remembered && suggested.id === today.id ? tx("train:musicPlayer.todaySPlaylistAndYour") : tx("train:musicPlayer.todaySPlaylist") }];
  if (remembered && suggested.id !== today.id) rows.push({ playlist: suggested, label: tx("train:musicPlayer.yourPickLastTime") });
  for (const p of others) if (p.id !== today.id) rows.push({ playlist: p, label: tx("train:musicPlayer.alsoSuitsThisSession") });
  return rows;
}

/** What a player needs to start a playlist: Spotify's URI or Apple Music's id. Null while the link is a placeholder. */
export function playableId(p: Playlist, via: MusicProvider): string | null {
  const url = via === "spotify" ? p.spotify : p.appleMusic;
  if (isPlaceholderLink(url)) return null;
  if (via === "spotify") {
    const id = /open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/([A-Za-z0-9]+)/.exec(url)?.[1];
    return id ? `spotify:playlist:${id}` : null;
  }
  return /music\.apple\.com\/.*\/(pl\.[A-Za-z0-9._-]+)/.exec(url)?.[1] ?? null;
}

// ---------------------------------------------------------------- Spotify

/** Spotify's own wording for a link back: approved by its design guidelines, in its capitals. Get Spotify Free when
 * the app is not on the phone, which goes to the store. */
export const spotifyLinkLabel = (installed: boolean) => (installed ? tx("train:musicPlayer.openSpotify") : tx("train:musicPlayer.getSpotifyFree"));

/** Where Get Spotify Free goes. */
export const SPOTIFY_STORE = { ios: "https://apps.apple.com/app/id324684580", android: "https://play.google.com/store/apps/details?id=com.spotify.music" } as const;

/** The card straight after play or pause, before the app answers. Apps often refuse the action that matches the current
 * state (play while playing), so the old restrictions would grey out the button just pressed. */
export const toggledNowPlaying = (now: NowPlaying, playing: boolean): NowPlaying => ({ ...now, isPlaying: playing, blocked: now.blocked.filter((c) => c !== "play" && c !== "pause") });

// ---------------------------------------------------------------- Android media sessions

/** What modules/media-controls reports for an app's media session. */
export type MediaSessionInfo = { title?: string | null; artist?: string | null; album?: string | null; artworkUrl?: string | null; isPlaying?: boolean; canPlay?: boolean; canPause?: boolean; canNext?: boolean; canPrevious?: boolean };

/** The Android package names an audio app's media session comes from. */
export const androidPackages = (id: AudioAppId): readonly string[] => audioApp(id).android;

/** A media session as the card shows it. Null when nothing is loaded. Only file links are kept as artwork. */
export function mediaNowPlaying(info: MediaSessionInfo | null): NowPlaying | null {
  const title = info?.title?.trim();
  if (!info || !title) return null;
  const blocked: PlayerControl[] = [];
  if (info.canPlay === false) blocked.push("play");
  if (info.canPause === false) blocked.push("pause");
  if (info.canNext === false) blocked.push("next");
  if (info.canPrevious === false) blocked.push("previous");
  const art = typeof info.artworkUrl === "string" && info.artworkUrl.startsWith("file://") ? info.artworkUrl : null;
  return { title, artist: info.artist?.trim() || info.album?.trim() || "", artworkUrl: art, isPlaying: info.isPlaying === true, link: null, blocked };
}

/** Why a player could not do as asked. "signed-out": access was taken back (Settings), so connect again. "no-access":
 * the member went to Android settings and came back without turning access on. */
export type MusicProblemKind = "no-device" | "signed-out" | "no-access" | "busy" | "offline" | "refused";

/** What to tell the member. */
export function problemText(kind: MusicProblemKind, app: string): string {
  switch (kind) {
    case "no-device":
      return tx("train:musicPlayer.openingStartASongThen", { app });
    case "signed-out":
      return tx("train:musicPlayer.connectAgainToControlIt", { app });
    case "no-access":
      return tx("train:musicPlayer.accessStillOff", { app });
    case "busy":
      return tx("train:musicPlayer.isBusyTryAgainIn", { app });
    case "offline":
      return tx("train:musicPlayer.noConnectionTryAgainIn");
    case "refused":
      return tx("train:musicPlayer.couldNotDoThat", { app });
  }
}
