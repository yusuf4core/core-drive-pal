import { describe, expect, test } from "bun:test";
import { PLAYLISTS } from "../src/music.ts";
import {
  AUDIO_APPS, AUDIO_APPS_SETTLE_MS, acceptsAppChoice, SPOTIFY_REDIRECT, SPOTIFY_SCOPES, audioApp, base64Url, capabilityLine, capabilityOf, isAudioAppId, playableId, playlistProvider, playlistRows, problemText,
  SPOTIFY_STORE, toggledNowPlaying, spotifyAuthorizeUrl, spotifyBlocked, spotifyCallbackCode, spotifyLinkLabel, spotifyLink, spotifyExpired, spotifyNowPlaying, spotifyProblem, spotifyRefreshBody, spotifySignInLost, spotifyTokenBody, spotifyTokens,
} from "../src/music-player.ts";

describe("choosing an audio app", () => {
  const opened = 1_000_000;
  test("ignores a tap that lands as the sheet opens, such as the second tap of a double tap on the music bar", () => {
    expect(AUDIO_APPS_SETTLE_MS).toBe(500);
    expect(acceptsAppChoice(opened, opened)).toBe(false);
    expect(acceptsAppChoice(opened, opened + 120)).toBe(false);
    expect(acceptsAppChoice(opened, opened + 300)).toBe(false);
    expect(acceptsAppChoice(opened, opened + 499)).toBe(false);
  });
  test("takes a tap once the sheet has settled, and never stays locked after the clock goes back", () => {
    expect(acceptsAppChoice(opened, opened + 500)).toBe(true);
    expect(acceptsAppChoice(opened, opened + 60_000)).toBe(true);
    expect(acceptsAppChoice(opened, opened - 5 * 60_000)).toBe(true);
  });
});

describe("audio apps", () => {
  test("only what is set up can be controlled", () => {
    const off = { spotifyClientId: "", appleMusicKit: false };
    for (const a of AUDIO_APPS) expect(capabilityOf(a.id, off)).toBe("open");
    const on = { spotifyClientId: "abc", appleMusicKit: true };
    expect(AUDIO_APPS.filter((a) => capabilityOf(a.id, on) === "control").map((a) => a.id)).toEqual(["spotify", "apple-music"]);
  });
  test("Android media sessions plug in to any app", () => {
    expect(capabilityOf("audible", { spotifyClientId: "", appleMusicKit: false, mediaSessions: ["audible"] })).toBe("control");
  });
  test("says what each can do", () => {
    expect(capabilityLine("audible", { capability: "open", installed: true })).toBe("Opens the app");
    expect(capabilityLine("audible", { capability: "open", installed: false })).toBe("Not on this phone");
    expect(capabilityLine("spotify", { capability: "control", installed: true })).toContain("Premium");
    expect(capabilityLine("spotify", { capability: "control", installed: true, free: true })).toContain("Opens the app");
    expect(capabilityLine("apple-music", { capability: "control", installed: true })).toBe("Play, pause and skip here");
  });
  test("ids", () => {
    expect(isAudioAppId("spotify")).toBe(true);
    expect(isAudioAppId("tidal")).toBe(false);
    expect(audioApp("amazon-music").label).toBe("Amazon Music");
    expect(playlistProvider("audible")).toBe(null);
    expect(playlistProvider("spotify")).toBe("spotify");
  });
});

describe("show list", () => {
  test("today’s comes first, then the remembered one", () => {
    expect(playlistRows("upper", []).map((r) => [r.playlist.id, r.label])).toEqual([["upper", "Today’s playlist"], ["heavy", "Also suits this session"]]);
    expect(playlistRows("upper", [{ sessionType: "upper", provider: "spotify", playlistId: "heavy" }]).map((r) => [r.playlist.id, r.label])).toEqual([["upper", "Today’s playlist"], ["heavy", "Your pick last time"]]);
  });
  test("never lists one twice", () => {
    const rows = playlistRows("upper", [{ sessionType: "upper", provider: "spotify", playlistId: "upper" }]);
    expect(rows.map((r) => r.playlist.id)).toEqual(["upper", "heavy"]);
    expect(rows[0].label).toContain("last time");
  });
  test("playable ids, and none for placeholders", () => {
    expect(playableId(PLAYLISTS[0], "spotify")).toBe(null);
    const p = { ...PLAYLISTS[0], spotify: "https://open.spotify.com/playlist/37i9dQZF1DX?si=1", appleMusic: "https://music.apple.com/gb/playlist/leg-day/pl.u-abc123" };
    expect(playableId(p, "spotify")).toBe("spotify:playlist:37i9dQZF1DX");
    expect(playableId(p, "apple-music")).toBe("pl.u-abc123");
  });
});

