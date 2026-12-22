// Workout history as two queries (lib/history-refresh.ts), driven with a real QueryClient: the most recent 200 are
// read the normal way for the rules, and the History list keeps every page it loaded through a return to the app, a
// second reader mounting and a refresh, with its first page kept fresh.
import { afterEach, describe, expect, test } from "bun:test";
import { focusManager, InfiniteQueryObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import type { WorkoutEntry } from "@4core/core/programmes";
import { historyListOptions, mergeIntoList, pickHistoryWorkout, recentHistoryKey, recentHistoryOptions, workoutLookupState, type HistoryPage } from "../src/lib/history-refresh";
import { historyQueryKey, loadedWorkouts } from "@4core/core/history-pages";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const STALE = 30;

// Workouts one a day, newest first; the cursor is the index to start after.
const day = (i: number) => `2026-${String(12 - Math.floor(i / 28)).padStart(2, "0")}-${String(28 - (i % 28)).padStart(2, "0")}`;
const workout = (i: number, title = `w${i}`) => ({ id: `id-${String(1000 - i).padStart(4, "0")}`, date: day(i), finishedAt: 1_000_000 - i, title }) as unknown as WorkoutEntry;

function server(count: number) {
  const s = { list: Array.from({ length: count }, (_, i) => workout(i)), calls: [] as Array<number | null>, fail: false };
  const read = async (after: number | null): Promise<HistoryPage<number>> => {
    s.calls.push(after);
    await wait(1);
    if (s.fail) throw new Error("offline");
    const start = after ?? 0;
    const size = after === null ? 4 : 3;
    const workouts = s.list.slice(start, start + size);
    return { workouts, next: start + size < s.list.length ? start + size : null, total: after === null ? s.list.length : null };
  };
  return { s, read };
}

let cleanup: Array<() => void> = [];
afterEach(() => {
  for (const f of cleanup) f();
  cleanup = [];
  focusManager.setFocused(undefined);
});

/** The Train screen with History open: the most recent query and the list, each observed. */
function openList(client: QueryClient, read: (after: number | null) => Promise<HistoryPage<number>>) {
  const recent = new QueryObserver(client, recentHistoryOptions(client, "u", read));
  const list = new InfiniteQueryObserver(client, historyListOptions("u", read));
  cleanup.push(recent.subscribe(() => undefined), list.subscribe(() => undefined));
  return { recent, list };
}

const pages = (client: QueryClient) => client.getQueryData<{ pages: HistoryPage<number>[] }>(historyQueryKey("u"))?.pages ?? [];
const titles = (client: QueryClient) => loadedWorkouts(pages(client)).map((w) => w.title);

async function threePages(count = 20) {
  const { s, read } = server(count);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: STALE } } });
  client.mount();
  cleanup.push(() => client.unmount(), () => client.clear());
  const screen = openList(client, read);
  await wait(15);
  await screen.list.fetchNextPage();
  await screen.list.fetchNextPage();
  expect(pages(client).length).toBe(3);
  return { s, client, screen, read };
}

