// What this phone clears when the member is signed out (lib/auth.tsx) and when the account is deleted
// (settings/account.tsx). Kept apart from the native modules, which are passed in, so tests need no module stand-ins.

/** Where builds before music controls kept the Spotify sign-in (secure storage). Nothing writes it any more. */
export const OLD_SPOTIFY_KEY = "fourcore.spotify";

/**
 * Removes a Spotify sign-in an older build left on the phone. Quiet when there is none or the storage refuses: a
 * sign-out or account deletion never stops here.
 */
export async function forgetOldSpotify(remove: (key: string) => Promise<void>): Promise<void> {
  try {
    await remove(OLD_SPOTIFY_KEY);
  } catch {
    // Nothing to remove, or the storage failed: the next sign-out tries again.
  }
}

export type SignedOutSteps = {
  clearExportFiles: () => void;
  clearArtwork: () => void;
  leaveSessions: () => Promise<void>;
  forgetOldSpotify: () => Promise<void>;
  /** Notifications of ours already delivered (a “Rest over” alert names the exercise). Last, after the sessions end. */
  clearDelivered: () => Promise<void>;
};

/**
 * Every step runs, in this order, whatever another does: a native call that throws (the music cover picture) or a
 * promise that rejects never skips the rest, and nothing throws to the caller, which clears the cache and the session
 * after it.
 */
export function clearOnSignOut(s: SignedOutSteps): void {
  const steps: Array<() => unknown> = [s.clearExportFiles, s.clearArtwork, s.leaveSessions, s.forgetOldSpotify, s.clearDelivered];
  for (const step of steps) {
    try {
      const done = step();
      if (done instanceof Promise) done.catch(() => undefined);
    } catch {
      // One step failing leaves the others to run.
    }
  }
}
