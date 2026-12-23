// Workout history as two queries (lib/history-refresh.ts), driven with a real QueryClient against a simulated server:
// the most recent 200 are read the normal way for the rules, and the History list keeps the member's place while it
// is open, never grows or keeps stale rows in the saved copy, and never skips a workout.
import { afterEach, describe, expect, test } from "bun:test";
import { dehydrate, focusManager, hydrate, InfiniteQueryObserver, QueryClient, QueryObserver, type DehydratedState } from "@tanstack/react-query";
import type { WorkoutEntry } from "@4core/core/programmes";
import { finishOnItsWay, historyListOptions, mergeIntoList, pickHistoryWorkout, recentHistoryKey, recentHistoryOptions, workoutLookupState, type HistoryPage } from "../src/lib/history-refresh";
import { HISTORY_FIRST_PAGE, HISTORY_PAGE, historyFooter, historyKnown, historyQueryKey, historyTotal, isHistoryQueryKey, loadedWorkouts, nearEndAsk, savedWithFirstPageOnly } from "@4core/core/history-pages";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const STALE = 30;

// A workout `n` days after 2020-01-01 at hour `h`, finishing at a whole second so two never share a millisecond.
let made = 0;
function workout(day: number, title = `w${made}`) {
  made += 1;
  const date = new Date(Date.UTC(2020, 0, 1 + day)).toISOString().slice(0, 10);
  const finishedAt = Date.UTC(2020, 0, 1 + day, 10) + made * 1000;
  return { id: `id-${String(made).padStart(6, "0")}`, date, finishedAt, title } as unknown as WorkoutEntry;
}

type Cursor = { date: string; finishedAt: number; id: string };
const order = (a: WorkoutEntry, b: WorkoutEntry) => (a.id === b.id ? 0 : a.date !== b.date ? (a.date > b.date ? -1 : 1) : (a.finishedAt ?? 0) !== (b.finishedAt ?? 0) ? (b.finishedAt ?? 0) - (a.finishedAt ?? 0) : a.id > b.id ? -1 : 1);

/** The server: keyset pages ordered as listWorkoutHistoryPage orders them, the count on the first page only. */
function server(initial: WorkoutEntry[]) {
  const s = { rows: [...initial], calls: [] as Array<Cursor | null>, fail: false, slowNext: 0 };
  const read = async (after: Cursor | null): Promise<HistoryPage<Cursor>> => {
    s.calls.push(after);
    await wait(after && s.slowNext ? s.slowNext : 1);
    if (s.fail) throw new Error("offline");
    const sorted = [...s.rows].sort(order);
    const from = after ? sorted.filter((w) => order(w, { id: after.id, date: after.date, finishedAt: after.finishedAt } as WorkoutEntry) > 0) : sorted;
    const limit = after ? HISTORY_PAGE : HISTORY_FIRST_PAGE;
    const workouts = from.slice(0, limit);
    const last = workouts.at(-1);
    return { workouts, next: from.length > limit && last ? { date: last.date, finishedAt: last.finishedAt ?? 0, id: last.id } : null, total: after ? null : s.rows.length };
  };
  const add = (list: WorkoutEntry[]) => s.rows.push(...list);
  const remove = (id: string) => (s.rows = s.rows.filter((w) => w.id !== id));
  return { s, read, add, remove };
}
const days = (from: number, count: number) => Array.from({ length: count }, (_, i) => workout(from + i));

let cleanup: Array<() => void> = [];
afterEach(() => {
  for (const f of cleanup.reverse()) f();
  cleanup = [];
  focusManager.setFocused(undefined);
});

function newClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: STALE } } });
  client.mount();
  cleanup.push(() => client.unmount(), () => client.clear());
  return client;
}

type Read = (after: Cursor | null) => Promise<HistoryPage<Cursor>>;
/** Any screen that reads history: the rules' query. */
function rules(client: QueryClient, read: Read) {
  const recent = new QueryObserver(client, recentHistoryOptions(client, "u", read));
  const off = recent.subscribe(() => undefined);
  cleanup.push(off);
  return off;
}
/** Train > History open: the list, with the rules' query beside it (useWorkoutHistoryList mounts both). */
function openList(client: QueryClient, read: Read) {
  const offRules = rules(client, read);
  const list = new InfiniteQueryObserver(client, historyListOptions("u", read));
  const offList = list.subscribe(() => undefined);
  cleanup.push(offList);
  return { list, close: () => (offList(), offRules()) };
}

