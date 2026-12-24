import { describe, expect, test } from "bun:test";
import { PLAYLISTS } from "../src/music.ts";
import * as player from "../src/music-player.ts";
import {
  AUDIO_APPS, AUDIO_APPS_SETTLE_MS, acceptsAppChoice, androidPackages, audioApp, capabilityLine, capabilityOf, isAudioAppId, mediaNowPlaying, playableId, playlistProvider, playlistRows, problemText,
  SPOTIFY_STORE, toggledNowPlaying, spotifyLinkLabel,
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
  test("only Apple Music through MusicKit, or any app through Android media sessions, can be controlled", () => {
    const off = { appleMusicKit: false };
    for (const a of AUDIO_APPS) expect(capabilityOf(a.id, off)).toBe("open");
    expect(AUDIO_APPS.filter((a) => capabilityOf(a.id, { appleMusicKit: true }) === "control").map((a) => a.id)).toEqual(["apple-music"]);
    const all = AUDIO_APPS.map((a) => a.id);
    for (const id of all) expect(capabilityOf(id, { appleMusicKit: false, mediaSessions: all })).toBe("control");
  });
  test("Spotify only opens without media sessions: no Web API, no client ID", () => {
    expect(capabilityOf("spotify", { appleMusicKit: true })).toBe("open");
    for (const gone of ["SPOTIFY_SCOPES", "SPOTIFY_REDIRECT", "spotifyAuthorizeUrl", "spotifyTokens", "spotifyNowPlaying", "spotifyProblem"]) expect(player[gone]).toBeUndefined();
  });
  test("says what each can do", () => {
    expect(capabilityLine("audible", { capability: "open", installed: true })).toBe("Opens the app");
    expect(capabilityLine("audible", { capability: "open", installed: false })).toBe("Not on this phone");
    expect(capabilityLine("spotify", { capability: "control", installed: true })).toBe("Play, pause and skip here");
    expect(capabilityLine("apple-music", { capability: "control", installed: true })).toBe("Play, pause and skip here");
  });
  test("ids and Android packages", () => {
    expect(isAudioAppId("spotify")).toBe(true);
    expect(isAudioAppId("tidal")).toBe(false);
    expect(audioApp("amazon-music").label).toBe("Amazon Music");
    expect(playlistProvider("audible")).toBe(null);
    expect(Object.fromEntries(AUDIO_APPS.map((a) => [a.id, androidPackages(a.id)]))).toEqual({
      spotify: ["com.spotify.music"],
      "apple-music": ["com.apple.android.music"],
      audible: ["com.audible.application"],
      "amazon-music": ["com.amazon.mp3"],
      "youtube-music": ["com.google.android.apps.youtube.music"],
    });
    for (const a of AUDIO_APPS) expect(a.android.length).toBeGreaterThan(0);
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

describe("Android media sessions", () => {
  test("a track, with what the app will not do greyed out", () => {
    expect(mediaNowPlaying({ title: "Song", artist: "A", artworkUrl: "file:///cache/np-1.jpg", isPlaying: true, canPlay: false, canPause: true, canNext: true, canPrevious: false })).toEqual({ title: "Song", artist: "A", artworkUrl: "file:///cache/np-1.jpg", isPlaying: true, link: null, blocked: ["play", "previous"] });
  });
  test("an audiobook with only an album, and unknown controls left on", () => {
    expect(mediaNowPlaying({ title: " Chapter 3 ", artist: "", album: "The Book" })).toEqual({ title: "Chapter 3", artist: "The Book", artworkUrl: null, isPlaying: false, link: null, blocked: [] });
  });
  test("nothing loaded", () => {
    expect(mediaNowPlaying(null)).toBe(null);
    expect(mediaNowPlaying({ title: "  ", isPlaying: true })).toBe(null);
  });
  test("artwork only from the app's own cache, never a link from another app", () => {
    expect(mediaNowPlaying({ title: "S", artworkUrl: "https://example.com/a.jpg" })?.artworkUrl).toBe(null);
    expect(mediaNowPlaying({ title: "S", artworkUrl: "content://media/1" })?.artworkUrl).toBe(null);
  });
  test("play and pause answer at once without the old restrictions", () => {
    const playing = { title: "S", artist: "A", artworkUrl: null, isPlaying: true, link: null, blocked: ["play", "next"] };
    expect(toggledNowPlaying(playing, false)).toEqual({ ...playing, isPlaying: false, blocked: ["next"] });
    expect(toggledNowPlaying({ ...playing, isPlaying: false, blocked: ["pause"] }, true).blocked).toEqual([]);
  });
});

describe("Spotify", () => {
  test("links back in Spotify's approved words", () => {
    expect(spotifyLinkLabel(true)).toBe("OPEN SPOTIFY");
    expect(spotifyLinkLabel(false)).toBe("GET SPOTIFY FREE");
    expect(SPOTIFY_STORE.ios).toMatch(/^https:\/\/apps\.apple\.com\/app\/id324684580$/);
    expect(SPOTIFY_STORE.android).toContain("id=com.spotify.music");
  });
  test("every problem has words", () => {
    for (const k of ["no-device", "signed-out", "no-access", "busy", "offline", "refused"]) expect(problemText(k, "Spotify").length).toBeGreaterThan(5);
    expect(problemText("no-access", "Spotify")).toBe("Notification access is still off, so 4Core can’t control Spotify. Tap Control Spotify here to turn it on.");
    expect(problemText("signed-out", "Spotify")).toBe("Notification access is off. Tap Control Spotify here to turn it back on.");
  });
});

describe("what the music screens say 4Core can do", () => {
  test("the chooser says 4Core shows what is playing only where an app can be controlled now", () => {
    expect(player.audioAppsNote("control")).toBe("4Core shows what is playing. It never saves what you listen to.");
    expect(player.audioAppsNote("needs-access")).toBe("4Core can show what is playing once you allow notification access. It never saves what you listen to.");
    expect(player.audioAppsNote("open")).toBe("4Core opens the app you choose. It never sees what you listen to.");
  });

  test("Android with notification access off is not told 4Core shows what is playing", () => {
    expect(player.musicReach({ anyControl: true, mediaControls: true, hasAccess: false })).toBe("needs-access");
    expect(player.musicReach({ anyControl: true, mediaControls: true, hasAccess: true })).toBe("control");
    // iPhone with MusicKit: no access step.
    expect(player.musicReach({ anyControl: true, mediaControls: false, hasAccess: false })).toBe("control");
    expect(player.musicReach({ anyControl: false, mediaControls: false, hasAccess: false })).toBe("open");
  });

  test("Training > Music app on Android claims the controls only as far as they go", () => {
    expect(player.androidControlsLine(false)).toBe("On Android, 4Core can also play, pause and skip in these apps once you allow notification access.");
    expect(player.androidControlsLine(true)).toBe("On Android, 4Core can also play, pause and skip in these apps.");
  });

  test("the chooser says so when none of its apps is on this phone, and only then", () => {
    expect(player.noAudioAppLine([])).toBe("None of these apps is on this phone. Music from any other app still plays while you train.");
    expect(player.noAudioAppLine(["some-other-app"])).not.toBeNull();
    expect(player.noAudioAppLine(["audible"])).toBeNull();
    expect(player.noAudioAppLine(null)).toBeNull();
  });

  test("the music card names its button for what it does: choose an app, or change the one chosen", () => {
    expect(player.chooseAppLabel(false)).toBe("Choose app");
    expect(player.chooseAppLabel(true)).toBe("Change app");
  });

  test("Training > Music app marks an app that is not on this phone, as Audio apps does", () => {
    expect(player.musicAppRowNote(false)).toBe("Not on this phone");
    expect(player.musicAppRowNote(true)).toBeNull();
    expect(player.musicAppRowNote(null)).toBeNull();
  });

  test("the line on turning off notification access shows only to a member who gave it", () => {
    expect(player.showTurnOffAccess({ mediaControls: true, hasAccess: true })).toBe(true);
    expect(player.showTurnOffAccess({ mediaControls: true, hasAccess: false })).toBe(false);
    expect(player.showTurnOffAccess({ mediaControls: false, hasAccess: true })).toBe(false);
  });
});