describe("Spotify sign-in", () => {
  test("the authorise link", () => {
    const u = new URL(spotifyAuthorizeUrl({ clientId: "cid", challenge: "ch", state: "st" }));
    expect(Object.fromEntries(u.searchParams)).toEqual({ client_id: "cid", response_type: "code", redirect_uri: "fourcore://spotify-callback", state: "st", scope: "user-read-playback-state user-modify-playback-state", code_challenge_method: "S256", code_challenge: "ch", show_dialog: "true" });
  });
  test("asks for exactly these scopes, and nothing else", () => {
    // What 4Core told Spotify it would ask for. Changing the list needs the owner's say, not just a new test.
    const agreed = ["user-modify-playback-state", "user-read-playback-state"];
    expect([...SPOTIFY_SCOPES].sort()).toEqual(agreed);
    const asked = new URL(spotifyAuthorizeUrl({ clientId: "c", challenge: "h", state: "s" })).searchParams.get("scope");
    expect(asked.split(" ").sort()).toEqual(agreed);
  });
  test("takes the code only from its own answer", () => {
    expect(spotifyCallbackCode(`${SPOTIFY_REDIRECT}?code=a%20b&state=s`, "s")).toBe("a b");
    expect(spotifyCallbackCode(`${SPOTIFY_REDIRECT}?code=a&state=x`, "s")).toBe(null);
    expect(spotifyCallbackCode(`${SPOTIFY_REDIRECT}?error=access_denied&state=s`, "s")).toBe(null);
    expect(spotifyCallbackCode("fourcore://spotify-callback-evil?code=a&state=s", "s")).toBe(null);
    expect(spotifyCallbackCode(`${SPOTIFY_REDIRECT}?code=%&state=s`, "s")).toBe(null);
    expect(spotifyCallbackCode(`${SPOTIFY_REDIRECT}?code=a&state=`, "")).toBe(null);
  });
  test("never sends a secret", () => {
    const body = spotifyTokenBody({ clientId: "c", code: "x", verifier: "v" });
    expect(body).toContain("redirect_uri=fourcore%3A%2F%2Fspotify-callback");
    expect(body + spotifyRefreshBody({ clientId: "c", refreshToken: "r" })).not.toContain("secret");
  });
  test("base64url", () => expect(base64Url("a+b/c==")).toBe("a-b_c"));
  test("keeps the old refresh token when none comes back", () => {
    expect(spotifyTokens({ access_token: "a", expires_in: 10 }, 1000, "old")).toEqual({ accessToken: "a", refreshToken: "old", expiresAt: 11000 });
    expect(spotifyTokens({ access_token: "a", refresh_token: "new", expires_in: 10 }, 0, "old").refreshToken).toBe("new");
    expect(spotifyTokens({ access_token: "a" }, 0)).toBe(null);
    expect(spotifyTokens(null, 0)).toBe(null);
  });
  test("refreshes a minute early", () => {
    expect(spotifyExpired({ expiresAt: 100_000 }, 39_000)).toBe(false);
    expect(spotifyExpired({ expiresAt: 100_000 }, 40_000)).toBe(true);
  });
  test("only a dead sign-in signs out", () => {
    expect(spotifySignInLost(400, { error: "invalid_grant" })).toBe(true);
    expect(spotifySignInLost(500, { error: "invalid_grant" })).toBe(false);
    expect(spotifySignInLost(429, null)).toBe(false);
  });
});

