import { describe, expect, test } from "bun:test";
import { historyEventAction, historyQueryKey, isHistoryQueryKey, canLoadMoreHistory, firstPageOnly, HISTORY_FIRST_PAGE, HISTORY_PAGE, historyFooter, historyKnown, historyPageSize, historyTotal, loadedWorkouts, nearListEnd, recentWorkouts, savedWithFirstPageOnly, upsertIntoPages } from "../src/history-pages.ts";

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

  test("rules read the first page only, however far the list has been scrolled", () => {
    expect(ids(recentWorkouts(pages()))).toEqual(["a", "b"]);
    expect(recentWorkouts(undefined)).toEqual([]);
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

  test("the row under the list: loading, a retry, the end, or nothing while there is more", () => {
    const base = { hasNextPage: true, isFetchingNextPage: false, isFetchNextPageError: false, count: 200, known: true, isFetching: false };
    expect(historyFooter(base)).toBe(null);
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

  test("focus, reconnect and mount: a normal refetch at one page, the first page only when longer and stale", () => {
    expect(historyEventAction(0, true)).toBe("refetch");
    expect(historyEventAction(1, true)).toBe("refetch");
    expect(historyEventAction(1, false)).toBe("refetch");
    expect(historyEventAction(2, true)).toBe("first-page");
    expect(historyEventAction(5, false)).toBe("none");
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
});
