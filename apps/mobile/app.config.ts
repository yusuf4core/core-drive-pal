import type { ConfigContext, ExpoConfig } from "expo/config";
import { coreColours, coreTextColours, palette } from "./src/ui/tokens.ts";

// Native colours (plugins/with-native-fixes.js) come from the design tokens, as every colour in the app does.
const nativeColours = (mode: "light" | "dark") => ({
  accent: palette[mode].accent,
  // Dialog buttons: the purple on the light dialog, the lighter purple that reads on the dark one.
  alertAccent: palette[mode].accentText,
  widget: { bg: palette[mode].surface, text: palette[mode].text, muted: palette[mode].textMuted, streakText: coreTextColours[mode].energy, core: coreColours[mode] },
});

// Google sign-in needs the iOS client ID's reversed form as a URL scheme. Without the ID the plugin is left out and the
// Google button is hidden (src/lib/social-sign-in.ts).
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";
const googleIosUrlScheme = googleIosClientId ? `com.googleusercontent.apps.${googleIosClientId.replace(/\.apps\.googleusercontent\.com$/, "")}` : "";
// Run maps on Android need a Google Maps key. iOS uses Apple Maps, which needs none.
const androidMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY ?? "";
// Crash reports (src/lib/monitoring.ts). Builds upload source maps and debug files to Sentry when SENTRY_ORG and
// SENTRY_PROJECT are set (preview and production on EAS, which also hold SENTRY_AUTH_TOKEN, a secret variable, never
// EXPO_PUBLIC_). Without them nothing uploads, and the app runs without Sentry until EXPO_PUBLIC_SENTRY_DSN is set.
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? "";
const sentryOrg = process.env.SENTRY_ORG ?? "";
const sentryProject = process.env.SENTRY_PROJECT ?? "";
// Decided from the two plain-text variables only. The config must come out the same on this machine as on EAS, which
// can't read secret variables here: a config that changed with SENTRY_AUTH_TOKEN changed the runtime fingerprint, and
// EAS stops a build whose fingerprint differs. sentry-cli reads the token itself when the build uploads.
const sentryUpload = Boolean(sentryOrg && sentryProject);
// The same reason everywhere it is asked. Location is used only while a run, walk or ride records.
const LOCATION_REASON = "4Core uses your location only while you record a run, walk or ride, to measure distance, pace and your route. Routes stay private.";

