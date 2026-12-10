// The app's one QueryClient and its saved copy on the phone. Kept apart from the provider in query.tsx, which also
// registers the Fuel writes, so auth can clear the cache without importing the data layer.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { writeRetryDelay } from "@4core/api";
import { QueryClient } from "@tanstack/react-query";

export const DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Keep data long enough to be worth persisting, so Today opens with last known numbers.
      gcTime: DAY,
      retry: 2,
    },
    // Queued writes retry quickly, so a finished workout's XP is never stuck behind a long backoff.
    mutations: { retryDelay: writeRetryDelay },
  },
});

export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "fourcore-query-cache" });

/** Called on sign-out so the next member never sees the last one's data. */
export async function clearQueryCache() {
  queryClient.clear();
  await persister.removeClient();
}
