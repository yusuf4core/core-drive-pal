// A finish's optimistic step (showFinishedInCache in lib/history-refresh.ts) against the saved cache being restored at
// launch, with a real QueryClient and TanStack's own hydrate. The held list is read at import and the saved cache on
// mount, so the launch resend's step can run before or after the restore.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dehydrate, hydrate, QueryClient } from "@tanstack/react-query";
import { historyQueryKey } from "@4core/core/history-pages";
import type { WorkoutEntry } from "@4core/core/programmes";
import { historyListOptions, recentHistoryKey, recentHistoryOptions, showFinishedInCache } from "../src/lib/history-refresh";
import { workoutOutbox } from "../src/lib/workout-outbox";

const UID = "casey";
const WEEK = [UID, "workouts", "2026-12-21", "2026-12-27"];
const w = (id: string) => ({ id, date: "2026-12-23", title: id, exercises: [] }) as unknown as WorkoutEntry;
const ids = (list: WorkoutEntry[] | undefined) => (list ?? []).map((x) => x.id);
type Page = { workouts: WorkoutEntry[]; next: null; total: number | null };
type List = { pages: Page[]; pageParams: null[] };

/** The saved cache from the last session: three workouts in Recent, the History list and Today's week. */
function savedCache() {
  const before = new QueryClient();
  const earlier = Date.now() - 60_000;
  const three = [w("mon"), w("tue"), w("wed")];
  before.setQueryData<Page>(recentHistoryKey(UID), { workouts: three, next: null, total: 3 }, { updatedAt: earlier });
  before.setQueryData<List>(historyQueryKey(UID), { pages: [{ workouts: three, next: null, total: 3 }], pageParams: [null] }, { updatedAt: earlier });
  before.setQueryData<WorkoutEntry[]>(WEEK, three, { updatedAt: earlier });
  const saved = dehydrate(before);
  before.clear();
  return JSON.parse(JSON.stringify(saved)) as ReturnType<typeof dehydrate>;
}

/** Today's week read is already asked for (its screen mounted) but has no data yet: the restore is still running. */
const weekAskedFor = (client: QueryClient) => client.getQueryCache().build(client, { queryKey: WEEK });

/** The finish's step as it was on main (#175): a read not in the cache was made from the one workout. */
function mainStep(client: QueryClient, entry: WorkoutEntry) {
  const upsert = (list: WorkoutEntry[] | undefined) => [entry, ...(list ?? []).filter((x) => x.id !== entry.id)];
  for (const [key] of client.getQueriesData<WorkoutEntry[]>({ queryKey: [UID, "workouts"] })) client.setQueryData<WorkoutEntry[]>(key, upsert);
  client.setQueryData<Page>(recentHistoryKey(UID), (old) => (old ? { ...old, workouts: upsert(old.workouts) } : { workouts: [entry], next: null, total: null }));
  client.setQueryData<List>(historyQueryKey(UID), (old) => ({ pages: [{ workouts: upsert(old?.pages[0]?.workouts), next: null, total: null }], pageParams: old?.pageParams ?? [null] }));
}

const read = (client: QueryClient) => ({
  recent: ids(client.getQueryData<Page>(recentHistoryKey(UID))?.workouts),
  list: ids(client.getQueryData<List>(historyQueryKey(UID))?.pages.flatMap((p) => p.workouts)),
  week: ids(client.getQueryData<WorkoutEntry[]>(WEEK)),
});

describe("the launch resend and the saved cache", () => {
  test("on main, a resend before the restore left Recent, History and the week as the held workout alone", () => {
    const client = new QueryClient();
    weekAskedFor(client);
    mainStep(client, w("thu"));
    hydrate(client, savedCache());
    expect(read(client)).toEqual({ recent: ["thu"], list: ["thu"], week: ["thu"] });
    client.clear();
  });

  test("now, a resend before the restore leaves every read alone, and the restore brings back all three", async () => {
    const client = new QueryClient();
    weekAskedFor(client);
    await showFinishedInCache(client, UID, w("thu"));
    expect(read(client)).toEqual({ recent: [], list: [], week: [] });
    hydrate(client, savedCache());
    expect(read(client)).toEqual({ recent: ["mon", "tue", "wed"], list: ["mon", "tue", "wed"], week: ["mon", "tue", "wed"] });
    client.clear();
  });

  test("a resend after the restore lays the held workout over all three, once", async () => {
    const client = new QueryClient();
    hydrate(client, savedCache());
    await showFinishedInCache(client, UID, w("thu"));
    await showFinishedInCache(client, UID, w("thu"));
    expect(read(client)).toEqual({ recent: ["thu", "mon", "tue", "wed"], list: ["thu", "mon", "tue", "wed"], week: ["thu", "mon", "tue", "wed"] });
    expect(client.getQueryData<Page>(recentHistoryKey(UID))?.total).toBe(4);
    client.clear();
  });
});