describe("Spotify player", () => {
  test("a track", () => {
    expect(spotifyNowPlaying({ is_playing: true, item: { name: "Song", external_urls: { spotify: "https://open.spotify.com/track/1" }, artists: [{ name: "A" }, { name: "B" }], album: { images: [{ url: "l", width: 640 }, { url: "m", width: 300 }, { url: "s", width: 64 }] } } })).toEqual({ title: "Song", artist: "A, B", artworkUrl: "m", isPlaying: true, link: "https://open.spotify.com/track/1", blocked: [] });
  });
  test("controls Spotify will not do are blocked", () => {
    expect(spotifyBlocked({ actions: { disallows: { resuming: true, skipping_prev: true, pausing: false } } })).toEqual(["play", "previous"]);
    expect(spotifyBlocked({ actions: { disallows: { skipping_next: true, pausing: true } } })).toEqual(["pause", "next"]);
    expect(spotifyBlocked({ actions: {} })).toEqual([]);
    expect(spotifyBlocked(null)).toEqual([]);
    expect(spotifyNowPlaying({ is_playing: true, actions: { disallows: { skipping_next: true } }, item: { name: "S" } })?.blocked).toEqual(["next"]);
  });
  test("play and pause answer at once without the old restrictions", () => {
    const playing = { title: "S", artist: "A", artworkUrl: null, isPlaying: true, link: null, blocked: ["play", "next"] };
    expect(toggledNowPlaying(playing, false)).toEqual({ ...playing, isPlaying: false, blocked: ["next"] });
    expect(toggledNowPlaying({ ...playing, isPlaying: false, blocked: ["pause"] }, true).blocked).toEqual([]);
  });
  test("links back in Spotify's approved words", () => {
    expect(spotifyLinkLabel(true)).toBe("OPEN SPOTIFY");
    expect(spotifyLinkLabel(false)).toBe("GET SPOTIFY FREE");
    expect(SPOTIFY_STORE.ios).toMatch(/^https:\/\/apps\.apple\.com\/app\/id324684580$/);
    expect(SPOTIFY_STORE.android).toContain("id=com.spotify.music");
  });
  test("links back only to Spotify", () => {
    expect(spotifyLink("https://open.spotify.com/episode/2")).toBe("https://open.spotify.com/episode/2");
    expect(spotifyLink("https://evil.example/open.spotify.com/")).toBe(null);
    expect(spotifyLink("http://open.spotify.com/track/1")).toBe(null);
    expect(spotifyLink(undefined)).toBe(null);
  });
  test("a podcast, an advert and nothing", () => {
    expect(spotifyNowPlaying({ item: { name: "Ep", show: { name: "Show" }, images: [{ url: "i", width: 64 }] } })).toEqual({ title: "Ep", artist: "Show", artworkUrl: "i", isPlaying: false, link: null, blocked: [] });
    expect(spotifyNowPlaying({ is_playing: true, item: null })).toBe(null);
    expect(spotifyNowPlaying(null)).toBe(null);
  });
  test("an account that is not on the allowlist", () => {
    const said = "Check settings on https://developer.spotify.com/dashboard, the user may not be registered.";
    expect(spotifyProblem(403, said)).toBe("not-invited");
    expect(spotifyProblem(403, { error: { status: 403, message: said } })).toBe("not-invited");
    expect(spotifyProblem(403, { error: { message: "Insufficient client scope" } })).toBe("refused");
    expect(spotifyProblem(403, null)).toBe("refused");
    expect(problemText("not-invited", "Spotify")).toBe("Spotify isn’t available for your account yet");
    expect(capabilityLine("spotify", { capability: "control", installed: true, unavailable: true })).toBe("Spotify isn’t available for your account yet");
  });
  test("what went wrong", () => {
    expect(spotifyProblem(403, { error: { reason: "PREMIUM_REQUIRED" } })).toBe("premium");
    expect(spotifyProblem(403, { error: { message: "User not registered in the Developer Dashboard" } })).toBe("not-invited");
    expect(spotifyProblem(403, { error: { message: "Player command failed: Restriction violated" } })).toBe("refused");
    expect(spotifyProblem(404, { error: { reason: "NO_ACTIVE_DEVICE" } })).toBe("no-device");
    expect(spotifyProblem(401, null)).toBe("signed-out");
    expect(spotifyProblem(429, null)).toBe("busy");
    expect(spotifyProblem(502, null)).toBe("busy");
  });
  test("every problem has words", () => {
    for (const k of ["premium", "no-device", "signed-out", "not-invited", "busy", "offline", "refused"]) expect(problemText(k, "Spotify").length).toBeGreaterThan(5);
  });
});
