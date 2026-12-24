import { describe, expect, test } from "bun:test";
import { historyQueryKey, isHistoryQueryKey, canLoadMoreHistory, firstPageOnly, HISTORY_FIRST_PAGE, HISTORY_PAGE, historyFirstRead, historyFooter, historyKnown, singleFlight, historyPageSize, historyTotal, loadedWorkouts, mergeFreshIntoPages, nearEndAsk, nearListEnd, compareWorkouts, savedWithFirstPageOnly, showNoWorkouts, upsertIntoPages, withHeldInPage, withUnsaved } from "../src/history-pages.ts";

const w = (id, date = "2026-12-01") => ({ id, date, week: 1, programmeId: "p", dayId: "d", title: "Upper", durationMin: 40, volumeKg: 0, prs: [], exercises: [] });
const ids = (list) => list.map((x) => x.id);
const pages = () => [
  { workouts: [w("a"), w("b")], total: 5, next: { id: "b" } },
  { workouts: [w("c"), w("d")], total: null, next: { id: "d" } },
  { workouts: [w("e")], total: null, next: null },
];

describe("history pages", () => {
  test("the first page is the 200 every reader has always had; later pages are smaller", () => {
    expect(HISTORY_FIRST_PAGE).toBe(200);
    expect(historyPageSize(null)).toBe(200);
    expect(historyPageSize(undefined)).toBe(200);
    expect(historyPageSize({ performedOn: "2026-01-01", finishedAt: "x", id: "y" })).toBe(HISTORY_PAGE);
    expect(HISTORY_PAGE).toBeLessThan(HISTORY_FIRST_PAGE);
  });

  test("the list reads every loaded page, in order, each workout once", () => {
    expect(ids(loadedWorkouts(pages()))).toEqual(["a", "b", "c", "d", "e"]);
    const overlap = pages();
    overlap[1].workouts.unshift(w("b"));
    expect(ids(loadedWorkouts(overlap))).toEqual(["a", "b", "c", "d", "e"]);
    expect(loadedWorkouts(undefined)).toEqual([]);
  });

  test("a workout finished on the phone goes first, leaves every other page and is counted once", () => {
    const added = upsertIntoPages(pages(), w("new", "2026-12-20"));
    expect(ids(added[0].workouts)).toEqual(["new", "a", "b"]);
    expect(added[0].total).toBe(6);
    expect(added[1].next).toEqual({ id: "d" });
    const again = upsertIntoPages(added, { ...w("new", "2026-12-20"), title: "Lower" });
    expect(ids(again[0].workouts)).toEqual(["new", "a", "b"]);
    expect(again[0].workouts[0].title).toBe("Lower");
    expect(again[0].total).toBe(6);
    const moved = upsertIntoPages(pages(), w("d"));
    expect(ids(moved[0].workouts)).toEqual(["d", "a", "b"]);
    expect(ids(moved[1].workouts)).toEqual(["c"]);
    expect(moved[0].total).toBe(5);
    expect(ids(upsertIntoPages(undefined, w("first"))[0].workouts)).toEqual(["first"]);
  });

  test("the count is the server's, and never fewer than the list shows", () => {
    expect(historyTotal(pages())).toBe(5);
    expect(historyTotal([{ workouts: [w("a"), w("b")], total: null }])).toBe(2);
    expect(historyTotal(undefined)).toBe(0);
  });

  test("the row under the list: loading while there is more, a retry, or the end", () => {
    const base = { hasNextPage: true, isFetchingNextPage: false, isFetchNextPageError: false, count: 200, known: true, isFetching: false };
    expect(historyFooter(base)).toBe("loading");
    expect(historyFooter({ ...base, isFetchingNextPage: true })).toBe("loading");
    expect(historyFooter({ ...base, isFetchNextPageError: true })).toBe("error");
    expect(historyFooter({ ...base, hasNextPage: false })).toBe("end");
    expect(historyFooter({ ...base, hasNextPage: false, count: 0 })).toBe(null);
  });

  test("a workout finished before the first read is not the end: nothing, or loading while the read runs", () => {
    const justFinished = { hasNextPage: false, isFetchingNextPage: false, isFetchNextPageError: false, count: 1, known: false, isFetching: false };
    expect(historyFooter(justFinished)).toBe(null);
    expect(historyFooter({ ...justFinished, isFetching: true })).toBe("loading");
    expect(historyFooter({ ...justFinished, known: true })).toBe("end");
    expect(historyKnown(upsertIntoPages(undefined, w("first")))).toBe(false);
    expect(historyKnown(pages())).toBe(true);
    expect(historyKnown(undefined)).toBe(false);
  });

  test("the next page waits while anything else is fetching, so a refresh is never cancelled", () => {
    const ready = { open: true, hasNextPage: true, isFetching: false, isFetchNextPageError: false };
    expect(canLoadMoreHistory(ready)).toBe(true);
    expect(canLoadMoreHistory({ ...ready, isFetching: true })).toBe(false);
    expect(canLoadMoreHistory({ ...ready, open: false })).toBe(false);
    expect(canLoadMoreHistory({ ...ready, hasNextPage: false })).toBe(false);
    expect(canLoadMoreHistory({ ...ready, isFetchNextPageError: true })).toBe(false);
  });

  test("the saved-copy trim recognises the history key, and only it", () => {
    expect(isHistoryQueryKey(historyQueryKey("u"))).toBe(true);
    expect(isHistoryQueryKey(historyQueryKey("another-member"))).toBe(true);
    // Each part of the check is needed: a key one longer, one shorter, or with another last part is not history.
    expect(isHistoryQueryKey([...historyQueryKey("u"), "extra"])).toBe(false);
    expect(isHistoryQueryKey(historyQueryKey("u").slice(0, 3))).toBe(false);
    expect(isHistoryQueryKey(["u", "train", "history", "list"])).toBe(false);
    expect(isHistoryQueryKey(["u", "train", "feedback", "pages"])).toBe(false);
    expect(isHistoryQueryKey(["u", "fuel", "history", "pages"])).toBe(false);
  });

  test("the copy saved on the phone keeps the first history page only, and every other query whole", () => {
    const isHistory = isHistoryQueryKey;
    expect(isHistoryQueryKey(["u", "train", "history"])).toBe(false);
    expect(isHistoryQueryKey(["u", "train", "feedback", "pages"])).toBe(false);
    const history = { queryKey: ["u", "train", "history", "pages"], state: { data: { pages: pages(), pageParams: [null, { id: "b" }, { id: "d" }] }, status: "success" } };
    const other = { queryKey: ["u", "workouts", "week"], state: { data: { pages: [1, 2], pageParams: [0, 1] } } };
    const saved = savedWithFirstPageOnly([history, other], isHistory);
    expect(saved[0].state.data.pages.length).toBe(1);
    expect(saved[0].state.data.pageParams).toEqual([null]);
    expect(saved[0].state.status).toBe("success");
    expect(saved[1]).toBe(other);
    expect(history.state.data.pages.length).toBe(3);
  });

  test("the next page loads within two screens of the end", () => {
    expect(nearListEnd({ offsetY: 0, viewHeight: 600, contentHeight: 5000 })).toBe(false);
    expect(nearListEnd({ offsetY: 3200, viewHeight: 600, contentHeight: 5000 })).toBe(true);
    expect(nearListEnd({ offsetY: 0, viewHeight: 600, contentHeight: 900 })).toBe(true);
    expect(nearListEnd({ offsetY: 0, viewHeight: 600, contentHeight: 0 })).toBe(false);
  });

  test("leaving the list keeps the first page only, so the saved cache stays its old size", () => {
    const data = { pages: pages(), pageParams: [null, { id: "b" }, { id: "d" }] };
    const trimmed = firstPageOnly(data);
    expect(trimmed.pages.length).toBe(1);
    expect(trimmed.pageParams).toEqual([null]);
    expect(firstPageOnly(undefined)).toBe(undefined);
    const one = { pages: [pages()[0]], pageParams: [null] };
    expect(firstPageOnly(one)).toBe(one);
  });

  test("workout order: later day, then later finish; the same millisecond is left undecided", () => {
    const at = (id, date, finishedAt) => ({ ...w(id, date), finishedAt });
    expect(compareWorkouts(at("a", "2026-12-02", 1), at("b", "2026-12-01", 9))).toBe(1);
    expect(compareWorkouts(at("a", "2026-12-01", 9), at("b", "2026-12-01", 1))).toBe(1);
    expect(compareWorkouts(at("a", "2026-12-01", 1), at("b", "2026-12-01", 9))).toBe(-1);
    expect(compareWorkouts(at("a", "2026-12-01", 5), at("a", "2026-12-01", 5))).toBe(0);
    // The server orders these by the microsecond, which the phone does not have.
    expect(compareWorkouts(at("b", "2026-12-01", 5), at("a", "2026-12-01", 5))).toBe(null);
  });

  // Rows one a day, newest first: day 30 down to day 1.
  const at = (id, day) => ({ ...w(id, `2026-12-${String(day).padStart(2, "0")}`), finishedAt: day * 1000 });
  const run = (from, to) => Array.from({ length: from - to + 1 }, (_, i) => at(`d${from - i}`, from - i));
  const page = (workouts, next, total = null) => ({ workouts, next, total });

  test("a fresh read with the list closed or on one page is the whole list", () => {
    const loaded = [page(run(30, 21), "c21", 30), page(run(20, 11), "c11")];
    const fresh = page(run(31, 22), "c22", 31);
    expect(mergeFreshIntoPages(loaded, [null, "c21"], fresh, false)).toEqual({ pages: [fresh], pageParams: [null] });
    expect(mergeFreshIntoPages(loaded.slice(0, 1), [null], fresh, true)).toEqual({ pages: [fresh], pageParams: [null] });
    expect(mergeFreshIntoPages([], [], fresh, true)).toEqual({ pages: [fresh], pageParams: [null] });
  });

  test("open with later pages: the place is kept, the pushed-off rows get their own page, the cursor follows them", () => {
    const loaded = [page(run(30, 21), "c21", 30), page(run(20, 11), "c11")];
    // One new workout (day 31): the fresh read of 10 ends at day 22, so day 21 is pushed off it.
    const fresh = page(run(31, 22), "c22", 31);
    const merged = mergeFreshIntoPages(loaded, [null, "c21"], fresh, true);
    expect(merged.pages.map((p) => ids(p.workouts))).toEqual([ids(run(31, 22)), ["d21"], ids(run(20, 11))]);
    // The pushed-off page is read from the fresh page's cursor and ends where the next page starts.
    expect(merged.pageParams).toEqual([null, "c22", "c21"]);
    expect(merged.pages[1].next).toBe("c21");
    // Only the fresh page carries the count, and only it is ever saved.
    expect(merged.pages[1].total).toBe(null);
    expect(merged.pages[0]).toBe(fresh);
    expect(ids(loadedWorkouts(merged.pages))).toEqual(ids(run(31, 11)));
  });

  test("open with later pages: a change below the fresh read drops them, so nothing is skipped or kept stale", () => {
    const loaded = [page(run(30, 21), "c21", 30), page(run(20, 11), "c11")];
    const restart = (fresh) => ({ pages: [fresh], pageParams: [null] });
    // A past-dated import (one more workout, dated below the fresh read).
    const imported = page(run(31, 22), "c22", 32);
    expect(mergeFreshIntoPages(loaded, [null, "c21"], imported, true)).toEqual(restart(imported));
    // A workout deleted further down.
    const deleted = page(run(31, 22), "c22", 30);
    expect(mergeFreshIntoPages(loaded, [null, "c21"], deleted, true)).toEqual(restart(deleted));
    // More new workouts than one read holds: the fresh read is all new.
    const flood = page(run(45, 36), "c36", 45);
    expect(mergeFreshIntoPages(loaded, [null, "c21"], flood, true)).toEqual(restart(flood));
    // Nothing after the fresh read: it holds every workout.
    const all = page(run(31, 22), null, 31);
    expect(mergeFreshIntoPages(loaded, [null, "c21"], all, true)).toEqual(restart(all));
    // A loaded workout finishing in the same millisecond as the fresh read's last row: its side is unknown.
    const twin = [page([...run(30, 23), { ...at("twin", 22), finishedAt: 22_000 }, at("d21", 21)], "c21", 30), page(run(20, 11), "c11")];
    const fresh = page(run(31, 22), "c22", 31);
    expect(mergeFreshIntoPages(twin, [null, "c21"], fresh, true)).toEqual(restart(fresh));
  });

  test("open with later pages: rows the fresh read covers come from it, even on later pages", () => {
    // Day 22 was deleted and day 20 edited, both now inside the fresh read's range.
    const loaded = [page(run(30, 21), "c21", 30), page(run(20, 11), "c11")];
    const fresh = page([...run(30, 23), ...run(21, 20).map((x) => (x.id === "d20" ? { ...x, title: "Edited" } : x))], "c20", 29);
    const merged = mergeFreshIntoPages(loaded, [null, "c21"], fresh, true);
    const list = loadedWorkouts(merged.pages);
    expect(list.some((x) => x.id === "d22")).toBe(false);
    expect(list.find((x) => x.id === "d20").title).toBe("Edited");
    expect(ids(list)).toEqual([...ids(run(30, 23)), ...ids(run(21, 11))]);
  });

  test("a finish still on its way is kept in its place, whatever day it was logged for; a failed one is not", () => {
    // "lastweek" was logged for day 13, later in the day than the workout already there.
    const lastweek = { ...at("lastweek", 13), finishedAt: 13_500 };
    const phone = page([at("today", 20), at("d14", 14), lastweek, ...run(13, 10)], null, 7);
    const fresh = page(run(14, 10), null, 5);
    const kept = withUnsaved(phone, fresh, (id) => id === "today" || id === "lastweek");
    expect(ids(kept.workouts)).toEqual(["today", "d14", "lastweek", "d13", "d12", "d11", "d10"]);
    expect(kept.total).toBe(7);
    expect(ids(withUnsaved(phone, fresh, (id) => id === "lastweek").workouts)).toEqual(["d14", "lastweek", "d13", "d12", "d11", "d10"]);
    expect(withUnsaved(phone, fresh, () => false)).toBe(fresh);
    expect(withUnsaved(undefined, fresh, () => true)).toBe(fresh);
    // Older than a full read: its place is further down the list, not in the most recent.
    const full = page(run(12, 11), "c11", 4);
    expect(ids(withUnsaved({ ...phone, workouts: [at("old", 2)] }, full, () => true).workouts)).toEqual(["d12", "d11"]);
  });

  test("while its finish is on its way, the phone's copy of a workout wins over the server's, then the server's does", () => {
    // The server closed the workout at its warm-up; the phone finished it with every set.
    const server = { ...at("d14", 14), title: "Upper B, warm-up only" };
    const mine = { ...at("d14", 14), title: "Upper B, every set" };
    const fresh = page([server, ...run(13, 10)], null, 5);
    const phone = page([mine, ...run(13, 10)], null, 5);
    const kept = withUnsaved(phone, fresh, (id) => id === "d14");
    expect(kept.workouts[0].title).toBe("Upper B, every set");
    expect(ids(kept.workouts)).toEqual(ids(fresh.workouts));
    expect(kept.total).toBe(5);
    expect(withUnsaved(phone, fresh, () => false).workouts[0].title).toBe("Upper B, warm-up only");
  });

  test("one stop near the end asks once; the list growing under a still finger asks only with its end on screen", () => {
    const m = { offsetY: 9000, viewHeight: 800, contentHeight: 11_000 };
    const first = nearEndAsk(null, m, "scroll");
    expect(first).toEqual({ ask: true, askedAt: 11_000 });
    // The page lands: 50 rows longer, the end is off screen, so nothing more.
    expect(nearEndAsk(first.askedAt, { ...m, contentHeight: 16_000 }, "content")).toEqual({ ask: false, askedAt: 11_000 });
    // Resting at the very bottom when a short page lands: one more ask.
    expect(nearEndAsk(11_000, { offsetY: 11_100, viewHeight: 800, contentHeight: 11_900 }, "content").ask).toBe(true);
    // Scrolling on near the new end asks again.
    expect(nearEndAsk(11_000, { ...m, offsetY: 14_000, contentHeight: 16_000 }, "scroll").ask).toBe(true);
  });

  test("“No workouts yet” only once the server has said there are none", () => {
    expect(showNoWorkouts({ count: 0, known: true })).toBe(true);
    // Still loading, or a read failed: nothing is known, so nothing is claimed.
    expect(showNoWorkouts({ count: 0, known: false })).toBe(false);
    expect(showNoWorkouts({ count: 3, known: true })).toBe(false);
  });

  describe("what History shows before and after its first read", () => {
    const none = { count: 0, known: false, isFetching: false, isError: false };
    test("loading: the first read is on its way, with nothing saved", () => {
      expect(historyFirstRead({ ...none, isFetching: true })).toBe("loading");
      // Not started yet (no account read yet): still loading, never empty.
      expect(historyFirstRead(none)).toBe("loading");
      // Try again after a failure: loading again while it runs.
      expect(historyFirstRead({ ...none, isFetching: true, isError: true })).toBe("loading");
    });

    test("failed with no rows: the message and Try again, never “No workouts yet”", () => {
      expect(historyFirstRead({ ...none, isError: true })).toBe("error");
      // Offline: the read waits for a connection, which is the same message.
      expect(historyFirstRead({ ...none, isPaused: true })).toBe("error");
      // Try again while offline: the read waits for the connection, and the message stays, never “Loading”.
      expect(historyFirstRead({ ...none, isError: true, isFetching: true, isPaused: true })).toBe("error");
      // Back online, the read runs: loading.
      expect(historyFirstRead({ ...none, isError: true, isFetching: true, isPaused: false })).toBe("loading");
      expect(showNoWorkouts({ count: 0, known: false })).toBe(false);
    });

    test("failed with saved rows: the rows stay", () => {
      expect(historyFirstRead({ count: 12, known: true, isFetching: false, isError: true })).toBe("list");
      // A workout just finished on the phone before any read worked.
      expect(historyFirstRead({ count: 1, known: false, isFetching: false, isError: true })).toBe("list");
    });

    test("empty: only once the server said there are none, even if a later refresh failed", () => {
      expect(historyFirstRead({ count: 0, known: true, isFetching: false, isError: false })).toBe("empty");
      expect(historyFirstRead({ count: 0, known: true, isFetching: false, isError: true })).toBe("empty");
      expect(historyFirstRead({ count: 0, known: true, isFetching: true, isError: false })).toBe("empty");
    });

    test("offline never hides saved rows or the server’s empty answer", () => {
      expect(historyFirstRead({ count: 3, known: true, isFetching: false, isError: false, isPaused: true })).toBe("list");
      expect(historyFirstRead({ count: 0, known: true, isFetching: false, isError: false, isPaused: true })).toBe("empty");
    });

    test("Try again runs one read at a time: two taps in the same frame make one read", async () => {
      let runs = 0;
      let finish;
      const retry = singleFlight(() => { runs++; return new Promise((r) => { finish = r; }); });
      const a = retry();
      const b = retry();
      expect(runs).toBe(1);
      expect(b).toBe(a);
      finish("done");
      expect(await a).toBe("done");
      // Once it has settled, the next tap reads again, and a failure frees it too.
      void retry();
      expect(runs).toBe(2);
      finish("again");
      const failing = singleFlight(() => { runs++; return Promise.reject(new Error("offline")); });
      await failing().catch(() => undefined);
      await failing().catch(() => undefined);
      expect(runs).toBe(4);
    });

    test("loaded: the list, while a refresh runs too", () => {
      expect(historyFirstRead({ count: 200, known: true, isFetching: false, isError: false })).toBe("list");
      expect(historyFirstRead({ count: 200, known: true, isFetching: true, isError: false })).toBe("list");
    });
  });
});