describe("a read that never had the waiting workout", () => {
  const store = () => {
    const data = new Map<string, string>();
    return { getItem: async (k: string) => data.get(k) ?? null, setItem: async (k: string, v: string) => void data.set(k, v), removeItem: async (k: string) => void data.delete(k) };
  };
  const serverList = (list: WorkoutEntry[]): Page => ({ workouts: list, next: null, total: list.length });
  const thu = { ...w("thu"), date: "2026-12-24" } as WorkoutEntry;

  async function phone(listed: WorkoutEntry[]) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const outbox = workoutOutbox<{ uid: string; entry: WorkoutEntry }>(store());
    await outbox.hold({ uid: UID, entry: thu });
    await outbox.hold({ uid: "jake", entry: { ...w("jakes"), date: "2026-12-24" } as WorkoutEntry });
    const held = async () => outbox.entries(UID);
    const recent = recentHistoryOptions<null>(client, UID, async () => serverList(listed), outbox.isHeld, held);
    const list = historyListOptions<null>(UID, async () => serverList(listed), undefined, held);
    return { client, outbox, recent, list };
  }

  test("no saved cache: a fresh read of Recent and the History list shows the held workout once, never another member's", async () => {
    const { client, recent, list } = await phone([w("tue"), w("mon")]);
    const page = await client.fetchQuery(recent);
    expect(ids(page.workouts)).toEqual(["thu", "tue", "mon"]);
    expect(page.total).toBe(3);
    // Recent also freshened the list's first page.
    expect(ids(client.getQueryData<List>(historyQueryKey(UID))?.pages[0]?.workouts)).toEqual(["thu", "tue", "mon"]);
    // The list read on its own lays it in too.
    client.removeQueries({ queryKey: historyQueryKey(UID) });
    const pages = await client.fetchInfiniteQuery(list);
    expect(ids(pages.pages[0]?.workouts ?? [])).toEqual(["thu", "tue", "mon"]);
    client.clear();
  });

  test("once the server lists it, it shows once, the phone's copy", async () => {
    const { client, recent } = await phone([thu, w("tue"), w("mon")]);
    const page = await client.fetchQuery(recent);
    expect(ids(page.workouts)).toEqual(["thu", "tue", "mon"]);
    expect(page.total).toBe(3);
    client.clear();
  });

  test("restored from a saved cache from before the finish, offline: laid in after the restore", async () => {
    const { client, outbox } = await phone([]);
    hydrate(client, savedCache());
    expect(await outbox.showHeld(client, async () => ({ uid: UID }))).toBe(1);
    expect(read(client)).toEqual({ recent: ["thu", "mon", "tue", "wed"], list: ["thu", "mon", "tue", "wed"], week: ["thu", "mon", "tue", "wed"] });
    // Never for another member, and nothing while who is signed in cannot be read.
    expect(await outbox.showHeld(client, async () => "unreadable")).toBe(0);
    expect(await outbox.showHeld(client, async () => ({ uid: null }))).toBe(0);
    expect(read(client).recent).not.toContain("jakes");
    client.clear();
  });

  test("the launch fault stays fixed: the resend before the restore never replaces the restored list", async () => {
    const { client } = await phone([]);
    await showFinishedInCache(client, UID, thu);
    hydrate(client, savedCache());
    expect(read(client).recent).toEqual(["mon", "tue", "wed"]);
    client.clear();
  });

  test("Recent and the History list are wired with this member's held workouts", () => {
    const train = readFileSync(join(import.meta.dir, "..", "src/data/train.ts"), "utf8");
    expect(train).toContain("recentHistoryOptions(client, uid, readPage, notOnServerYet(client), heldFor(uid))");
    expect(train).toContain("historyListOptions(uid, readPage, undefined, heldFor(uid))");
    expect(train).toContain("const heldFor = (uid: string | null) => async () => (uid ? heldWorkouts.entriesOnceRead(uid) : []);");
  });

  test("a read that lands before the held list has been read from the phone still gets the held workout", async () => {
    // The phone has a held finish saved from the last run; this launch has not read it yet.
    const saved = store();
    await saved.setItem("fourcore-workout-outbox", JSON.stringify([{ uid: UID, id: "thu", heldAt: 1, vars: { uid: UID, entry: thu } }]));
    const outbox = workoutOutbox<{ uid: string; entry: WorkoutEntry }>(saved);
    expect(outbox.entries(UID)).toEqual([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const page = await client.fetchQuery(recentHistoryOptions<null>(client, UID, async () => serverList([w("tue")]), outbox.isHeld, () => outbox.entriesOnceRead(UID)));
    expect(ids(page.workouts)).toEqual(["thu", "tue"]);
    client.clear();
  });

  test("a held workout counts only in the week whose dates contain it", async () => {
    const client = new QueryClient();
    const lastWeek = [UID, "workouts", "2026-12-14", "2026-12-20"];
    client.setQueryData<WorkoutEntry[]>(WEEK, [w("mon")]);
    client.setQueryData<WorkoutEntry[]>(lastWeek, [{ ...w("sat"), date: "2026-12-19" } as WorkoutEntry]);
    const lastSunday = { ...w("sun"), date: "2026-12-20" } as WorkoutEntry;
    await showFinishedInCache(client, UID, lastSunday);
    await showFinishedInCache(client, UID, thu);
    await showFinishedInCache(client, UID, thu);
    expect(ids(client.getQueryData<WorkoutEntry[]>(WEEK))).toEqual(["thu", "mon"]);
    expect(ids(client.getQueryData<WorkoutEntry[]>(lastWeek))).toEqual(["sun", "sat"]);
    // And after a restore, offline: the same rule.
    const outbox = workoutOutbox<{ uid: string; entry: WorkoutEntry }>(store());
    await outbox.hold({ uid: UID, entry: lastSunday });
    const restored = new QueryClient();
    restored.setQueryData<WorkoutEntry[]>(WEEK, [w("mon")]);
    await outbox.showHeld(restored, async () => ({ uid: UID }));
    expect(ids(restored.getQueryData<WorkoutEntry[]>(WEEK))).toEqual(["mon"]);
    client.clear();
    restored.clear();
  });
});

describe("the first send", () => {
  test("reads already loaded show the workout straight away, offline too", async () => {
    const client = new QueryClient();
    hydrate(client, savedCache());
    await showFinishedInCache(client, UID, w("thu"));
    expect(read(client).recent[0]).toBe("thu");
    client.clear();
  });

  test("a first load still in flight is not cancelled or replaced, and lands with the server's list", async () => {
    const client = new QueryClient();
    let land: (v: Page) => void = () => undefined;
    const loading = client.fetchQuery({ queryKey: recentHistoryKey(UID), queryFn: () => new Promise<Page>((r) => (land = r)) });
    await showFinishedInCache(client, UID, w("thu"));
    land({ workouts: [w("mon")], next: null, total: 1 });
    expect(ids((await loading).workouts)).toEqual(["mon"]);
    client.clear();
  });

  test("a week read's first load still in flight is not cancelled either", async () => {
    const client = new QueryClient();
    let land: (v: WorkoutEntry[]) => void = () => undefined;
    const loading = client.fetchQuery({ queryKey: WEEK, queryFn: () => new Promise<WorkoutEntry[]>((r) => (land = r)) });
    await showFinishedInCache(client, UID, w("thu"));
    land([w("mon")]);
    expect(ids(await loading)).toEqual(["mon"]);
    client.clear();
  });

  test("the finish uses this step", () => {
    const train = readFileSync(join(import.meta.dir, "..", "src/data/train.ts"), "utf8");
    expect(train).toContain("await showFinishedInCache(client, uid, entry);");
    expect(train).not.toContain("{ workouts: [entry], next: null, total: null }");
  });
});
