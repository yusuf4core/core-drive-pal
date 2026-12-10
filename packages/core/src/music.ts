// The music card in the workout logger: a 4Core playlist for today's session type, opened in Spotify or Apple Music,
// and Open buttons for other listening apps the phone has. No playback controls yet (Step 11), and the app never
// reads listening history: the only thing remembered is which playlist the member picked for each session type.
import { sessionFocus } from "./week-schedule.ts";
import type { ProgrammeDay } from "./programmes.ts";
import { PLAYLISTS, type Playlist } from "./music-playlists.ts";

export { PLAYLISTS, type Playlist } from "./music-playlists.ts";

export const SESSION_TYPES = ["leg-day", "upper", "zone-2", "intervals", "long-run", "recovery", "fight-camp"] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

export const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  "leg-day": "Leg day",
  upper: "Upper",
  "zone-2": "Zone 2",
  intervals: "Intervals",
  "long-run": "Long run",
  recovery: "Recovery",
  "fight-camp": "Fight camp rounds",
};

export type MusicProvider = "spotify" | "apple-music";
export const PROVIDER_LABELS: Record<MusicProvider, string> = { spotify: "Spotify", "apple-music": "Apple Music" };

/** Other listening apps: Open only, shown when the phone has them. `scheme` is what the app checks for. */
export const OTHER_APPS = [
  { id: "audible", label: "Audible", scheme: "audible://" },
  { id: "amazon-music", label: "Amazon Music", scheme: "amznmp3://" },
  { id: "youtube-music", label: "YouTube Music", scheme: "youtubemusic://" },
] as const;

const has = (text: string, words: RegExp) => words.test(text.toLowerCase());

/** The session type for a planned day, from its title and exercises. */
export function sessionTypeFor(day: Pick<ProgrammeDay, "title" | "exercises">): SessionType {
  const text = `${day.title} ${day.exercises.map((e) => e.name).join(" ")}`;
  if (has(text, /\b(fight|boxing|bag work|pads|sparring)\b/)) return "fight-camp";
  if (has(text, /\b(recovery|mobility|deload|stretch|yoga)\b/)) return "recovery";
  if (has(text, /\blong\b.*\b(run|ride)\b|\blong run\b/)) return "long-run";
  if (has(text, /\b(interval|threshold|tempo|sprint|hiit|repeats)\b/)) return "intervals";
  if (has(text, /\bzone 2\b|\bz2\b|\beasy run\b|\baerobic\b/)) return "zone-2";
  const focus = sessionFocus({ id: "", dayLabel: "", estMinutes: 0, load: "moderate", ...day });
  if (focus === "cardio") return "zone-2";
  return focus === "lower" ? "leg-day" : "upper";
}

/** A picked playlist per session type, as music_preferences holds it. */
export type MusicPick = { sessionType: SessionType; provider: MusicProvider; playlistId: string };

/**
 * The playlist to suggest: the one the member picked last time for this session type, if it still exists,
 * else 4Core's own for the type. Other playlists for the type follow, so the member can switch.
 */
export function suggestPlaylists(type: SessionType, picks: MusicPick[], all: readonly Playlist[] = PLAYLISTS): { suggested: Playlist; others: Playlist[]; remembered: boolean; provider: MusicProvider | null } {
  const forType = all.filter((p) => p.sessionTypes.includes(type));
  const pool = forType.length ? forType : all;
  const pick = picks.find((p) => p.sessionType === type);
  const remembered = pick ? pool.find((p) => p.id === pick.playlistId) : undefined;
  const suggested = remembered ?? pool[0]!;
  return { suggested, others: pool.filter((p) => p.id !== suggested.id), remembered: Boolean(remembered), provider: remembered ? pick!.provider : null };
}

/** Whether a link is still a placeholder from music-playlists.ts. Placeholders open the service's search instead. */
export function isPlaceholderLink(url: string): boolean {
  return url.includes("PLACEHOLDER");
}

/** The link to open: the playlist, or a search for its name while the real link is still a placeholder. */
export function playlistLink(p: Playlist, provider: MusicProvider): string {
  const url = provider === "spotify" ? p.spotify : p.appleMusic;
  if (!isPlaceholderLink(url)) return url;
  const q = encodeURIComponent(`4Core ${p.name}`);
  return provider === "spotify" ? `https://open.spotify.com/search/${q}` : `https://music.apple.com/search?term=${q}`;
}

/** The session type for a workout in the logger: its exercises carry library ids rather than plan templates. */
export function sessionTypeForWorkout(w: { title: string; exercises: ReadonlyArray<{ exerciseId: string; name: string; isLower: boolean }> }): SessionType {
  return sessionTypeFor({ title: w.title, exercises: w.exercises.map((e) => ({ id: e.exerciseId, name: e.name, isLower: e.isLower, sets: 0, reps: "", targetRpe: 0, restSec: 0, alternatives: [] })) });
}
