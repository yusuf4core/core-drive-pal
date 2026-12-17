// Spotify through its Web API, signed in with PKCE. The tokens stay in this phone's secure store: they never go to
// 4Core's server, and there is no client secret. The rules are in packages/core/src/music-player.ts.
import { t as tx } from "@/lib/i18n";
import { SPOTIFY_REDIRECT, base64Url, playableId, spotifyAuthorizeUrl, spotifyCallbackCode, spotifyExpired, spotifyNowPlaying, spotifyProblem, spotifyRefreshBody, spotifySignInLost, spotifyTokenBody, spotifyTokens, type SpotifyTokens } from "@4core/core/music-player";
import { CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync, getRandomBytes } from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { services } from "@/lib/env";
import { secureStorage } from "@/lib/secure-storage";
import { MusicProblem, type MusicPlayer } from "./types";

const API = "https://api.spotify.com/v1/me";
const TOKEN = "https://accounts.spotify.com/api/token";
const KEY = "fourcore.spotify";

const randomText = (bytes: number) => Array.from(getRandomBytes(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new MusicProblem("offline");
  }
}

const json = (r: Response): Promise<unknown> => r.json().catch(() => null);

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text || null;
  }
}

const askForTokens = (body: string) => send(TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });

async function saved(): Promise<SpotifyTokens | null> {
  const raw = await secureStorage.getItem(KEY).catch(() => null);
  try {
    return raw ? (JSON.parse(raw) as SpotifyTokens) : null;
  } catch {
    return null;
  }
}

const keep = (t: SpotifyTokens) => secureStorage.setItem(KEY, JSON.stringify(t));
const forget = () => secureStorage.removeItem(KEY);

// One refresh at a time: Spotify may replace the refresh token, so two at once could lose the good one.
let refreshing: Promise<string> | null = null;

async function refresh(old: SpotifyTokens): Promise<string> {
  const r = await askForTokens(spotifyRefreshBody({ clientId: services.spotifyClientId, refreshToken: old.refreshToken }));
  const body = await json(r);
  const next = r.ok ? spotifyTokens(body, Date.now(), old.refreshToken) : null;
  if (next) {
    await keep(next);
    return next.accessToken;
  }
  if (spotifySignInLost(r.status, body)) {
    await forget();
    throw new MusicProblem("signed-out");
  }
  throw new MusicProblem("busy");
}

async function accessToken(force = false): Promise<string> {
  if (refreshing) return refreshing;
  const t = await saved();
  if (!t) throw new MusicProblem("signed-out");
  if (!force && !spotifyExpired(t, Date.now())) return t.accessToken;
  refreshing ??= refresh(t).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Spotify asks for a pause after too many calls. Until then nothing is sent. */
let quietUntil = 0;

async function call(method: "GET" | "PUT" | "POST", path: string, body?: object): Promise<unknown> {
  if (Date.now() < quietUntil) throw new MusicProblem("busy");
  const go = (token: string) => send(`${API}${path}`, { method, headers: { Authorization: tx("screens:music.spotify.bearer", { token }), ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  let r = await go(await accessToken());
  if (r.status === 401) r = await go(await accessToken(true));
  if (r.status === 204) return null;
  // Not always JSON: an account that is not on the allowlist gets a line of text.
  const answer = parsed(await r.text().catch(() => ""));
  if (r.ok) return answer;
  if (r.status === 429) quietUntil = Date.now() + Math.min(Number(r.headers.get("Retry-After") ?? 5) || 5, 120) * 1000;
  throw new MusicProblem(spotifyProblem(r.status, answer));
}

export const spotify: MusicPlayer = {
  isConnected: async () => (await saved()) !== null,

  async connect() {
    const verifier = randomText(48);
    const state = randomText(16);
    const challenge = base64Url(await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier, { encoding: CryptoEncoding.BASE64 }));
    const result = await WebBrowser.openAuthSessionAsync(spotifyAuthorizeUrl({ clientId: services.spotifyClientId, challenge, state }), SPOTIFY_REDIRECT);
    if (result.type !== "success") return false;
    const code = spotifyCallbackCode(result.url, state);
    if (!code) return false;
    const r = await askForTokens(spotifyTokenBody({ clientId: services.spotifyClientId, code, verifier }));
    const tokens = r.ok ? spotifyTokens(await json(r), Date.now()) : null;
    if (!tokens) throw new MusicProblem("refused");
    await keep(tokens);
    return true;
  },

  // Asks what is playing, within the scopes: an account Spotify has not let in is refused here. Premium is not known
  // until a control is used (403 PREMIUM_REQUIRED).
  async checkAccount() {
    await call("GET", "/player");
  },

  disconnect: forget,

  nowPlaying: async () => spotifyNowPlaying(await call("GET", "/player?additional_types=track,episode")),
  play: async () => void (await call("PUT", "/player/play")),
  pause: async () => void (await call("PUT", "/player/pause")),
  next: async () => void (await call("POST", "/player/next")),
  previous: async () => void (await call("POST", "/player/previous")),

  async playPlaylist(playlist) {
    const uri = playableId(playlist, "spotify");
    if (!uri) return false;
    await call("PUT", "/player/play", { context_uri: uri });
    return true;
  },
};
