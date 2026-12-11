import type { ConfigContext, ExpoConfig } from "expo/config";

// Icon and splash are rendered from the 4Core mark in apps/web/public/favicon.svg.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "4Core",
  slug: "fourcore",
  scheme: "fourcore",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/images/icon.png",
  ios: {
    bundleIdentifier: "com.fourcorenutrition.app",
    supportsTablet: false,
    // Email links to app.4corefuel.com/auth/confirm open the app (universal links). The site serves
    // apps/web/public/.well-known/apple-app-site-association, which names this team and bundle.
    associatedDomains: ["applinks:app.4corefuel.com"],
    // The app asks iOS whether each of these is installed: the listening apps, and Instagram for sharing to Stories.
    infoPlist: {
      LSApplicationQueriesSchemes: ["audible", "amznmp3", "youtubemusic", "spotify", "music", "instagram-stories"],
      NSAppleMusicUsageDescription: "4Core plays your Apple Music playlists while you train.",
    },
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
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
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host: "app.4corefuel.com", pathPrefix: "/auth/confirm" }, { scheme: "https", host: "app.4corefuel.com", pathPrefix: "/invite" }, { scheme: "https", host: "app.4corefuel.com", pathPrefix: "/group" }, { scheme: "https", host: "app.4corefuel.com", pathPrefix: "/post" }],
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
    [
      "expo-image-picker",
      {
        photosPermission: "Choose photos from your library for progress photos, which stay private to you, or for a card you share.",
        cameraPermission: "4Core uses the camera to read food barcodes, and to take progress photos and photos for share cards.",
        microphonePermission: false,
      },
    ],
    [
      "expo-camera",
      {
        // Asked only on the first barcode scan, after a one-line primer in the app.
        cameraPermission: "4Core uses the camera to read food barcodes, and to take progress photos and photos for share cards.",
        recordAudioAndroid: false,
      },
    ],
    [
      "expo-media-library",
      {
        photosPermission: "Choose photos from your library for progress photos, which stay private to you, or for a card you share.",
        savePhotosPermission: "4Core saves your share cards to Photos.",
        isAccessMediaLocationEnabled: false,
        granularPermissions: ["photo"],
      },
    ],
    "expo-sharing",
    // Plays the celebration sound. It never records.
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false, enableBackgroundRecording: false }],
    [
      "expo-splash-screen",
      {
        backgroundColor: "#f5f5f5",
        image: "./assets/images/splash-icon.png",
        imageWidth: 120,
        dark: {
          backgroundColor: "#0a0a0a",
          image: "./assets/images/splash-icon-dark.png",
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
