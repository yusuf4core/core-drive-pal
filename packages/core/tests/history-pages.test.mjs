import { describe, expect, test } from "bun:test";
import { historyQueryKey, isHistoryQueryKey, canLoadMoreHistory, firstPageOnly, HISTORY_FIRST_PAGE, HISTORY_PAGE, historyFooter, historyKnown, historyPageSize, historyTotal, loadedWorkouts, mergeFreshFirstPage, nearListEnd, newerWorkout, savedWithFirstPageOnly, upsertIntoPages, withUnsavedFirst } from "../src/history-pages.ts";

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

  test("newer workouts: later day, then later finish, then id, as the server orders them", () => {
    const at = (id, date, finishedAt) => ({ ...w(id, date), finishedAt });
    expect(newerWorkout(at("a", "2026-12-02", 1), at("b", "2026-12-01", 9))).toBe(true);
    expect(newerWorkout(at("a", "2026-12-01", 9), at("b", "2026-12-01", 1))).toBe(true);
    expect(newerWorkout(at("b", "2026-12-01", 5), at("a", "2026-12-01", 5))).toBe(true);
    expect(newerWorkout(at("a", "2026-12-01", 5), at("b", "2026-12-01", 5))).toBe(false);
  });

  test("a fresh first page goes into the list: later pages stay, pushed-off workouts stay, deleted ones go", () => {
    const at = (id, day) => ({ ...w(id, `2026-12-${String(day).padStart(2, "0")}`), finishedAt: day });
    const old = { workouts: [at("e", 10), at("d", 9), at("c", 8), at("b", 7)], next: "after-b", total: 9 };
    // Since the old read: "f" arrived on the server, "d" went, and "b" was pushed off the first page.
    const fresh = { workouts: [at("f", 11), at("e", 10), at("c", 8)], next: "after-c", total: 9 };
    const merged = mergeFreshFirstPage(old, fresh);
    expect(ids(merged.workouts)).toEqual(["f", "e", "c", "b"]);
    // The second page starts after the old first page's last workout, so the cursor stays with it.
    expect(merged.next).toBe("after-b");
    expect(merged.total).toBe(9);
    // Nothing pushed off: the fresh page as read.
    expect(mergeFreshFirstPage({ ...old, workouts: [at("e", 10)] }, fresh)).toEqual(fresh);
    // Nothing after the fresh read: older ones the phone held are gone from the server.
    expect(ids(mergeFreshFirstPage(old, { ...fresh, next: null }).workouts)).toEqual(["f", "e", "c"]);
    expect(mergeFreshFirstPage(undefined, fresh)).toBe(fresh);
    expect(mergeFreshFirstPage(old, { ...fresh, workouts: [] }).workouts).toEqual([]);
  });

  test("a finish still on its way stays on top of a read that landed first; a finish that failed does not", () => {
    const at = (id, day) => ({ ...w(id, `2026-12-${String(day).padStart(2, "0")}`), finishedAt: day });
    const phone = { workouts: [at("just", 12), at("e", 10)], next: null, total: 2 };
    const fresh = { workouts: [at("e", 10)], next: null, total: 1 };
    const kept = withUnsavedFirst(phone, fresh, (id) => id === "just");
    expect(ids(kept.workouts)).toEqual(["just", "e"]);
    expect(kept.total).toBe(2);
    expect(withUnsavedFirst(phone, fresh, () => false)).toBe(fresh);
    expect(ids(mergeFreshFirstPage(phone, fresh, (id) => id === "just").workouts)).toEqual(["just", "e"]);
    expect(ids(mergeFreshFirstPage(phone, fresh).workouts)).toEqual(["e"]);
  });
});