describe("the History list keeps its pages", () => {
  test("a return to the app after the stale time keeps 3 pages, and the first page is fresh", async () => {
    const { s, client } = await threePages();
    await wait(STALE + 10);
    // A workout lands on the server from another phone, and one is renamed.
    s.list = [workout(-1, "new"), ...s.list.map((w, i) => (i === 0 ? { ...w, title: "renamed" } : w))];
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await wait(20);
    expect(pages(client).length).toBe(3);
    expect(titles(client).slice(0, 3)).toEqual(["new", "renamed", "w1"]);
    // Nothing lost between the first page and the second, and nothing twice.
    expect(titles(client)).toEqual(["new", "renamed", ...Array.from({ length: 9 }, (_, i) => `w${i + 1}`)]);
    // Only the first page was read again.
    expect(s.calls.slice(4)).toEqual([null]);
  });

  test("a second reader mounting after the stale time keeps 3 pages", async () => {
    const { s, client, read } = await threePages();
    await wait(STALE + 10);
    s.list = [workout(-1, "new"), ...s.list];
    // A workout screen opens: another observer of each query.
    const second = openList(client, read);
    await wait(20);
    expect(pages(client).length).toBe(3);
    expect(titles(client)[0]).toBe("new");
    expect(second.list.getCurrentResult().data?.pages.length).toBe(3);
    // The rules' reader is as fresh as before paging: read again on mount once stale.
    expect(client.getQueryData<HistoryPage<number>>(recentHistoryKey("u"))?.workouts[0]?.title).toBe("new");
  });

  test("a refresh while a next page loads: the page lands, then the fresh first page goes on top", async () => {
    const { s, client, screen } = await threePages();
    s.list = [workout(-1, "new"), ...s.list];
    const next = screen.list.fetchNextPage();
    await client.refetchQueries({ queryKey: recentHistoryKey("u"), exact: true });
    await next;
    expect(pages(client).length).toBe(4);
    expect(titles(client)[0]).toBe("new");
    expect(new Set(titles(client)).size).toBe(titles(client).length);
  });

  test("a failed refresh leaves the list as it was", async () => {
    const { s, client } = await threePages();
    s.fail = true;
    await client.refetchQueries({ queryKey: recentHistoryKey("u"), exact: true }).catch(() => undefined);
    expect(pages(client).length).toBe(3);
  });

  test("a list with no pages yet starts from the most recent read", async () => {
    const { read } = server(10);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await mergeIntoList(client, "u", await read(null));
    expect(pages(client).length).toBe(1);
    client.clear();
  });
});

describe("one workout on its own screen", () => {
  test("a workout found on page 3 stays shown through a refresh that drops the list to one page", async () => {
    const { client } = await threePages();
    const id = workout(9).id;
    const inList = loadedWorkouts(pages(client)).find((w) => w.id === id) ?? null;
    const first = pickHistoryWorkout({ id, inList, single: undefined, shown: null, listReady: true });
    expect(first.workout?.id).toBe(id);
    // Pull to refresh from the top, then the list holds only its first page.
    client.setQueryData<{ pages: HistoryPage<number>[]; pageParams: unknown[] }>(historyQueryKey("u"), (d) => (d ? { pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) } : d));
    const after = loadedWorkouts(pages(client)).find((w) => w.id === id) ?? null;
    expect(after).toBeNull();
    const kept = pickHistoryWorkout({ id, inList: after, single: undefined, shown: { id, workout: first.workout! }, listReady: true });
    expect(kept.workout?.id).toBe(id);
    expect(kept.needsSingle).toBe(false);
  });

  test("a workout the list does not hold is read on its own and shown", () => {
    const w = workout(40);
    const asked = pickHistoryWorkout({ id: w.id, inList: null, single: undefined, shown: null, listReady: true });
    expect(asked).toEqual({ workout: null, needsSingle: true });
    const read = pickHistoryWorkout({ id: w.id, inList: null, single: w, shown: null, listReady: true });
    expect(read.workout).toBe(w);
    // Not asked before the list has loaded, and a different workout's copy is never shown.
    expect(pickHistoryWorkout({ id: w.id, inList: null, single: undefined, shown: null, listReady: false }).needsSingle).toBe(false);
    expect(pickHistoryWorkout({ id: w.id, inList: null, single: undefined, shown: { id: "other", workout: workout(1) }, listReady: true }).workout).toBeNull();
  });

  test("loading, a failed read and not found are told apart", () => {
    const base = { found: false, listPending: false, listError: false, needsSingle: true, singlePending: false, singleError: false };
    expect(workoutLookupState({ ...base, found: true, listError: true })).toBe("shown");
    expect(workoutLookupState({ ...base, listPending: true })).toBe("loading");
    expect(workoutLookupState({ ...base, singlePending: true })).toBe("loading");
    expect(workoutLookupState({ ...base, singleError: true })).toBe("error");
    expect(workoutLookupState({ ...base, needsSingle: false, listError: true })).toBe("error");
    expect(workoutLookupState(base)).toBe("not-found");
  });
});
