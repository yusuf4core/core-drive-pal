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
  /** Collections in Fuel and Train (“Ideas from your coach”): a strip on each tab and a screen per collection. A big
   * design change, off until the owner approves it. Preview: fourcore://dev/collections. */
  collections: false,
} as const;
