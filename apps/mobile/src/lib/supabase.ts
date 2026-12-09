import "./polyfills";
import { createFourCoreClient } from "@4core/api";
import { AppState, Platform } from "react-native";
import { env } from "./env";
import { secureStorage } from "./secure-storage";

export const db = createFourCoreClient(env.supabaseUrl, env.supabasePublishableKey, {
  auth: {
    storage: Platform.OS === "web" ? undefined : secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Deep links are handled by the auth callback route, not by parsing window.location.
    detectSessionInUrl: false,
    flowType: "pkce",
  },
});

// Refresh tokens only while the app is in the foreground, and straight away when it returns.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") db.auth.startAutoRefresh();
    else db.auth.stopAutoRefresh();
  });
  if (AppState.currentState === "active") db.auth.startAutoRefresh();
}
