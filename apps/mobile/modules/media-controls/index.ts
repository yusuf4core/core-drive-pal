import { requireOptionalNativeModule } from "expo";
import type { MediaSessionInfo } from "@4core/core/music-player";

type Native = {
  /** Whether the member has given 4Core notification access, which Android needs to see media sessions. */
  hasAccess(): boolean;
  /** Opens Android's notification access screen, at 4Core where the phone allows. False when neither screen opens. */
  openAccessSettings(): boolean;
  /** Deletes the cached artwork (sign-out). */
  clearArtwork(): void;
  /** The media session of the first of these packages that has one. Null when none is playing or loaded. */
  nowPlaying(packages: string[]): Promise<MediaSessionInfo | null>;
  /** Sends a control to that session. False when the app has no session to send it to. */
  command(packages: string[], what: "play" | "pause" | "next" | "previous"): Promise<boolean>;
};

/** Android only. Null on iPhone and in builds from before it was added. */
export const MediaControls = requireOptionalNativeModule<Native>("FourCoreMediaControls");
