// Feature flags. Off until the feature is built and checked.
export const FEATURES = {
  /** "Describe a meal" on the + Log sheet: type what you ate and get an estimate. Built in Step 13. */
  describeMeal: true,
  /** Apple Music controls. On once MusicKit is switched on for the App ID in the Apple developer account. */
  appleMusicKit: false,
  /** Sign in with Apple. On once the Apple developer account is approved and the capability is on (APPLE_SIGN_IN=1 at build). */
  appleSignIn: false,
  /** Health Connect on Android. On once react-native-health-connect is added and an Android build is made. */
  healthConnect: false,
  /** The 4Core playlist list (Show list on the music card). On once every playlist has a real Spotify and Apple Music link
   * in `packages/core/src/music-playlists.ts`, so nobody can open a placeholder. */
  musicPlaylists: false,
  /** The intervals timer (go hard, rest, repeat) from + Log and planned intervals sessions, and heart rate zones on a
   * finished session. A proposal for the owner: off until approved. Off, the app is exactly as without it. */
  cardioIntervals: false,
} as const;
