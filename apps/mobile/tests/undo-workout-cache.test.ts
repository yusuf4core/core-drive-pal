// A workout logged from + Log, then undone, with Train > History open in pages (#120): driven with a real
// QueryClient against a simulated server, as tests/history-refresh.test.ts does. History shows the right rows and
// count at once, keeps the member's place, and never reads its later pages again.
import { afterEach, describe, expect, test } from "bun:test";
import { InfiniteQueryObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import type { WorkoutEntry } from "@4core/core/programmes";
import { HISTORY_FIRST_PAGE, HISTORY_PAGE, historyQueryKey, historyTotal, loadedWorkouts, upsertIntoPages } from "@4core/core/history-pages";
import { historyListOptions, recentHistoryKey, recentHistoryOptions, type HistoryPage } from "../src/lib/history-refresh";
import { refreshAfterRemove, removeFromWorkoutCaches } from "../src/lib/undo-workout-cache";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const UID = "u";

let made = 0;
function workout(day: number, title = `w${made}`) {
  made += 1;
  const date = new Date(Date.UTC(2020, 0, 1 + day)).toISOString().slice(0, 10);
  return { id: `id-${String(made).padStart(6, "0")}`, date, finishedAt: Date.UTC(2020, 0, 1 + day, 10) + made * 1000, title } as unknown as WorkoutEntry;
}
type Cursor = { date: string; finishedAt: number; id: string };
const order = (a: WorkoutEntry, b: WorkoutEntry) => (a.id === b.id ? 0 : a.date !== b.date ? (a.date > b.date ? -1 : 1) : (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || (a.id > b.id ? -1 : 1));

function server(initial: WorkoutEntry[]) {
  const s = { rows: [...initial], calls: [] as Array<Cursor | null> };
  const read = async (after: Cursor | null): Promise<HistoryPage<Cursor>> => {
    s.calls.push(after);
    await wait(1);
    const sorted = [...s.rows].sort(order);
    const from = after ? sorted.filter((w) => order(w, after as unknown as WorkoutEntry) > 0) : sorted;
    const limit = after ? HISTORY_PAGE : HISTORY_FIRST_PAGE;
    const workouts = from.slice(0, limit);
    const last = workouts.at(-1);
    return { workouts, next: from.length > limit && last ? { date: last.date, finishedAt: last.finishedAt ?? 0, id: last.id } : null, total: after ? null : s.rows.length };
  };
  return { s, read };
}

let cleanup: Array<() => void> = [];
afterEach(() => {
  for (const f of cleanup.reverse()) f();
  cleanup = [];
});

/** Train > History open: the list and the most recent workouts beside it (useWorkoutHistoryList mounts both). */
async function openHistory(rows: WorkoutEntry[]) {
  const srv = server(rows);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30 } } });
  client.mount();
  const recent = new QueryObserver(client, recentHistoryOptions(client, UID, srv.read));
  const list = new InfiniteQueryObserver(client, historyListOptions(UID, srv.read));
  const offs = [recent.subscribe(() => undefined), list.subscribe(() => undefined)];
  cleanup.push(() => offs.forEach((o) => o()), () => client.unmount(), () => client.clear());
  await wait(15);
  await list.fetchNextPage();
  return { client, srv, list };
}
const pages = (client: QueryClient) => client.getQueryData<{ pages: HistoryPage<Cursor>[] }>(historyQueryKey(UID))?.pages ?? [];
const shown = (client: QueryClient) => loadedWorkouts(pages(client)).map((w) => w.id);
const recentIds = (client: QueryClient) => client.getQueryData<HistoryPage<Cursor>>(recentHistoryKey(UID))?.workouts.map((w) => w.id) ?? [];

/** What the finish does on the phone (registerTrainMutations in data/train.ts), then on the server. */
function logWorkout(client: QueryClient, srv: ReturnType<typeof server>, entry: WorkoutEntry) {
  client.setQueryData<HistoryPage<Cursor>>(recentHistoryKey(UID), (old) => (old ? { ...old, workouts: [entry, ...old.workouts], total: old.total === null ? null : old.total + 1 } : old));
  client.setQueryData<{ pages: HistoryPage<Cursor>[]; pageParams: unknown[] }>(historyQueryKey(UID), (old) => ({ pages: upsertIntoPages(old?.pages, entry), pageParams: old?.pageParams ?? [null] }));
  srv.s.rows.push(entry);
}

describe("a workout logged from + Log, then undone, with Train > History open", () => {
  test("leaves History and its count at once, then the refresh keeps the member's place and reads only the first page", async () => {
    const { client, srv } = await openHistory(Array.from({ length: 230 }, (_, i) => workout(i)));
    const before = shown(client);
    expect(before.length).toBe(230);
    const walk = workout(500, "Walk");
    logWorkout(client, srv, walk);
    // The finish has landed and its own read of the most recent workouts has merged in.
    await client.refetchQueries({ queryKey: recentHistoryKey(UID), exact: true });
    await wait(5);
    expect(shown(client)).toEqual([walk.id, ...before]);
    expect(historyTotal(pages(client))).toBe(231);

    // Undo: gone at once, before the delete reaches the server, and the count says so.
    await removeFromWorkoutCaches(client, UID, walk.id);
    expect(shown(client)).toEqual(before);
    expect(recentIds(client)).not.toContain(walk.id);
    expect(historyTotal(pages(client))).toBe(230);

    // The delete lands; the refresh reads the most recent workouts once, never the list's later pages.
    srv.s.rows = srv.s.rows.filter((w) => w.id !== walk.id);
    const calls = srv.s.calls.length;
    await refreshAfterRemove(client, UID);
    await wait(10);
    expect(srv.s.calls.slice(calls)).toEqual([null]);
    expect(shown(client)).toEqual(before);
    // Not dropped back to one page: the count the list held still agreed with the server's.
    expect(pages(client).length).toBeGreaterThan(1);
    expect(historyTotal(pages(client))).toBe(230);
  });

  test("undoing the only workout: no rows and a count of 0, so History says “No workouts yet”", async () => {
    const { client, srv } = await openHistory([]);
    const walk = workout(600, "Walk");
    logWorkout(client, srv, walk);
    expect(shown(client)).toEqual([walk.id]);
    await removeFromWorkoutCaches(client, UID, walk.id);
    expect(shown(client)).toEqual([]);
    expect(pages(client)[0]?.total).toBe(0);
  });

  test("a delete that fails: the workout comes back on the refresh", async () => {
    const { client, srv } = await openHistory(Array.from({ length: 5 }, (_, i) => workout(700 + i)));
    const walk = workout(800, "Walk");
    logWorkout(client, srv, walk);
    await removeFromWorkoutCaches(client, UID, walk.id);
    expect(shown(client)).not.toContain(walk.id);
    // The server still has it.
    await refreshAfterRemove(client, UID);
    await wait(10);
    expect(shown(client)[0]).toBe(walk.id);
    expect(historyTotal(pages(client))).toBe(6);
  });
});
