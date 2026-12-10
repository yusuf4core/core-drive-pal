import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { registerFuelMutations } from "@/data/fuel";
import { registerTrainMutations } from "@/data/train";
import { getFinished, updateFinished } from "@/lib/live-workout";
import { DAY, persister, queryClient } from "./query-client";

export { clearQueryCache, queryClient } from "./query-client";

registerFuelMutations(queryClient);
// When a finish lands, the summary on screen learns the XP it earned.
registerTrainMutations(queryClient, (id, sync, xpBefore) => {
  if (!sync || getFinished()?.entry.id !== id) return;
  updateFinished((f) => ({ ...f, xpEarned: xpBefore === null ? null : Math.max(0, sync.xp - xpBefore) }));
});

// Writes made offline wait, are saved with the cache, and replay when the phone is back online, even after a restart.
// Their functions are registered by mutationKey in data/fuel.ts, so a restored write knows how to run.
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false && state.isInternetReachable !== false)));

/** Bump when cached shapes change, so old caches are dropped instead of read. */
const CACHE_VERSION = "2";

export function QueryProvider({ children }: { children: ReactNode }) {
  // React Query only knows about window focus on the web. On native, app foreground counts as focus.
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (s) => focusManager.setFocused(s === "active"));
    return () => sub.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: DAY, buster: CACHE_VERSION }}
      onSuccess={() => void queryClient.resumePausedMutations().then(() => queryClient.invalidateQueries())}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