describe("held workouts in a read of the most recent", () => {
  const fresh = () => ({ workouts: [w("tue", "2026-12-22"), w("mon", "2026-12-21")], total: 2, next: null });
  test("a held workout the server does not list yet goes in by date, counted once", () => {
    const page = withHeldInPage(fresh(), [w("thu", "2026-12-24")]);
    expect(ids(page.workouts)).toEqual(["thu", "tue", "mon"]);
    expect(page.total).toBe(3);
  });
  test("once the server lists it, the phone's copy replaces the row: never twice", () => {
    const listed = { workouts: [w("thu", "2026-12-24"), ...fresh().workouts], total: 3, next: null };
    const held = { ...w("thu", "2026-12-24"), title: "phone" };
    const page = withHeldInPage(listed, [held]);
    expect(ids(page.workouts)).toEqual(["thu", "tue", "mon"]);
    expect(page.workouts[0].title).toBe("phone");
    expect(page.total).toBe(3);
  });
  test("nothing held: the read as it came", () => {
    const f = fresh();
    expect(withHeldInPage(f, [])).toBe(f);
  });
  test("a held workout older than a page with more after it waits for its own page", () => {
    const first = { workouts: [w("tue", "2026-12-22")], total: 5, next: { id: "tue" } };
    expect(ids(withHeldInPage(first, [w("old", "2026-11-01")]).workouts)).toEqual(["tue"]);
  });
});