const pages = (client: QueryClient) => client.getQueryData<{ pages: HistoryPage<Cursor>[] }>(historyQueryKey("u"))?.pages ?? [];
const shown = (client: QueryClient) => loadedWorkouts(pages(client));
const freshRead = (client: QueryClient) => client.refetchQueries({ queryKey: recentHistoryKey("u"), exact: true });

async function scrollToEnd(list: InfiniteQueryObserver<unknown, Error, unknown, unknown, unknown>) {
  for (let i = 0; i < 100 && list.getCurrentResult().hasNextPage; i++) await list.fetchNextPage();
}

/** What the app saves on the phone, through the persister's own trim, and a new launch restoring it. */
function saveAndRestore(client: QueryClient): { client: QueryClient; savedRows: number } {
  const state = dehydrate(client);
  const saved = JSON.parse(JSON.stringify({ ...state, queries: savedWithFirstPageOnly(state.queries, isHistoryQueryKey) })) as DehydratedState;
  const list = saved.queries.find((q) => isHistoryQueryKey(q.queryKey));
  const savedRows = ((list?.state.data as { pages: HistoryPage<Cursor>[] } | undefined)?.pages ?? []).reduce((n, p) => n + p.workouts.length, 0);
  client.unmount();
  client.clear();
  const next = newClient();
  hydrate(next, saved);
  return { client: next, savedRows };
}

/** Header count and the row under the list agree with what is listed. */
function agrees(client: QueryClient, list: InfiniteQueryObserver<unknown, Error, unknown, unknown, unknown>, serverCount: number) {
  const r = list.getCurrentResult();
  const listed = shown(client).length;
  expect(listed).toBe(serverCount);
  expect(historyTotal(pages(client))).toBe(serverCount);
  expect(historyFooter({ hasNextPage: r.hasNextPage, isFetchingNextPage: r.isFetchingNextPage, isFetchNextPageError: r.isFetchNextPageError, count: listed, known: historyKnown(pages(client)), isFetching: r.isFetching })).toBe("end");
}

describe("the History list keeps the member's place while it is open", () => {
  test("3 pages loaded, a return to the app: the place is kept, the first page is fresh, only it is read again", async () => {
    const { s, read, add } = server(days(0, 400));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    await list.fetchNextPage();
    const before = shown(client).map((w) => w.id);
    expect(before.length).toBe(300);
    await wait(STALE + 10);
    const fresh = workout(500, "new");
    add([fresh]);
    const calls = s.calls.length;
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await wait(20);
    expect(shown(client).map((w) => w.id)).toEqual([fresh.id, ...before]);
    expect(s.calls.slice(calls)).toEqual([null]);
    // Scrolling on carries on from the same place, with nothing missed.
    await scrollToEnd(list);
    agrees(client, list, 401);
  });

  test("3 pages loaded, a second reader mounting after the stale time keeps them", async () => {
    const { read, add } = server(days(0, 400));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    await list.fetchNextPage();
    await wait(STALE + 10);
    add([workout(500, "new")]);
    const second = openList(client, read);
    await wait(20);
    expect(shown(client).length).toBe(301);
    expect(shown(client)[0]?.title).toBe("new");
    expect(second.list.getCurrentResult().data).toBeDefined();
  });

  test("a fresh read waits for a next page on its way, so the page cannot undo it", async () => {
    const { s, read, add } = server(days(0, 400));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    s.slowNext = 30;
    const next = list.fetchNextPage();
    await wait(2);
    add([workout(500, "new")]);
    await freshRead(client);
    await next;
    expect(shown(client)[0]?.title).toBe("new");
    expect(new Set(shown(client).map((w) => w.id)).size).toBe(shown(client).length);
  });

  test("a failed fresh read leaves the list as it was", async () => {
    const { s, read } = server(days(0, 400));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    s.fail = true;
    await freshRead(client).catch(() => undefined);
    expect(shown(client).length).toBe(250);
  });
});