// Icon and splash are rendered from the 4Core mark in apps/site/public/favicon.svg.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "4Core",
  slug: "fourcore",
  // EAS project (builds, environment variables) belongs to the organisation account.
  owner: "fourcore-nutrition",
  scheme: "fourcore",
  version: "1.0.0",
  // EAS Update (docs/updates.md): text, language files and other JavaScript ship over the air to builds on the same
  // runtime. The runtime is a fingerprint of the native code and config, so an update never reaches a build whose native
  // side differs from it (a new native module, a changed plugin): that needs a new build.
  runtimeVersion: { policy: "fingerprint" },
  updates: { url: "https://u.expo.dev/8430cb0c-8a6d-4a33-be2c-f04bfa5defed" },
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/images/icon.png",
  ios: {
    bundleIdentifier: "com.fourcorenutrition.app",
    supportsTablet: false,
    // Invite, group and post links on app.4corefuel.com open the app (universal links). The site
    // (apps/site) serves /.well-known/apple-app-site-association, which names this team and bundle.
    associatedDomains: ["applinks:app.4corefuel.com"],
    // The app asks iOS whether each of these is installed: the listening apps, and Instagram for sharing to Stories.
    infoPlist: {
      LSApplicationQueriesSchemes: ["audible", "amznmp3", "youtubemusic", "spotify", "music", "instagram-stories"],
      NSAppleMusicUsageDescription: "4Core plays your Apple Music playlists while you train.",
      // Spoken splits on runs, walks and rides play with the screen locked (lib/run-cues.ts). expo-location adds
      // "location" to this list; nothing else plays in the background.
      UIBackgroundModes: ["audio"],
    },
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
    // Sign in with Apple needs the capability on the App ID: on with APPLE_SIGN_IN=1 once the account is approved.
    usesAppleSignIn: process.env.APPLE_SIGN_IN === "1",
  },
  android: {
    package: "com.fourcorenutrition.app",
    adaptiveIcon: {
      backgroundColor: "#000000",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    ...(androidMapsKey ? { config: { googleMaps: { apiKey: androidMapsKey } } } : {}),
    // Push on Android goes through Firebase: the project's google-services.json, kept on EAS as the file variable
    // GOOGLE_SERVICES_JSON (WAITING_FOR_YUSUF.md). Without it the app builds and runs, with no pushes on Android.
    ...(googleServicesFile ? { googleServicesFile } : {}),
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host: "app.4corefuel.com", pathPrefix: "/invite" }, { scheme: "https", host: "app.4corefuel.com", pathPrefix: "/group" }, { scheme: "https", host: "app.4corefuel.com", pathPrefix: "/post" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: {
    output: "single",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    // The languages the app has, so iOS and Android offer them per app. Add each new one here (docs/languages.md).
    ["expo-localization", { supportedLocales: { ios: ["en"], android: ["en"] } }],
    [
      "expo-image-picker",
      {
        // Photos are picked with the system photo picker (profile photo, progress photos, share cards, Squad posts, bug
        // reports), which hands over only the photos chosen and needs no permission. So no full library access is asked.
        photosPermission: false,
        cameraPermission: "4Core uses the camera to read food barcodes, snap a meal to log it, and take your profile photo, progress photos and photos for share cards.",
        // The microphone is for Speak (expo-speech-recognition below), never video. The same words in both, as either
        // plugin may set it last, and false here would remove the Android permission Speak needs.
        microphonePermission: "4Core uses the microphone when you tap Speak, so you can talk to your coach or say what you ate.",
      },
    ],
    [
      "expo-speech-recognition",
      {
        // Speak in the coach and Describe a meal: the phone's own speech service turns it into words. Asked the first
        // time Speak is tapped.
        microphonePermission: "4Core uses the microphone when you tap Speak, so you can talk to your coach or say what you ate.",
        speechRecognitionPermission: "4Core turns what you say into words for your coach or your food log. Only the words are used.",
        androidSpeechServicePackages: ["com.google.android.googlequicksearchbox", "com.google.android.as"],
      },
    ],
    [
      "expo-camera",
      {
        // Asked only on the first barcode scan, after a one-line primer in the app.
        cameraPermission: "4Core uses the camera to read food barcodes, snap a meal to log it, and take your profile photo, progress photos and photos for share cards.",
        recordAudioAndroid: false,
      },
    ],
    [
      "expo-media-library",
      {
        // Saving share cards needs add-only access. Nothing reads the library.
        photosPermission: false,
        savePhotosPermission: "4Core saves your share cards to Photos.",
        isAccessMediaLocationEnabled: false,
        granularPermissions: ["photo"],
      },
    ],
    "expo-sharing",
    // Runs, walks and rides keep recording with the screen locked: iOS background location, and an Android foreground
    // service with its notification. Both need only the "while using the app" permission, asked when the first session starts.
    [
      "expo-location",
      {
        locationWhenInUsePermission: LOCATION_REASON,
        locationAlwaysAndWhenInUsePermission: LOCATION_REASON,
        locationAlwaysPermission: LOCATION_REASON,
        motionUsagePermission: false,
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    ...(googleIosUrlScheme ? [["@react-native-google-signin/google-signin", { iosUrlScheme: googleIosUrlScheme }] as [string, unknown]] : []),
    ["@sentry/react-native", { ...(sentryUpload ? { organization: sentryOrg, project: sentryProject } : {}), disableAutoUpload: !sentryUpload }],
    // Plays the celebration sound. It never records.
    ["expo-audio", { microphonePermission: "4Core uses the microphone when you tap Speak, so you can talk to your coach or say what you ate.", recordAudioAndroid: false, enableBackgroundPlayback: false, enableBackgroundRecording: false }],
    // Health Connect on Android, read only (src/lib/health-connect.ts): the read permissions, the permission delegate and
    // the privacy policy link on every Android version. The package's own plugin is left out: it sends that link to the
    // home screen. Health Connect needs Android 8 (API 26) or later.
    "./plugins/with-health-connect",
    ["expo-build-properties", { android: { minSdkVersion: 26 } }],
    // One widget extension, shared through the App Group, which device builds need on the App ID. expo-widgets runs once,
    // so the Live Activities and the home-screen widgets share this one entry.
    // Live Activities on iPhone: the rest timer and runs in progress, on the lock screen and in the Dynamic Island
    // (src/widgets, lib/outside-app.ts). Android shows an ongoing notification instead (modules/session-notification).
    // Home-screen widgets: today's 4 Cores and the streak, nothing else (src/widgets/TodayCores.tsx, lib/home-widget.ts).
    // iPhone small and medium. Android has no widget sizes, so it gets two: 4 x 2 and 2 x 2 (TodayCoresAndroid.tsx).
    [
      "expo-widgets",
      {
        bundleIdentifier: "com.fourcorenutrition.app.widgets",
        groupIdentifier: "group.com.fourcorenutrition.app",
        frequentUpdates: true,
        enableAndroid: true,
        widgets: [
          { name: "TodayCores", displayName: "4 Cores", description: "Today’s 4 Cores and your streak.", ios: { supportedFamilies: ["systemSmall", "systemMedium"] }, android: { targetCellWidth: 4, targetCellHeight: 2, minWidth: 250, minHeight: 110, resizeMode: "none" } },
          { name: "TodayCoresSmall", displayName: "4 Cores", description: "Today’s 4 Cores and your streak.", ios: null, android: { targetCellWidth: 2, targetCellHeight: 2, minWidth: 110, minHeight: 110, resizeMode: "none" } },
        ],
      },
    ],
    // Android: the 4Core mark as every notification's icon, dialogs in light and dark with purple buttons, no touch
    // breadcrumbs in native crash reports, and the widget picker's previews and 30-minute update. After expo-widgets,
    // whose widget files it adds to.
    ["./plugins/with-native-fixes", { light: nativeColours("light"), dark: nativeColours("dark") }],
    [
      "expo-splash-screen",
      {
        // The background only: the launch cover's pen draws the first 4 on screen (LaunchCover.tsx).
        backgroundColor: "#f5f5f5",
        image: "./assets/images/splash-blank.png",
        imageWidth: 120,
        dark: {
          backgroundColor: "#0a0a0a",
          image: "./assets/images/splash-blank.png",
        },
      },
    ],
  ],
  extra: {
    ...config.extra,
    eas: { projectId: "8430cb0c-8a6d-4a33-be2c-f04bfa5defed" },
    // 4Core Plus: RevenueCat's public SDK keys (public by design: they can only read offers and start purchases; the
    // secret key never goes in the app). Read by src/lib/purchases.ts, which does nothing while FEATURES.plus is off.
    // iOS stays empty until the App Store app exists in RevenueCat (it needs the Apple developer account).
    revenuecat: {
      iosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? "",
      androidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || "goog_NzpKVzxQrbWIhCUxSuzgNkbrfBy",
    },
  },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
