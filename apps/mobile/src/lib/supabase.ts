import "./polyfills";
import { createFourCoreClient, timedFetch } from "@4core/api";
import { AppState, Platform } from "react-native";
import { env } from "./env";
import { secureStorage } from "./secure-storage";

export const db = createFourCoreClient(env.supabaseUrl, env.supabasePublishableKey, {
  // Every request has a time limit, so one cut off by the phone locking cannot hold up the saves queued behind it.
  global: { fetch: timedFetch(fetch) },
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
