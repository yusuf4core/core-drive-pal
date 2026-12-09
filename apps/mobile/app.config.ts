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
  },
  web: {
    output: "single",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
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
