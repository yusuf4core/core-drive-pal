// Feature flags. Off until the feature is built and checked.
export const FEATURES = {
  /** "Describe a meal" on the + Log sheet: type what you ate and get an estimate. Built in Step 13. */
  describeMeal: true,
  /** Apple Music controls. On once MusicKit is switched on for the App ID in the Apple developer account. */
  appleMusicKit: false,
  /** Sign in with Apple. On once the Apple developer account is approved and the capability is on (APPLE_SIGN_IN=1 at build). */
  appleSignIn: false,
  /** Health Connect on Android, read only (src/lib/health-connect.ts). Needs a build with react-native-health-connect. */
  healthConnect: false,
  /** The 4Core playlist list (Show list on the music card). On once every playlist has a real Spotify and Apple Music link
   * in `packages/core/src/music-playlists.ts`, so nobody can open a placeholder. */
  musicPlaylists: false,
  /** 4Core Plus: the paywall, Plus in Profile > Subscription and the store (RevenueCat, src/lib/purchases.ts). Off until
   * the owner approves Plus and the store products exist. With it off the app behaves exactly as before Plus. */
  plus: false,
  /** The intervals timer (go hard, rest, repeat) from + Log and planned intervals sessions, and heart rate zones on a
   * finished session. A proposal for the owner: off until approved. Off, the app is exactly as without it. */
  cardioIntervals: false,
  /** Onboarding in plain words (PR 121). A proposal for the owner: off, so onboarding is exactly as before. */
  onboardingPlainWords: false,
  /** The notifications inbox: a bell beside the streak in Today's header and the list of what 4Core sent. A proposal for
   * the owner: off, so Today and its header are exactly as before. Preview at fourcore://dev/inbox in development builds. */
  notificationsInbox: false,
  /** The level as words ("Level 7") beside the streak in Today's header. A separate proposal for the owner: off, so the
   * level is only on Profile, as before. */
  headerLevel: false,
  /** Today as the coach's daily brief (a proposal for the owner): the day's plan across Train and Fuel first, then the 4 Cores. */
  todayBrief: false,
  /** Fuel on an earlier day (a proposal for the owner): a day selector to see the last 30 days and correct yesterday. */
  fuelPastDay: false,
  /** Public share links: Share link on share cards, and Privacy and safety > Shared links. On once Yusuf has decided the
   * open questions in PR #95 and turned on the server switch (PUBLIC_SHARE_LINKS=on on the squad function), which
   * refuses to make links until then whatever this says. */
  publicShareLinks: false,
  /** "Suggest a route" on the run start screen: loops from OpenStreetMap through the routes edge function. On once the
   * function is deployed with OVERPASS_URL set to an endpoint the team has agreed to use. */
  routeSuggestions: false,
  /** X10 stage 1: the Diet row in Nutrition settings and its picker (settings/diet). A big design change: on only
   * with the owner's go-ahead. Off, the app is as it was: no row, and the route goes back to Nutrition. */
  dietSetting: false,
  /** Collections in Fuel and Train (“Ideas from your coach”): a strip on each tab and a screen per collection. A big
   * design change, off until the owner approves it. Preview: fourcore://dev/collections. */
  collections: false,
  /** Plan editor extras: Copy to another day under each session and the live Sets a week bars. A big design change,
   * off until the owner approves it. Preview: fourcore://dev/plan-editor-extras. */
  planEditorExtras: false,
  /** The 4Core Fuel card from 16 (the owner's instruction of 26 December): the 4Core Fuel logo (light and dark), the
   * link to 4corefuel.com, and the card and waitlist for members 16 and over instead of 18 and over. Off, the card is
   * exactly as before: 18 and over, no logo, no link. Never on before the migration letting 16 and 17 year olds join
   * the waitlist is live, and the privacy policy says 16. Preview: fourcore://dev/fuel-card?brand=1. */
  fuelBrandFrom16: false,
} as const;

/**
 * Whether public share links show. In a development build, Metro started with EXPO_PUBLIC_SHARE_LINKS_PREVIEW=1 shows
 * them before the flag is on, for screenshots against the local stack. Never in a store build.
 */
export const publicShareLinksOn = () => FEATURES.publicShareLinks || (__DEV__ && process.env.EXPO_PUBLIC_SHARE_LINKS_PREVIEW === "1");
