// How workout history is read again (rules in packages/core/src/history-pages.ts). Kept apart from data/train.ts,
// with no React Native, so tests/history-refresh.test.ts can drive it with a real QueryClient.
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { historyEventAction } from "@4core/core/history-pages";

/**
 * Reads the first page again and drops the rest, in one step. Any read in flight (a next page, or an earlier
 * refresh) is cancelled first: otherwise the refresh would be handed that request and never happen.
 */
export async function refreshFirstPage<O extends { queryKey: QueryKey }>(client: QueryClient, options: O) {
  await client.cancelQueries({ queryKey: options.queryKey, exact: true });
  return client.fetchInfiniteQuery({ ...(options as never as Parameters<QueryClient["fetchInfiniteQuery"]>[0]), pages: 1, staleTime: 0 });
}

type HistoryQueryLike = { queryKey: QueryKey; state: { data?: { pages: unknown[] } | undefined }; isStaleByTime: (staleTime: number) => boolean };

/**
 * The refetchOnWindowFocus, refetchOnReconnect and refetchOnMount option for history. One page: TanStack Query's own
 * refetch when stale. More pages and stale: `refresh` for that member (the first page only), once however many screens
 * read the history. More pages and fresh: nothing.
 */
export function historyEventRefetch(refresh: (uid: string) => unknown, staleTime: number) {
  const scheduled = new Set<string>();
  return (query: HistoryQueryLike): boolean => {
    const action = historyEventAction(query.state.data?.pages.length ?? 0, query.isStaleByTime(staleTime));
    if (action === "first-page") {
      const uid = String(query.queryKey[0]);
      if (!scheduled.has(uid)) {
        scheduled.add(uid);
        // After the event is handled, not inside TanStack Query's own check.
        setTimeout(() => {
          scheduled.delete(uid);
          void Promise.resolve(refresh(uid)).catch(() => undefined);
        }, 0);
      }
    }
    return action === "refetch";
  };
}
