// Train > History in pages: the rules for the phone's cache of a member's finished workouts, read a page at a time
// (listWorkoutHistoryPage in packages/api). The first page is the most recent HISTORY_FIRST_PAGE workouts, which is
// what every rule that reads history (previous weights, PRs, the muscle map, adaptive training, event plans,
// benchmarks) has always read, and still reads, as its own query on the phone: only the History list and the screens
// it opens see later pages. Each read of the most recent workouts is merged into the list (mergeFreshIntoPages).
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

/**
 * Where workout a sits against b in the list, as the server orders it: newest day, then latest finish, then id.
 * 1: a comes first. -1: b comes first. 0: the same workout. null: they finish in the same millisecond, and the phone
 * cannot tell their order (the server orders by the microsecond), so a caller must not rely on either side.
 */
export function compareWorkouts(a: WorkoutEntry, b: WorkoutEntry): 1 | -1 | 0 | null {
  if (a.id === b.id) return 0;
  if (a.date !== b.date) return a.date > b.date ? 1 : -1;
  const fa = a.finishedAt ?? 0;
  const fb = b.finishedAt ?? 0;
  if (fa !== fb) return fa > fb ? 1 : -1;
  return null;
}

/**
 * A fresh read of the most recent workouts, with any workout the phone holds whose finish is still on its way to the
 * server (`unsaved`: queued or running) put back in its place. So a read that lands between the finish on the phone and
 * the save on the server never takes the workout away, whatever day it was logged for. A finish that failed for good is
 * not kept. One older than the whole read is left out while there is more after the read: its place is further down.
 */
export function withUnsaved<P extends HistoryPageLike & { next: unknown }>(old: P | undefined, fresh: P, unsaved: (id: string) => boolean): P {
  if (!old) return fresh;
  const ids = new Set(fresh.workouts.map((w) => w.id));
  // The phone's copy wins over the server's while its finish is still on its way: the server may have the workout
  // closed at an earlier set.
  const mine = new Map(old.workouts.filter((w) => ids.has(w.id) && unsaved(w.id)).map((w) => [w.id, w]));
  const oldest = fresh.workouts.at(-1);
  const keep = old.workouts.filter((w) => !ids.has(w.id) && unsaved(w.id) && (fresh.next == null || !oldest || compareWorkouts(w, oldest) !== -1));
  if (!keep.length && !mine.size) return fresh;
  const workouts = fresh.workouts.map((w) => mine.get(w.id) ?? w);
  if (!keep.length) return { ...fresh, workouts };
  for (const w of keep) {
    const at = workouts.findIndex((x) => compareWorkouts(w, x) === 1);
    workouts.splice(at === -1 ? workouts.length : at, 0, w);
  }
  return { ...fresh, workouts, total: fresh.total === null ? null : fresh.total + keep.length };
}

/**
 * A read of the most recent workouts with the member's finished workouts still held on the phone laid in, as withHeld
 * does for a week: a held copy replaces the server's row by id, and one the server does not list yet goes in its place
 * by date (only within what this page covers). `held` must be this member's only. Each counts once.
 */
export function withHeldInPage<P extends HistoryPageLike & { next: unknown }>(fresh: P, held: readonly WorkoutEntry[]): P {
  if (!held.length) return fresh;
  return withUnsaved({ ...fresh, workouts: [...held] }, fresh, () => true);
}

/**
 * The History list's pages after the most recent workouts were read again.
 * - Not open, or only one page: the fresh read is the list. Its cursor is its own last row.
 * - Open with later pages: the member keeps their place. The fresh read is the first page, and every loaded workout
 *   older than all of it stays, in the pages it was in. The old first page's older rows become a page of their own,
 *   which ends where the second page starts, so the next cursor is always the oldest row shown above it.
 * Later pages are kept only when the server's count proves nothing changed below the fresh read since they were read:
 * the count below it must be what it was. Otherwise (a past-dated import, a workout deleted further down, more new
 * workouts than one read holds) they go and the list reads on from the fresh page, so nothing is ever skipped. That
 * also drops them when a workout finishes in the same millisecond as the fresh read's last row, whose side the phone
 * cannot tell.
 */
export function mergeFreshIntoPages<P extends HistoryPageLike & { next: N | null }, N>(
  pages: readonly P[],
  pageParams: readonly (N | null)[],
  fresh: P,
  open: boolean,
): { pages: P[]; pageParams: (N | null)[] } {
  const restart = { pages: [fresh], pageParams: [null] };
  const oldest = fresh.workouts.at(-1);
  const before = pages[0]?.total;
  if (!open || pages.length <= 1 || !oldest || fresh.next == null || before == null || fresh.total == null) return restart;
  const loaded = loadedWorkouts(pages);
  const sides = loaded.map((w) => compareWorkouts(w, oldest));
  if (sides.includes(null)) return restart;
  const atOrAbove = sides.filter((s) => s !== -1).length;
  if (atOrAbove === loaded.length) return restart;
  if (before - atOrAbove !== fresh.total - fresh.workouts.length) return restart;
  const below = (p: P): P => ({ ...p, workouts: p.workouts.filter((w) => compareWorkouts(w, oldest) === -1) });
  const rest = pages.map(below);
  const first = { ...rest[0]!, total: null };
  const keepFirst = first.workouts.length > 0;
  return {
    pages: [fresh, ...(keepFirst ? [first] : []), ...rest.slice(1)],
    pageParams: [null, ...(keepFirst ? [fresh.next] : []), ...pageParams.slice(1)],
  };
}

