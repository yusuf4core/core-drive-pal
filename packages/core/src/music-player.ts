// The music player in the workout logger: which apps it knows and what each can do, the playlists it offers, and the
// Spotify rules (links, sign-in, what its answers mean). The app does the talking; nothing here touches the network.
import { t as tx } from "./i18n.ts";
import { PLAYLISTS, isPlaceholderLink, suggestPlaylists, type MusicPick, type MusicProvider, type Playlist, type SessionType } from "./music.ts";

export const AUDIO_APPS = [
  { id: "spotify", get label() { return tx("train:musicPlayer.spotify"); }, scheme: "spotify://" },
  { id: "apple-music", get label() { return tx("train:musicPlayer.appleMusic"); }, scheme: "music://" },
  { id: "audible", get label() { return tx("train:musicPlayer.audible"); }, scheme: "audible://" },
  { id: "amazon-music", get label() { return tx("train:musicPlayer.amazonMusic"); }, scheme: "amznmp3://" },
  { id: "youtube-music", get label() { return tx("train:musicPlayer.youtubeMusic"); }, scheme: "youtubemusic://" },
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
export type CapabilityInput = { spotifyClientId: string; appleMusicKit: boolean; /** Android media sessions, for the apps they can reach. */ mediaSessions?: readonly AudioAppId[] };

export function capabilityOf(id: AudioAppId, on: CapabilityInput): Capability {
  if (on.mediaSessions?.includes(id)) return "control";
  if (id === "spotify") return on.spotifyClientId.trim() ? "control" : "open";
  if (id === "apple-music") return on.appleMusicKit ? "control" : "open";
  return "open";
}

/** What an app can do, as the chooser says it. */
export function capabilityLine(id: AudioAppId, o: { capability: Capability; installed: boolean; free?: boolean; unavailable?: boolean }): string {
  if (!o.installed) return tx("train:musicPlayer.notOnThisPhone");
  if (o.unavailable) return unavailableText(audioApp(id).label);
  if (id === "spotify" && o.capability === "control") return o.free ? tx("train:musicPlayer.opensTheAppControlsNeed") : tx("train:musicPlayer.playPauseAndSkipHere");
  return o.capability === "control" ? tx("train:musicPlayer.playPauseAndSkipHere2") : tx("train:musicPlayer.opensTheApp");
}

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

export const SPOTIFY_REDIRECT = "fourcore://spotify-callback";
/**
 * Exactly what the member is asked for, and only what the music card uses: GET /me/player (what is playing) and the
 * controls, which also start a 4Core playlist by its link. No profile, email, playlists, library or streaming. Premium
 * shows up when a control is refused. A test fails if this changes.
 */
export const SPOTIFY_SCOPES = ["user-read-playback-state", "user-modify-playback-state"] as const;

const form = (fields: Record<string, string>) => Object.entries(fields).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");

/** Base64 as PKCE wants it: no padding, safe in a link. */
export const base64Url = (base64: string) => base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** show_dialog: the member always sees what 4Core asks for, even after agreeing once. */
export function spotifyAuthorizeUrl(o: { clientId: string; challenge: string; state: string }): string {
  return `https://accounts.spotify.com/authorize?${form({ client_id: o.clientId, response_type: "code", redirect_uri: SPOTIFY_REDIRECT, state: o.state, scope: SPOTIFY_SCOPES.join(" "), code_challenge_method: "S256", code_challenge: o.challenge, show_dialog: "true" })}`;
}

/** The sign-in code from the link Spotify sends back. Null if it was refused, or the link is not the one asked for. */
export function spotifyCallbackCode(url: string, state: string): string | null {
  if (url !== SPOTIFY_REDIRECT && !url.startsWith(`${SPOTIFY_REDIRECT}?`) && !url.startsWith(`${SPOTIFY_REDIRECT}/?`)) return null;
  const query = (url.split("?")[1] ?? "").split("#")[0]!;
  const got = new Map(query.split("&").map((pair) => {
    const [k = "", v = ""] = pair.split("=");
    try {
      return [k, decodeURIComponent(v)] as const;
    } catch {
      return [k, ""] as const;
    }
  }));
  if (!state || got.get("state") !== state || got.has("error")) return null;
  return got.get("code") || null;
}

export const spotifyTokenBody = (o: { clientId: string; code: string; verifier: string }) => form({ grant_type: "authorization_code", code: o.code, redirect_uri: SPOTIFY_REDIRECT, client_id: o.clientId, code_verifier: o.verifier });
export const spotifyRefreshBody = (o: { clientId: string; refreshToken: string }) => form({ grant_type: "refresh_token", refresh_token: o.refreshToken, client_id: o.clientId });

export type SpotifyTokens = { accessToken: string; refreshToken: string; expiresAt: number };

/** Spotify's answer to a sign-in or refresh. A refresh may leave the refresh token out: the old one still works. */
export function spotifyTokens(json: unknown, nowMs: number, oldRefresh?: string): SpotifyTokens | null {
  const j = (json ?? {}) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown };
  const refreshToken = typeof j.refresh_token === "string" && j.refresh_token ? j.refresh_token : oldRefresh;
  if (typeof j.access_token !== "string" || !j.access_token || !refreshToken) return null;
  return { accessToken: j.access_token, refreshToken, expiresAt: nowMs + (typeof j.expires_in === "number" ? j.expires_in : 3600) * 1000 };
}

