import { requireOptionalNativeModule } from "expo";

export type AppleMusicAccess = "authorized" | "denied" | "restricted" | "undetermined";
export type AppleMusicTrack = { title: string; artist: string; isPlaying: boolean; artworkUrl?: string };

type Native = {
  access(): AppleMusicAccess;
  requestAccess(): Promise<AppleMusicAccess>;
  nowPlaying(): Promise<AppleMusicTrack | null>;
  play(): Promise<void>;
  pause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  playPlaylist(id: string): Promise<void>;
};

/** Null where there is no native side: Android, and app builds from before it was added. */
export const AppleMusic = requireOptionalNativeModule<Native>("FourCoreAppleMusic");