describe("the saved copy and stale rows", () => {
  test("100 days of one workout a day, saved and restored between: the saved list stays at 200 rows", async () => {
    const { read, add } = server(days(0, 250));
    let client = newClient();
    let peak = 0;
    for (let day = 1; day <= 100; day++) {
      add([workout(1000 + day)]);
      rules(client, read);
      await wait(8);
      // Some days the member opens History and scrolls a page.
      if (day % 10 === 0) {
        const { list, close } = openList(client, read);
        await wait(8);
        await list.fetchNextPage();
        await freshRead(client);
        close();
      }
      const next = saveAndRestore(client);
      client = next.client;
      peak = Math.max(peak, next.savedRows);
    }
    expect(peak).toBe(HISTORY_FIRST_PAGE);
  });

  test("a workout deleted on another phone after it went below the fresh read is gone by the next open", async () => {
    const { read, add, remove } = server(days(0, 400));
    const client = newClient();
    const first = openList(client, read);
    await wait(15);
    await first.list.fetchNextPage();
    await first.list.fetchNextPage();
    // A new workout pushes the 200th below the fresh read, where the list keeps it while open.
    const pushed = shown(client)[199]!;
    add([workout(500)]);
    await freshRead(client);
    expect(shown(client).some((w) => w.id === pushed.id)).toBe(true);
    // Then it is deleted on another phone.
    remove(pushed.id);
    await freshRead(client);
    expect(shown(client).some((w) => w.id === pushed.id)).toBe(false);
    // And with the list closed, saved and opened again, it never comes back.
    first.close();
    const restored = saveAndRestore(client).client;
    const again = openList(restored, read);
    await wait(15);
    await scrollToEnd(again.list);
    expect(shown(restored).some((w) => w.id === pushed.id)).toBe(false);
    agrees(restored, again.list, 400);
  });

  test("an edit to a workout further down is picked up at the next open", async () => {
    const { s, read } = server(days(0, 300));
    const client = newClient();
    const first = openList(client, read);
    await wait(15);
    await first.list.fetchNextPage();
    const old = s.rows.find((w) => w.title === shown(client)[230]!.title)!;
    s.rows = s.rows.map((w) => (w.id === old.id ? ({ ...w, title: "edited" } as WorkoutEntry) : w));
    first.close();
    const restored = saveAndRestore(client).client;
    const again = openList(restored, read);
    await wait(15);
    await scrollToEnd(again.list);
    expect(shown(restored).find((w) => w.id === old.id)?.title).toBe("edited");
  });
});

describe("no workout is ever skipped", () => {
  test("a past-dated import of 250 while 3 pages are loaded: scrolled to the end, 550 listed, 550 counted, then the end", async () => {
    const { read, add } = server(days(1000, 300));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await scrollToEnd(list);
    agrees(client, list, 300);
    // A backfill lands on the server, dated among the loaded workouts and before them.
    add(Array.from({ length: 250 }, (_, i) => workout(900 + i * 2)));
    await freshRead(client);
    await scrollToEnd(list);
    agrees(client, list, 550);
  });

  test("a past-dated import while the app was closed, with the first page saved", async () => {
    const { read, add } = server(days(1000, 300));
    const client = newClient();
    rules(client, read);
    await wait(15);
    const restored = saveAndRestore(client).client;
    add(Array.from({ length: 250 }, (_, i) => workout(900 + i * 2)));
    const { list } = openList(restored, read);
    await wait(STALE + 15);
    await freshRead(restored);
    await scrollToEnd(list);
    agrees(restored, list, 550);
  });

  test("more than 200 new workouts between reads", async () => {
    const { read, add } = server(days(0, 300));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    add(days(2000, 250));
    await freshRead(client);
    await scrollToEnd(list);
    agrees(client, list, 550);
  });

  test("exactly 200 new workouts between reads: the place is kept, and nothing is missed", async () => {
    const { read, add } = server(days(0, 300));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    const before = shown(client).length;
    add(days(2000, 200));
    await freshRead(client);
    expect(shown(client).length).toBe(before + 200);
    await scrollToEnd(list);
    agrees(client, list, 500);
  });

  test("with the list closed, a fresh read replaces the first page outright", async () => {
    const { read } = server(days(0, 300));
    const client = newClient();
    await mergeIntoList(client, "u", await read(null));
    expect(pages(client).length).toBe(1);
    expect(shown(client).length).toBe(200);
  });
});