/** A minute early, so a token never runs out on the way. */
export const spotifyExpired = (t: Pick<SpotifyTokens, "expiresAt">, nowMs: number) => nowMs >= t.expiresAt - 60_000;

/** A failed refresh only signs the member out when Spotify says the sign-in itself is no good. */
export const spotifySignInLost = (status: number, json: unknown) => (status === 400 || status === 401) && (json as { error?: unknown } | null)?.error === "invalid_grant";

/** A link back to Spotify, only ever to Spotify's own site. */
export const spotifyLink = (url: unknown): string | null => (typeof url === "string" && /^https:\/\/open\.spotify\.com\//.test(url) ? url : null);

/** Spotify's own wording for a link back: approved by its design guidelines, in its capitals. Get Spotify Free when
 * the app is not on the phone, which goes to the store. */
export const spotifyLinkLabel = (installed: boolean) => (installed ? tx("train:musicPlayer.openSpotify") : tx("train:musicPlayer.getSpotifyFree"));

/** Where Get Spotify Free goes. */
export const SPOTIFY_STORE = { ios: "https://apps.apple.com/app/id324684580", android: "https://play.google.com/store/apps/details?id=com.spotify.music" } as const;

const DISALLOWS: Record<string, PlayerControl> = { resuming: "play", pausing: "pause", skipping_next: "next", skipping_prev: "previous" };

/** Spotify's `actions.disallows`: what it will not do right now (a free account, an advert, the end of a queue). */
export function spotifyBlocked(json: unknown): PlayerControl[] {
  const d = (json as { actions?: { disallows?: Record<string, unknown> } } | null)?.actions?.disallows ?? {};
  return (["resuming", "pausing", "skipping_next", "skipping_prev"] as const).filter((k) => d[k] === true).map((k) => DISALLOWS[k]!);
}

/** The card straight after play or pause, before Spotify answers. Spotify always disallows the action that matches the
 * current state (resuming while playing), so the old restrictions would grey out the button just pressed. */
export const toggledNowPlaying = (now: NowPlaying, playing: boolean): NowPlaying => ({ ...now, isPlaying: playing, blocked: now.blocked.filter((c) => c !== "play" && c !== "pause") });

/** GET /v1/me/player. Null when nothing is playing, or Spotify does not say what (an advert). */
export function spotifyNowPlaying(json: unknown): NowPlaying | null {
  const j = (json ?? {}) as { is_playing?: boolean; item?: { name?: string; external_urls?: { spotify?: string }; artists?: Array<{ name?: string }>; show?: { name?: string; images?: Array<{ url?: string }> }; album?: { images?: Array<{ url?: string; width?: number | null }> }; images?: Array<{ url?: string; width?: number | null }> } | null };
  if (!j.item?.name) return null;
  const artist = j.item.artists?.map((a) => a.name).filter(Boolean).join(", ") || j.item.show?.name || "";
  // Largest first: the smallest that is still sharp at the size the panel shows.
  const images: Array<{ url?: string; width?: number | null }> = j.item.album?.images ?? j.item.images ?? j.item.show?.images ?? [];
  const art = images.filter((i) => (i.width ?? 0) >= 200).at(-1) ?? images[0];
  return { title: j.item.name, artist, artworkUrl: art?.url ?? null, isPlaying: j.is_playing === true, link: spotifyLink(j.item.external_urls?.spotify), blocked: spotifyBlocked(json) };
}

/** Why a player could not do as asked. */
export type MusicProblemKind = "premium" | "no-device" | "signed-out" | "not-invited" | "busy" | "offline" | "refused";

/** `json` is Spotify's answer, or its text when it is not JSON. */
export function spotifyProblem(status: number, json: unknown): MusicProblemKind {
  const e = ((json ?? {}) as { error?: { reason?: string; message?: string } | string }).error;
  const reason = typeof e === "object" ? (e.reason ?? "") : "";
  const message = typeof json === "string" ? json : typeof e === "object" ? (e.message ?? "") : "";
  if (status === 401) return "signed-out";
  if (status === 403 && (reason === "PREMIUM_REQUIRED" || /premium/i.test(message))) return "premium";
  // Until Spotify approves the app, only the people added in its dashboard can use it. Signing in works for anyone:
  // the first call after it is what says no, in plain text.
  if (status === 403 && /not (be )?registered|developer\.spotify\.com\/dashboard/i.test(message)) return "not-invited";
  if (status === 404) return "no-device";
  if (status === 429 || status >= 500) return "busy";
  return "refused";
}

/** A member who is not on Spotify's allowlist. Not an error: the app still opens. */
export const unavailableText = (app: string) => tx("train:musicPlayer.isnTAvailableForYour", { app });

/** What to tell the member. */
export function problemText(kind: MusicProblemKind, app: string): string {
  switch (kind) {
    case "premium":
      return tx("train:musicPlayer.controlsNeedPremiumYouCan", { app });
    case "no-device":
      return tx("train:musicPlayer.openingStartASongThen", { app });
    case "signed-out":
      return tx("train:musicPlayer.connectAgainToControlIt", { app });
    case "not-invited":
      return unavailableText(app);
    case "busy":
      return tx("train:musicPlayer.isBusyTryAgainIn", { app });
    case "offline":
      return tx("train:musicPlayer.noConnectionTryAgainIn");
    case "refused":
      return tx("train:musicPlayer.couldNotDoThat", { app });
  }
}
