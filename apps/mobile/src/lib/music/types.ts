import type { MusicProblemKind, NowPlaying } from "@4core/core/music-player";
import type { Playlist } from "@4core/core/music";

/** What a player throws when it cannot do as asked. The member's message comes from problemText in core. */
export class MusicProblem extends Error {
  constructor(readonly kind: MusicProblemKind) {
    super(kind);
  }
}

/**
 * Something that can control an audio app: Spotify's Web API and Apple's MusicKit today. Android's media sessions plug
 * in here too: one player per app they reach, listed in PLAYERS and in capabilityOf's `mediaSessions`.
 */
export interface MusicPlayer {
  /** Whether the member has already connected it. */
  isConnected(): Promise<boolean>;
  /** Asks the member to connect. False when they say no. */
  connect(): Promise<boolean>;
  /** After connecting: throws "premium" or "not-invited" when this account cannot be controlled. */
  checkAccount?(): Promise<void>;
  disconnect(): Promise<void>;
  nowPlaying(): Promise<NowPlaying | null>;
  play(): Promise<void>;
  pause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  /** False when it cannot start this playlist, so the app opens its link instead. */
  playPlaylist(playlist: Playlist): Promise<boolean>;
}
