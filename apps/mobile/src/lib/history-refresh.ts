// Workout history on the phone, as two queries (rules in packages/core/src/history-pages.ts). Kept apart from
// data/train.ts, with no React Native, so tests/history-refresh.test.ts can drive it with a real QueryClient.
//
// - Recent: the most recent 200, one read, refreshed the normal way (mount, focus, reconnect, when stale), exactly as
//   history was before paging. Every rule reads this one.
// - The list: Train > History, in pages. It never fetches on mount, focus or reconnect, so it is never dropped under
//   the member. Each time Recent is read, its page is merged into the list's first page and the later pages stay.
import type { QueryClient } from "@tanstack/react-query";
import { historyQueryKey, mergeFreshFirstPage, withUnsavedFirst } from "@4core/core/history-pages";
import type { WorkoutEntry } from "@4core/core/programmes";

export type HistoryPage<C> = { workouts: WorkoutEntry[]; next: C | null; total: number | null };
type ListData<C> = { pages: HistoryPage<C>[]; pageParams: (C | null)[] };

/** The key of the most recent 200. Not the list's key, and not the single list's key from before paging. */
export const recentHistoryKey = (uid: string) => [uid, "train", "history", "recent"] as const;

/**
 * Puts a fresh read of the most recent workouts into the list's first page, keeping every later page, or starts the
 * list with it. A next page in flight is waited for first: it was started from the old pages and would put them back.
 */
export async function mergeIntoList<C>(client: QueryClient, uid: string, fresh: HistoryPage<C>, unsaved: (id: string) => boolean = () => false): Promise<void> {
  const key = historyQueryKey(uid);
  const inFlight = client.getQueryCache().find({ queryKey: key, exact: true })?.promise;
  if (inFlight) await inFlight.catch(() => undefined);
  client.setQueryData<ListData<C>>(key, (d) => (d?.pages.length ? { pages: [mergeFreshFirstPage(d.pages[0], fresh, unsaved), ...d.pages.slice(1)], pageParams: d.pageParams } : { pages: [fresh], pageParams: [null] }));
}

/**
 * The most recent 200, read the normal way. `read(null)` reads the first page. `unsaved(id)`: a finish for that workout
 * is still on its way to the server, so a read that lands first keeps it.
 */
export function recentHistoryOptions<C>(client: QueryClient, uid: string | null, read: (after: C | null) => Promise<HistoryPage<C>>, unsaved: (id: string) => boolean = () => false) {
  return {
    queryKey: recentHistoryKey(uid ?? "-"),
    queryFn: async () => {
      const page = withUnsavedFirst(client.getQueryData<HistoryPage<C>>(recentHistoryKey(uid ?? "-")), await read(null), unsaved);
      if (uid) await mergeIntoList(client, uid, page, unsaved);
      return page;
    },
    enabled: uid !== null,
  };
}

/** The History list in pages. It reads its own first page only when it has none (Recent usually gives it one). */
export function historyListOptions<C>(uid: string | null, read: (after: C | null) => Promise<HistoryPage<C>>) {
  return {
    queryKey: historyQueryKey(uid ?? "-"),
    queryFn: ({ pageParam }: { pageParam: C | null }) => read(pageParam),
    initialPageParam: null as C | null,
    getNextPageParam: (last: HistoryPage<C>) => last.next ?? undefined,
    enabled: uid !== null,
    // Never dropped or re-read under the member: Recent keeps the first page fresh.
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
}

/**
 * What a screen showing one workout shows: the list's copy, else the one read on its own by id, else the one it
 * already showed (so a list that changes underneath never empties the screen). The single read is needed only when
 * none of those has it.
 */
export function pickHistoryWorkout(s: {
  id: string | null | undefined;
  inList: WorkoutEntry | null;
  single: WorkoutEntry | null | undefined;
  shown: { id: string; workout: WorkoutEntry } | null;
  listReady: boolean;
}): { workout: WorkoutEntry | null; needsSingle: boolean } {
  if (!s.id) return { workout: null, needsSingle: false };
  const kept = s.shown?.id === s.id ? s.shown.workout : null;
  const workout = s.inList ?? s.single ?? kept;
  return { workout, needsSingle: s.listReady && !s.inList && !kept };
}

/** Loading, a failed read, not found, or shown. */
export type WorkoutLookup = "loading" | "error" | "not-found" | "shown";

export function workoutLookupState(s: { found: boolean; listPending: boolean; listError: boolean; needsSingle: boolean; singlePending: boolean; singleError: boolean }): WorkoutLookup {
  if (s.found) return "shown";
  if (s.listPending) return "loading";
  if (s.needsSingle && s.singlePending) return "loading";
  if (s.listError || (s.needsSingle && s.singleError)) return "error";
  return "not-found";
}
