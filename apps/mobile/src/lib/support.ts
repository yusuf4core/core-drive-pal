// Where members reach us, and what a report carries automatically.
import type { ReportContext } from "@4core/core/bug-report";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";

/** Waiting for Yusuf to confirm the address (WAITING_FOR_YUSUF.md). */
export const SUPPORT_EMAIL = "support@4corenutrition.com";
export const HELP_URL = "https://app.4corefuel.com/help";
export const TERMS_URL = "https://app.4corefuel.com/terms";
export const PRIVACY_URL = "https://app.4corefuel.com/privacy";

export const appVersion = (): string | null => Constants.expoConfig?.version ?? null;
export const appBuild = (): string | null => (Platform.OS === "ios" ? Constants.expoConfig?.ios?.buildNumber : String(Constants.expoConfig?.android?.versionCode ?? "")) || null;

// The last screen the member was on before Help or a report opened, kept by ScreenTracker in the root layout.
let lastScreen: string | null = null;
export const isHelpScreen = (path: string) => path.startsWith("/settings/report") || path.startsWith("/settings/help");
export function noteScreen(path: string): void {
  if (!isHelpScreen(path)) lastScreen = path;
}

/** When this run of the app started: only screenshots taken since then are offered. */
export const startedAt = Date.now();

export function reportContext(): ReportContext {
  return {
    appVersion: appVersion(),
    build: appBuild(),
    device: Device.modelName ?? null,
    os: Device.osName ? `${Device.osName} ${Device.osVersion ?? ""}`.trim() : `${Platform.OS} ${String(Platform.Version)}`,
    screen: lastScreen,
  };
}
