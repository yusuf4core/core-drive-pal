// Train > History in pages: the rules for the phone's cache of a member's finished workouts, read a page at a time
// (listWorkoutHistoryPage in packages/api). The first page is the most recent HISTORY_FIRST_PAGE workouts, which is
// what every rule that reads history (previous weights, PRs, the muscle map, adaptive training, event plans,
// benchmarks) has always read, and still reads: only the History list and the screens it opens see later pages.
import type { WorkoutEntry } from "./programmes";

/** The first page: the most recent workouts, as every reader of history has read them. */
export const HISTORY_FIRST_PAGE = 200;
/** Each later page, loaded as the member scrolls the History list. */
export const HISTORY_PAGE = 50;

/** A page as the phone keeps it: its workouts, and the first page's count of every finished workout. */
export type HistoryPageLike = { workouts: WorkoutEntry[]; total: number | null };

/** How many workouts a page reads: the first page (no cursor) is the larger one. */
export function historyPageSize(after: unknown): number {
  return after == null ? HISTORY_FIRST_PAGE : HISTORY_PAGE;
}

/** What the rules read: the first page alone, never more because the member scrolled the list. */
export function recentWorkouts(pages: readonly HistoryPageLike[] | undefined): WorkoutEntry[] {
  return pages?.[0]?.workouts ?? [];
}

/** Every workout loaded so far, newest first, each once (a workout saved on the phone can sit on two pages). */
export function loadedWorkouts(pages: readonly HistoryPageLike[] | undefined): WorkoutEntry[] {
  const seen = new Set<string>();
  const out: WorkoutEntry[] = [];
  for (const page of pages ?? []) {
    for (const w of page.workouts) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      out.push(w);
    }
  }
  return out;
}

/**
 * A workout just finished on the phone, before the server has it: first on the first page, out of every other page,
 * and counted once more if it is new. The server's pages replace this when they are read again.
 */
export function upsertIntoPages<P extends HistoryPageLike>(pages: readonly P[] | undefined, entry: WorkoutEntry): P[] {
  const list = pages?.length ? pages : [{ workouts: [], total: null } as unknown as P];
  const isNew = !list.some((p) => p.workouts.some((w) => w.id === entry.id));
  return list.map((p, i) => ({
    ...p,
    workouts: i === 0 ? [entry, ...p.workouts.filter((w) => w.id !== entry.id)] : p.workouts.filter((w) => w.id !== entry.id),
    ...(i === 0 && p.total !== null && isNew ? { total: p.total + 1 } : {}),
  }));
}

/** How many workouts the list says the member has: the server's count, and never fewer than the list shows. */
export function historyTotal(pages: readonly HistoryPageLike[] | undefined): number {
  return Math.max(pages?.[0]?.total ?? 0, loadedWorkouts(pages).length);
}

/**
 * The row under the last workout in the list: loading the next page, a retry after a page failed, the end once the
 * oldest workout is in, or nothing while there is more to load but nothing is happening yet.
 */
export type HistoryFooter = "loading" | "error" | "end" | null;

export function historyFooter(s: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; count: number; known: boolean; isFetching: boolean }): HistoryFooter {
  if (s.count === 0) return null;
  if (s.isFetchingNextPage) return "loading";
  if (s.isFetchNextPageError) return "error";
  if (s.hasNextPage) return null;
  // Only a page the server sent can say it is the last: a workout just finished on the phone, before the first read,
  // is one page with nothing after it, which proves nothing.
  if (!s.known) return s.isFetching ? "loading" : null;
  return "end";
}

/** Whether the first page came from the server (it carries the count), not only from a workout saved on the phone. */
export function historyKnown(pages: readonly HistoryPageLike[] | undefined): boolean {
  return pages?.[0]?.total != null;
}

/**
 * Whether the list may ask for the next page now: open, with more to read, and nothing else fetching. A next-page read
 * started during a refresh cancels the refresh (TanStack Query), so a workout just finished, a check-in or a return to
 * the app could leave the old copy. After a failed page it waits for Try again, so scrolling never retries on its own.
 */
export function canLoadMoreHistory(s: { open: boolean; hasNextPage: boolean; isFetching: boolean; isFetchNextPageError: boolean }): boolean {
  return s.open && s.hasNextPage && !s.isFetching && !s.isFetchNextPageError;
}

/**
 * What a focus, reconnect or mount does to the history, which the rules read too, so it is never left stale:
 * - one page (or none): TanStack Query's own refetch, when stale, as for any query;
 * - more than one page and stale: the first page read again and the rest dropped (refreshHistory), never every loaded
 *   page one after another;
 * - more than one page and fresh: nothing.
 */
export type HistoryEventAction = "refetch" | "first-page" | "none";

export function historyEventAction(pageCount: number, stale: boolean): HistoryEventAction {
  if (pageCount <= 1) return "refetch";
  return stale ? "first-page" : "none";
}

/** The history cache's key on the phone (trainKeys.history in the app is this). */
export function historyQueryKey(uid: string) {
  return [uid, "train", "history", "pages"] as const;
}

/** Whether a key is historyQueryKey's, for any member. */
export function isHistoryQueryKey(key: readonly unknown[]): boolean {
  return key.length === 4 && key[1] === "train" && key[2] === "history" && key[3] === "pages";
}

/**
 * The saved copy of the cache on the phone keeps only the first history page, so it never grows with scrolling.
 * `isHistory` picks the history query by its key.
 */
export function savedWithFirstPageOnly<Q extends { queryKey: readonly unknown[]; state: { data?: unknown } }>(queries: Q[], isHistory: (key: readonly unknown[]) => boolean): Q[] {
  return queries.map((q) => (isHistory(q.queryKey) ? { ...q, state: { ...q.state, data: firstPageOnly(q.state.data as { pages: unknown[]; pageParams: unknown[] } | undefined) } } : q));
}

/**
 * Whether the list's end is near enough to load the next page: within `threshold` points of the bottom (about two
 * screens, so the next page is usually in before the member reaches it).
 */
export function nearListEnd(m: { offsetY: number; viewHeight: number; contentHeight: number }, threshold = m.viewHeight * 2): boolean {
  return m.contentHeight > 0 && m.offsetY + m.viewHeight >= m.contentHeight - threshold;
}

/**
 * The first page only, for the phone's saved cache when the member leaves the list: later pages are read again when
 * they are wanted, so the saved copy and a refetch stay the size they have always been.
 */
export function firstPageOnly<P, Q>(data: { pages: P[]; pageParams: Q[] } | undefined): { pages: P[]; pageParams: Q[] } | undefined {
  if (!data || data.pages.length <= 1) return data;
  return { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) };
}
