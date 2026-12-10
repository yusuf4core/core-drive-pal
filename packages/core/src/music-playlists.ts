// 4Core's own playlists, one config file. Replace each PLACEHOLDER link with the real Spotify or Apple Music link
// when the brand account publishes it. Until then, the card opens a search for the playlist's name.
// `id` is stored in music_preferences: keep it stable when a link changes.
import type { SessionType } from "./music.ts";

export type Playlist = { id: string; name: string; sessionTypes: SessionType[]; spotify: string; appleMusic: string };

export const PLAYLISTS: Playlist[] = [
  { id: "leg-day", name: "Leg Day", sessionTypes: ["leg-day"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_LEG_DAY", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_LEG_DAY" },
  { id: "upper", name: "Upper", sessionTypes: ["upper"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_UPPER", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_UPPER" },
  { id: "zone-2", name: "Zone 2", sessionTypes: ["zone-2"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_ZONE_2", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_ZONE_2" },
  { id: "intervals", name: "Intervals", sessionTypes: ["intervals"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_INTERVALS", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_INTERVALS" },
  { id: "long-run", name: "Long Run", sessionTypes: ["long-run"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_LONG_RUN", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_LONG_RUN" },
  { id: "recovery", name: "Recovery", sessionTypes: ["recovery"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_RECOVERY", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_RECOVERY" },
  { id: "fight-camp", name: "Fight Camp Rounds", sessionTypes: ["fight-camp"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_FIGHT_CAMP", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_FIGHT_CAMP" },
  // Picks that suit more than one session type.
  { id: "heavy", name: "Heavy Sets", sessionTypes: ["leg-day", "upper"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_HEAVY", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_HEAVY" },
  { id: "steady", name: "Steady Miles", sessionTypes: ["zone-2", "long-run"], spotify: "https://open.spotify.com/playlist/PLACEHOLDER_STEADY", appleMusic: "https://music.apple.com/gb/playlist/PLACEHOLDER_STEADY" },
];
