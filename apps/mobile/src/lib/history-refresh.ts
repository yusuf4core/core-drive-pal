// Workout history on the phone, as two queries (rules in packages/core/src/history-pages.ts). Kept apart from
// data/train.ts, with no React Native, so tests/history-refresh.test.ts can drive it with a real QueryClient.
//
// - Recent: the most recent 200, one read, refreshed the normal way (mount, focus, reconnect, when stale), exactly as
//   history was before paging. Every rule reads this one.
// - The list: Train > History, in pages. It never fetches on mount, focus or reconnect, so it is never dropped under
//   the member. Each read of Recent becomes the list's first page (mergeFreshIntoPages): while the list is open its
//   later pages stay when the server's count proves them whole; otherwise the list is that one page.
import type { MutationKey, QueryClient } from "@tanstack/react-query";
import { historyQueryKey, mergeFreshIntoPages, upsertIntoPages, withHeldInPage, withUnsaved } from "@4core/core/history-pages";
import type { WorkoutEntry } from "@4core/core/programmes";
import { withHeld, workoutsReadRange } from "@4core/core/workout-outbox";

export type HistoryPage<C> = { workouts: WorkoutEntry[]; next: C | null; total: number | null };
type ListData<C> = { pages: HistoryPage<C>[]; pageParams: (C | null)[] };

/** The key of the most recent 200. Not the list's key, and not the single list's key from before paging. */
export const recentHistoryKey = (uid: string) => [uid, "train", "history", "recent"] as const;

/**
 * Puts a fresh read of the most recent workouts into the list. A next page in flight is waited for first: it was
 * started from the old pages and would land on top of the new ones. The list is open while anything shows it.
 */
export async function mergeIntoList<C>(client: QueryClient, uid: string, fresh: HistoryPage<C>): Promise<void> {
  const key = historyQueryKey(uid);
  const query = client.getQueryCache().find({ queryKey: key, exact: true });
  if (query?.promise) await query.promise.catch(() => undefined);
  const open = (query?.getObserversCount() ?? 0) > 0;
  client.setQueryData<ListData<C>>(key, (d) => mergeFreshIntoPages(d?.pages ?? [], d?.pageParams ?? [], fresh, open));
}

const upsert = (list: WorkoutEntry[], entry: WorkoutEntry) => [entry, ...list.filter((w) => w.id !== entry.id)];

/**
 * A finish's optimistic step: Today's week reads, Recent and the History list show the workout straight away, offline
 * too. Only reads that already have data are changed. A read not loaded yet is left alone, never made from the one
 * workout: at launch the saved cache may not be restored yet, and TanStack's hydrate keeps a newer read over the saved
 * one, so a read made here would hide the restored list. A read loaded later lays the member's held workouts over the
 * server's (withHeld for a week, withHeldInPage for Recent and the History list), and the reads restored from the
 * saved cache get them once restored (showHeld in lib/workout-outbox.ts), so nothing is lost by waiting. Only a read about to be changed has its fetch cancelled, so a
 * first load still in flight carries on.
 */
export async function showFinishedInCache(client: QueryClient, uid: string, entry: WorkoutEntry): Promise<void> {
  const loaded = (key: readonly unknown[]) => client.getQueryData(key) !== undefined;
  const weeks = client.getQueriesData<WorkoutEntry[]>({ queryKey: [uid, "workouts"] }).filter(([, data]) => data !== undefined).map(([key]) => key);
  await Promise.all([...weeks, ...[recentHistoryKey(uid)].filter(loaded)].map((key) => client.cancelQueries({ queryKey: key, exact: true })));
  // Only into a week whose own dates contain the workout (withHeld with the read's range): a workout from last week,
  // still held, never counts in this week.
  for (const key of weeks) client.setQueryData<WorkoutEntry[]>(key, (old) => (old ? withHeld(old, [entry], workoutsReadRange(key)) : old));
  client.setQueryData<HistoryPage<unknown>>(recentHistoryKey(uid), (old) =>
    old ? { ...old, workouts: upsert(old.workouts, entry), total: old.total === null ? null : old.total + (old.workouts.some((w) => w.id === entry.id) ? 0 : 1) } : old,
  );
  client.setQueryData<ListData<unknown>>(historyQueryKey(uid), (old) => (old ? { pages: upsertIntoPages(old.pages, entry), pageParams: old.pageParams } : old));
}

/**
 * Whether a finish for this workout is still on its way to the server: queued, paused offline or running. A finish
 * that failed for good does not count.
 */
export function finishOnItsWay(client: QueryClient, mutationKey: MutationKey) {
  return (id: string) => client.getMutationCache().findAll({ mutationKey, status: "pending" }).some((m) => (m.state.variables as { entry?: { id?: string } } | undefined)?.entry?.id === id);
}

/**
 * The most recent 200, read the normal way. `read(null)` reads the first page. `unsaved(id)`: a finish for that workout
 * is still on its way to the server, so a read that lands first keeps it. `held()`: this member's finished workouts
 * held on the phone, laid in whether or not the read had them before (withHeldInPage), so a read made fresh, with no
 * saved cache, still shows a workout waiting for the server.
 */
export function recentHistoryOptions<C>(client: QueryClient, uid: string | null, read: (after: C | null) => Promise<HistoryPage<C>>, unsaved: (id: string) => boolean = () => false, held: () => Promise<readonly WorkoutEntry[]> = async () => []) {
  return {
    queryKey: recentHistoryKey(uid ?? "-"),
    queryFn: async () => {
      const fresh = await read(null);
      const page = withHeldInPage(withUnsaved(client.getQueryData<HistoryPage<C>>(recentHistoryKey(uid ?? "-")), fresh, unsaved), await held());
      if (uid) await mergeIntoList(client, uid, page);
      return page;
    },
    enabled: uid !== null,
  };
}

/**
 * Reads of older workouts (the list's pages, one workout by id) give up after this long, then try once more at once:
 * a hung or refused connection reaches “Couldn’t load” and Try again in about 10 seconds, not 30 or more. Other reads
 * keep the app's usual retries.
 */
export const OLDER_READ_LIMIT_MS = 5_000;
export const olderReadRetry = { retry: 1, retryDelay: 0 } as const;

/** The read, or a failure once `ms` have passed without an answer. */
export function withTimeLimit<T>(read: Promise<T>, ms: number = OLDER_READ_LIMIT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out")), ms);
  });
  return Promise.race([read, late]).finally(() => clearTimeout(timer));
}

/** The History list in pages. It reads its own first page only when it has none (Recent usually gives it one). */
export function historyListOptions<C>(uid: string | null, read: (after: C | null) => Promise<HistoryPage<C>>, limitMs: number = OLDER_READ_LIMIT_MS, held: () => Promise<readonly WorkoutEntry[]> = async () => []) {
  return {
    queryKey: historyQueryKey(uid ?? "-"),
    // Older pages only. The first page is the read of 200 that Recent makes too, which may be slow on a slow
    // connection: it is never cut short, so the list never gives up before it has anything to show. Its first page
    // has the member's held workouts laid in, as Recent has.
    queryFn: async ({ pageParam }: { pageParam: C | null }) => (pageParam === null ? withHeldInPage(await read(null), await held()) : withTimeLimit(read(pageParam), limitMs)),
    ...olderReadRetry,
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
