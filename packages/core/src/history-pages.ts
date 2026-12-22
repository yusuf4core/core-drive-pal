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

export function historyFooter(s: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; count: number }): HistoryFooter {
  if (s.count === 0) return null;
  if (s.isFetchingNextPage) return "loading";
  if (s.isFetchNextPageError) return "error";
  return s.hasNextPage ? null : "end";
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