describe("a finish still on its way", () => {
  test("counts while pending, not once it has failed for good", async () => {
    const client = newClient();
    let fail: (e: Error) => void = () => undefined;
    const pending = client.getMutationCache().build(client, { mutationKey: ["finish"], mutationFn: () => new Promise((_, reject) => (fail = reject)) });
    const running = pending.execute({ entry: { id: "a" } }).catch(() => undefined);
    await wait(1);
    const onItsWay = finishOnItsWay(client, ["finish"]);
    expect(onItsWay("a")).toBe(true);
    expect(onItsWay("b")).toBe(false);
    fail(new Error("refused"));
    await running;
    expect(onItsWay("a")).toBe(false);
  });
});

describe("loading the next page", () => {
  // A simulated History list: rows 100 points tall under a 600 point header, on an 800 point screen.
  function simulate(total: number, stopAt: (contentHeight: number) => number) {
    const ROW = 100;
    const VIEW = 800;
    let loaded = Math.min(HISTORY_FIRST_PAGE, total);
    let askedAt: number | null = null;
    let reads = 0;
    const height = () => 600 + loaded * ROW;
    const look = (offsetY: number, cause: "scroll" | "content") => {
      const r = nearEndAsk(askedAt, { offsetY, viewHeight: VIEW, contentHeight: height() }, cause);
      askedAt = r.askedAt;
      if (r.ask && loaded < total) {
        reads += 1;
        loaded = Math.min(total, loaded + HISTORY_PAGE);
        look(offsetY, "content");
      }
    };
    const offset = stopAt(height());
    look(offset, "scroll");
    return { reads, loaded };
  }

  test("1,000 workouts, one stop near the end: exactly one read", () => {
    // Stopped a screen and a half from the end.
    expect(simulate(1000, (h) => h - 800 - 1200).reads).toBe(1);
    // Stopped at the very bottom: still one read, as the new page is longer than the screen.
    expect(simulate(1000, (h) => h - 800).reads).toBe(1);
  });

  test("far from the end, nothing is read", () => {
    expect(simulate(1000, () => 0).reads).toBe(0);
  });

  test("a second look at the same height does not read again; scrolling away and back does", () => {
    const view = { offsetY: 20_000, viewHeight: 800, contentHeight: 21_000 };
    const first = nearEndAsk(null, view, "scroll");
    expect(first.ask).toBe(true);
    expect(nearEndAsk(first.askedAt, view, "scroll").ask).toBe(false);
    const away = nearEndAsk(first.askedAt, { ...view, offsetY: 0 }, "scroll");
    expect(away.askedAt).toBeNull();
    expect(nearEndAsk(away.askedAt, view, "scroll").ask).toBe(true);
  });
});

describe("one workout on its own screen", () => {
  test("a workout found on page 3 stays shown after the list drops to one page", async () => {
    const { read } = server(days(0, 400));
    const client = newClient();
    const { list } = openList(client, read);
    await wait(15);
    await list.fetchNextPage();
    await list.fetchNextPage();
    const target = shown(client)[280]!;
    const first = pickHistoryWorkout({ id: target.id, inList: target, single: undefined, shown: null, listReady: true });
    expect(first.workout?.id).toBe(target.id);
    client.setQueryData<{ pages: HistoryPage<Cursor>[]; pageParams: unknown[] }>(historyQueryKey("u"), (d) => (d ? { pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) } : d));
    const after = shown(client).find((w) => w.id === target.id) ?? null;
    expect(after).toBeNull();
    const kept = pickHistoryWorkout({ id: target.id, inList: after, single: undefined, shown: { id: target.id, workout: first.workout! }, listReady: true });
    expect(kept.workout?.id).toBe(target.id);
    expect(kept.needsSingle).toBe(false);
  });

  test("a workout the list does not hold is read on its own and shown", () => {
    const w = workout(40);
    const asked = pickHistoryWorkout({ id: w.id, inList: null, single: undefined, shown: null, listReady: true });
    expect(asked).toEqual({ workout: null, needsSingle: true });
    const read = pickHistoryWorkout({ id: w.id, inList: null, single: w, shown: null, listReady: true });
    expect(read.workout).toBe(w);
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
