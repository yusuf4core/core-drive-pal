// The app's one QueryClient and its saved copy on the phone. Kept apart from the provider in query.tsx, which also
// registers the Fuel writes, so auth can clear the cache without importing the data layer.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { NoProfileError, writeRetryDelay } from "@4core/api";
import { QueryClient } from "@tanstack/react-query";
import { isHistoryQueryKey, savedWithFirstPageOnly } from "@4core/core/history-pages";
import { heldWorkouts } from "./held-workouts";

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
// scrolls Train > History.
export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "fourcore-query-cache",
  serialize: (client) => JSON.stringify({ ...client, clientState: { ...client.clientState, queries: savedWithFirstPageOnly(client.clientState.queries, isHistoryQueryKey) } }),
});

/**
 * Called on sign-out so the next member never sees the last one's data. Writes waiting on the phone go with it: the
 * saved ones in the cache, and finished workouts held for the server (lib/held-workouts.ts).
 *
 * One exception is kept: the list of workouts the member undid (a member id and workout ids, no workout content).
 * Without it, a workout whose finish reached the server before the sign-out would stay after its Undo. Each is sent
 * only while its own member is signed in, and kept at most 30 days from the Undo (UNDONE_EXPIRES_MS in core
 * workout-undo.ts), or 2 days once its delete has landed. Deleting the account on this phone clears it
 * (settings/account.tsx).
 */
export async function clearQueryCache() {
  queryClient.clear();
  await Promise.all([persister.removeClient(), heldWorkouts.clear()]);
}
