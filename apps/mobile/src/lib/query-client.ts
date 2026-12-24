// The app's one QueryClient and its saved copy on the phone. Kept apart from the provider in query.tsx, which also
// registers the Fuel writes, so auth can clear the cache without importing the data layer.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { NoProfileError, writeRetryDelay } from "@4core/api";
import { type Query, QueryClient } from "@tanstack/react-query";
import { isHistoryQueryKey, savedWithFirstPageOnly } from "@4core/core/history-pages";
import { keepsLastAnswer, savedAsLastAnswer } from "@4core/core/saved-cache";

export const DAY = 24 * 60 * 60 * 1000;
/** How long a read stays fresh before a focus, reconnect or new screen reads it again. */
export const STALE_TIME = 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME,
      // Keep data long enough to be worth persisting, so Today opens with last known numbers.
      gcTime: DAY,
      // A missing profile is an answer, not a blip: the layout sends the account to finish onboarding at once.
      retry: (failures, error) => !(error instanceof NoProfileError) && failures < 2,
    },
    // Queued writes retry quickly, so a finished workout's XP is never stuck behind a long backoff.
    mutations: { retryDelay: writeRetryDelay },
  },
});

// The saved copy keeps only the first page of workout history (the most recent 200), so it never grows as the member
// scrolls Train > History. A read whose refresh failed (no signal) is saved as its last answer (saved-cache in core).
export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "fourcore-query-cache",
  serialize: (client) => JSON.stringify({ ...client, clientState: { ...client.clientState, queries: savedAsLastAnswer(savedWithFirstPageOnly(client.clientState.queries, isHistoryQueryKey)) } }),
});

/** Which reads go into the saved copy: every read with an answer, even after a failed refresh. */
export const dehydrateOptions = { shouldDehydrateQuery: (query: Query) => keepsLastAnswer(query.state) };

/** Called on sign-out so the next member never sees the last one's data. */
export async function clearQueryCache() {
  queryClient.clear();
  await persister.removeClient();
}
