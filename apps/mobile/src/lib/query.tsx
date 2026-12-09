import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

const DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Keep data long enough to be worth persisting, so Today opens with last known numbers.
      gcTime: DAY,
      retry: 2,
    },
  },
});

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "fourcore-query-cache" });

/** Bump when cached shapes change, so old caches are dropped instead of read. */
const CACHE_VERSION = "1";

export function QueryProvider({ children }: { children: ReactNode }) {
  // React Query only knows about window focus on the web. On native, app foreground counts as focus.
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (s) => focusManager.setFocused(s === "active"));
    return () => sub.remove();
  }, []);

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: DAY, buster: CACHE_VERSION }}>
      {children}
    </PersistQueryClientProvider>
  );
}

/** Called on sign-out so the next member never sees the last one's data. */
export async function clearQueryCache() {
  queryClient.clear();
  await persister.removeClient();
}
