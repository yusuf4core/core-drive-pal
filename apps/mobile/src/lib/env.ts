// Expo inlines EXPO_PUBLIC_ variables at build time, so they must be read with a literal process.env.NAME.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error("Missing Supabase settings. Copy apps/mobile/.env.example to apps/mobile/.env.");
}
if (publishableKey.startsWith("sb_secret_")) {
  throw new Error("apps/mobile/.env has the secret key. Use the publishable key.");
}

export const env = { supabaseUrl: url, supabasePublishableKey: publishableKey };

/** App IDs from other services. Public, and empty until each is set up: what needs one stays hidden until then. */
export const services = {
  metaAppId: process.env.EXPO_PUBLIC_META_APP_ID ?? "",
  spotifyClientId: process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? "",
  /** Google sign-in: the Web client ID (the ID token's audience on Android) and the iOS client ID. Both public. */
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "",
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "",
  /** Sign in with Apple on Android: the Services ID Apple's sign-in page is opened for. Public. iPhone needs none. */
  appleServicesId: process.env.EXPO_PUBLIC_APPLE_SERVICES_ID ?? "",
  /** Android maps need a Google Maps API key, set at build time (app.config.ts). Without one, routes are drawn as an outline. */
  androidMapsKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY ?? "",
  /** A pretend music player for the simulator: "1", "free", "no-device" or "not-invited" (src/lib/music/fake.ts). Never in a release build. */
  fakeMusic: __DEV__ ? (process.env.EXPO_PUBLIC_FAKE_MUSIC ?? "") : "",
  /** A pretend store for 4Core Plus in the simulator: "1", "expired", "billing-issue" or "unavailable" (src/lib/purchases.ts). Never in a release build. */
  fakePlus: __DEV__ ? (process.env.EXPO_PUBLIC_FAKE_PLUS ?? "") : "",
};