/** How many workouts the list says the member has: the server's count, and never fewer than the list shows. */
export function historyTotal(pages: readonly HistoryPageLike[] | undefined): number {
  return Math.max(pages?.[0]?.total ?? 0, loadedWorkouts(pages).length);
}

/**
 * The row under the last workout in the list: loading the next page, a retry after a page failed, the end once the
 * oldest workout is in. While there is more, it always says loading: it sits under the last row, so the member sees it
 * only near the end, where the next page is on its way (a fast flick can stop there before the read starts).
 */
export type HistoryFooter = "loading" | "error" | "end" | null;

export function historyFooter(s: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; count: number; known: boolean; isFetching: boolean }): HistoryFooter {
  if (s.count === 0) return null;
  if (s.isFetchingNextPage) return "loading";
  if (s.isFetchNextPageError) return "error";
  if (s.hasNextPage) return "loading";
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
 * Whether History says “No workouts yet”: only once the server has said so. Never while a read is still on its way, and
 * never because a read failed, so a member with workouts is never told they have none.
 */
export function showNoWorkouts(s: { count: number; known: boolean }): boolean {
  return s.count === 0 && s.known;
}

/**
 * What History shows before it has any rows, and once it has them:
 * - "list": at least one workout to show (saved on the phone or read), whatever any read since has done. A failed
 *   refresh over saved rows keeps the rows; the row under the list and pull to refresh say what failed.
 * - "empty": the server said there are none (“No workouts yet”). Only then.
 * - "loading": the first read is on its way, or about to start.
 * - "error": the first read failed, or the phone is offline (`isPaused`), and nothing is saved: a message and Try
 *   again. Offline wins over a read on its way: Try again while offline keeps the message, not “Loading”, until the
 *   connection is back and the read can run.
 * Never “No workouts yet” or a count of 0 unless the server said so.
 * A first read that has been loading for HISTORY_FIRST_READ_WAIT_MS (`waitedTooLong`) is an error too, so a read that
 * never finishes ends in Try again, not a spinner with no way out.
 */
export type HistoryFirstRead = "list" | "empty" | "loading" | "error";

/** How long History's first read may load before it says it could not load, with Try again. */
export const HISTORY_FIRST_READ_WAIT_MS = 15_000;

export function historyFirstRead(s: { count: number; known: boolean; isFetching: boolean; isError: boolean; isPaused?: boolean; waitedTooLong?: boolean }): HistoryFirstRead {
  if (s.count > 0) return "list";
  if (showNoWorkouts(s)) return "empty";
  if (s.isPaused) return "error";
  if (s.waitedTooLong) return "error";
  if (s.isFetching) return "loading";
  if (s.isError) return "error";
  return "loading";
}

/**
 * Why the first read shows could-not-load: "slow" when it is only the wait running out (the read may still be on its
 * way, so “Check your connection.” might be untrue), "offline" when the phone is offline or the read failed.
 */
export function historyFirstReadError(s: { isError: boolean; isPaused?: boolean; waitedTooLong?: boolean }): "slow" | "offline" {
  if (s.isPaused || s.isError) return "offline";
  return s.waitedTooLong ? "slow" : "offline";
}

/**
 * One run at a time: while `run`’s promise is on its way, calling again returns that same promise and starts nothing.
 * For Try again, so two taps in the same frame make one read, never two where the second cancels the first.
 */
export function singleFlight<T>(run: () => Promise<T>): () => Promise<T> {
  let current: Promise<T> | null = null;
  return () => {
    if (current) return current;
    const p = run().finally(() => {
      if (current === p) current = null;
    });
    current = p;
    return p;
  };
}

/**
 * Whether the list may ask for the next page now: open, with more to read, and no page already on its way. After a
 * failed page it waits for Try again, so scrolling never retries on its own.
 */
export function canLoadMoreHistory(s: { open: boolean; hasNextPage: boolean; isFetching: boolean; isFetchNextPageError: boolean }): boolean {
  return s.open && s.hasNextPage && !s.isFetching && !s.isFetchNextPageError;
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
 * Whether the History list asks for its next page, given what made it look (`scroll`: the member scrolled; `content`:
 * the list grew or shrank under a still finger) and the list's height when it last asked (`askedAt`).
 * - A scroll within two screens of the end asks once for each list height: stopping there loads one page, not every page.
 *   Scrolling away clears it.
 * - A list that grew asks again only if its end is still on screen, so a member resting at the very bottom is never left
 *   with a loading row and nothing coming. Each page is longer than a screen, so this asks at most once in a row.
 */
export function nearEndAsk(askedAt: number | null, m: { offsetY: number; viewHeight: number; contentHeight: number }, cause: "scroll" | "content"): { ask: boolean; askedAt: number | null } {
  const near = nearListEnd(m, cause === "scroll" ? m.viewHeight * 2 : 0);
  if (!near) return { ask: false, askedAt: cause === "scroll" ? null : askedAt };
  if (askedAt === m.contentHeight) return { ask: false, askedAt };
  return { ask: true, askedAt: m.contentHeight };
}

/**
 * The first page only, for the phone's saved cache when the member leaves the list: later pages are read again when
 * they are wanted, so the saved copy and a refetch stay the size they have always been.
 */
export function firstPageOnly<P, Q>(data: { pages: P[]; pageParams: Q[] } | undefined): { pages: P[]; pageParams: Q[] } | undefined {
  if (!data || data.pages.length <= 1) return data;
  return { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) };
}
