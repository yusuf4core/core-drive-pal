// A finish's optimistic step (showFinishedInCache in lib/history-refresh.ts) against the saved cache being restored at
// launch, with a real QueryClient and TanStack's own hydrate. The held list is read at import and the saved cache on
// mount, so the launch resend's step can run before or after the restore.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dehydrate, hydrate, QueryClient } from "@tanstack/react-query";
import { historyQueryKey } from "@4core/core/history-pages";
import type { WorkoutEntry } from "@4core/core/programmes";
import { recentHistoryKey, showFinishedInCache } from "../src/lib/history-refresh";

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

  test("the finish uses this step", () => {
    const train = readFileSync(join(import.meta.dir, "..", "src/data/train.ts"), "utf8");
    expect(train).toContain("await showFinishedInCache(client, uid, entry);");
    expect(train).not.toContain("{ workouts: [entry], next: null, total: null }");
  });
});
