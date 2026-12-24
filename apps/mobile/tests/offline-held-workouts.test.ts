// How the saved copy of the cache (lib/offline-reads.ts) meets finished workouts held for the server
// (lib/workout-outbox.ts): with no connection the app stays up, so a member can finish a workout, relaunch and keep
// going while the finish waits. The saved copy must never double or hide that workout, and sign-out clears both.
import { afterEach, describe, expect, test } from "bun:test";
import { dehydrate, hydrate, onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import type { WorkoutEntry } from "@4core/core/programmes";
import { withHeld } from "@4core/core/workout-outbox";
import { dehydrateOptions, serializeSavedCache } from "../src/lib/offline-reads";
import { confirmedFinish, forItsMember, workoutOutbox, workoutWriteRetry, type KeyValueStore } from "../src/lib/workout-outbox";
import { historyQueryKey } from "@4core/core/history-pages";
import { historyListOptions, recentHistoryKey, recentHistoryOptions, showFinishedInCache } from "../src/lib/history-refresh";

type Vars = { uid: string; entry: WorkoutEntry };
const FINISH = ["train", "finish"];
const WEEK = ["casey", "workouts", "2026-12-21", "2026-12-27"];
const entry = (id: string, sets: number) => ({ id, date: "2026-12-24", title: "Upper B", exercises: [{ sets: Array.from({ length: sets }, () => ({ done: true })) }] }) as unknown as WorkoutEntry;
const setsOf = (e: WorkoutEntry) => e.exercises[0]?.sets.length ?? 0;

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

/** The saved copy, written and read back as the persister does it. */
function saveAndRestore(from: QueryClient, to: QueryClient) {
  const text = serializeSavedCache({ timestamp: Date.now(), buster: "2", clientState: dehydrate(from, dehydrateOptions) });
  hydrate(to, JSON.parse(text).clientState);
  return JSON.parse(text).clientState as ReturnType<typeof dehydrate>;
}

/** The server: one row per workout. */
function server() {
  const s = { rows: new Map<string, number>(), finishes: 0 };
  return Object.assign(s, {
    async finish(e: WorkoutEntry) {
      s.finishes += 1;
      s.rows.set(e.id, setsOf(e));
      return e;
    },
  });
}

/** A phone's client with the finish registered as data/train.ts registers it, including its cache update on tap. */
function phone(srv: ReturnType<typeof server>, store: KeyValueStore) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const outbox = workoutOutbox<Vars>(store);
  client.setMutationDefaults(FINISH, {
    scope: { id: "workout" },
    mutationFn: forItsMember(async () => ({ uid: "casey" }), confirmedFinish(outbox, (v: Vars) => srv.finish(v.entry), async (saved) => saved)),
    // The app's own optimistic step: only reads already loaded are changed.
    onMutate: ({ uid, entry: e }: Vars) => showFinishedInCache(client, uid, e),
    ...workoutWriteRetry,
    retryDelay: 3,
  });
  return { client, outbox };
}

const clients: QueryClient[] = [];
afterEach(() => {
  onlineManager.setOnline(true);
  for (const c of clients.splice(0)) c.clear();
});

describe("the saved cache and a workout waiting for the server", () => {
  test("a week read that failed to refresh is restored with the waiting workout once, with the phone's sets", async () => {
    const srv = server();
    const store = memoryStore();
    const first = phone(srv, store);
    clients.push(first.client);
    await first.client.fetchQuery({ queryKey: WEEK, queryFn: async () => [entry("upper", 1)] });
    // Finished with no connection: held, shown on Today, waiting.
    onlineManager.setOnline(false);
    const v = { uid: "casey", entry: entry("upper", 3) };
    await first.outbox.hold(v);
    void first.client.getMutationCache().build(first.client, { mutationKey: FINISH }).execute(v).catch(() => undefined);
    // The finish's own step (it cancels reads under way) has laid the workout in before the later refresh starts.
    await new Promise((r) => setTimeout(r, 5));
    expect((first.client.getQueryData<WorkoutEntry[]>(WEEK) ?? []).map((w) => [w.id, setsOf(w)])).toEqual([["upper", 3]]);
    // Today's refresh fails: the server out of reach (run even while offline, as a refresh that was already under way).
    const observer = new QueryObserver(first.client, { queryKey: WEEK, networkMode: "always", queryFn: () => Promise.reject(new Error("Network request failed")) });
    const off = observer.subscribe(() => {});
    await observer.refetch();
    off();
    expect(first.client.getQueryState(WEEK)?.status).toBe("error");

    // Relaunched, still offline.
    const second = phone(srv, store);
    clients.push(second.client);
    const saved = saveAndRestore(first.client, second.client);
    const week = second.client.getQueryData<WorkoutEntry[]>(WEEK) ?? [];
    expect(week.map((w) => [w.id, setsOf(w)])).toEqual([["upper", 3]]);
    // The waiting finish is saved once, paused: the same workout, not a second one.
    expect(saved.mutations.map((m) => (m.state.variables as Vars).entry.id)).toEqual(["upper"]);
    // The server answers the week with its short copy before the finish lands: still the phone's copy, once. (The held
    // list is read at launch, as lib/held-workouts.ts does on import.)
    await second.outbox.load();
    const fresh = await second.client.fetchQuery({ queryKey: WEEK, staleTime: 0, networkMode: "always", queryFn: async () => withHeld([entry("upper", 1)], second.outbox.entries("casey")) });
    expect(fresh.map((w) => [w.id, setsOf(w)])).toEqual([["upper", 3]]);
  });

  test("a launch with the finish both held and restored from the saved cache lands it once, with every set", async () => {
    const srv = server();
    const store = memoryStore();
    const first = phone(srv, store);
    clients.push(first.client);
    onlineManager.setOnline(false);
    const v = { uid: "casey", entry: entry("upper", 3) };
    await first.outbox.hold(v);
    void first.client.getMutationCache().build(first.client, { mutationKey: FINISH }).execute(v).catch(() => undefined);

    // As the app launches: the held finish is queued at once (query.tsx), then the saved cache is restored with its
    // paused copy, then the phone comes online and both run, one behind the other.
    const second = phone(srv, store);
    clients.push(second.client);
    expect(await second.outbox.resend(second.client, FINISH, async () => ({ uid: "casey" }))).toBe(1);
    saveAndRestore(first.client, second.client);
    onlineManager.setOnline(true);
    await second.client.resumePausedMutations();
    const end = Date.now() + 2000;
    while (second.client.getMutationCache().findAll({ status: "pending" }).length > 0 && Date.now() < end) await new Promise((r) => setTimeout(r, 2));
    // Sent twice at most, and the server still has one workout with every set: finishWorkout replaces, never adds.
    expect(srv.rows).toEqual(new Map([["upper", 3]]));
    expect(srv.finishes).toBeLessThanOrEqual(2);
    expect(second.outbox.isHeld("upper")).toBe(false);
  });

  test("a running finish is never in the saved cache: only the held list carries it over a restart", async () => {
    const srv = server();
    const first = phone(srv, memoryStore());
    clients.push(first.client);
    let land: () => void = () => undefined;
    srv.finish = (e) => new Promise((r) => (land = () => r(e)));
    void first.client.getMutationCache().build(first.client, { mutationKey: FINISH }).execute({ uid: "casey", entry: entry("upper", 3) }).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 5));
    expect(dehydrate(first.client, dehydrateOptions).mutations).toEqual([]);
    land();
  });

  test("an offline launch keeps Today, Recent and History through a failed refresh, with the waiting workout once, and reconnecting sends it once", async () => {
    type Page = { workouts: WorkoutEntry[]; next: null; total: number | null };
    type List = { pages: Page[]; pageParams: null[] };
    const who = async () => ({ uid: "casey" });
    const srv = server();
    srv.rows.set("mon", 2).set("tue", 2);
    const listed = () => [...srv.rows].map(([id, sets]) => entry(id, sets)).reverse();
    const page = async (): Promise<Page> => ({ workouts: listed(), next: null, total: srv.rows.size });
    const store = memoryStore();

    // Last session, online: Today's week, Recent and the History list read, and saved (before the finish, as when the
    // app is closed before the saved copy is next written).
    const first = phone(srv, store);
    clients.push(first.client);
    const firstHeld = async () => first.outbox.entries("casey");
    await first.client.fetchQuery({ queryKey: WEEK, queryFn: async () => listed() });
    await first.client.fetchQuery(recentHistoryOptions<null>(first.client, "casey", page, first.outbox.isHeld, firstHeld));
    await first.client.fetchInfiniteQuery(historyListOptions<null>("casey", page, undefined, firstHeld));
    const saved = JSON.parse(serializeSavedCache({ timestamp: Date.now(), buster: "2", clientState: dehydrate(first.client, dehydrateOptions) })).clientState;
    // Then, with no connection, a workout is finished: held for the server.
    onlineManager.setOnline(false);
    const v = { uid: "casey", entry: entry("thu", 3) };
    await first.outbox.hold(v);
    void first.client.getMutationCache().build(first.client, { mutationKey: FINISH }).execute(v).catch(() => undefined);

    // Relaunched with no connection, in query.tsx's order: the held finish is queued on import, before the restore.
    const second = phone(srv, store);
    clients.push(second.client);
    const keys = [WEEK, recentHistoryKey("casey"), historyQueryKey("casey")];
    // Every refresh fails: a signal that reaches nothing (networkMode "always", so it runs and fails, not pauses).
    for (const queryKey of keys) second.client.setQueryDefaults(queryKey, { networkMode: "always", retry: false, queryFn: () => Promise.reject(new Error("Network request failed")) });
    expect(await second.outbox.resend(second.client, FINISH, who)).toBe(1);
    hydrate(second.client, saved);
    // afterRestore: paused writes resume (nothing while offline), the resend finds the finish already queued, the held
    // workout is laid into the restored reads, then every read refreshes.
    await second.client.resumePausedMutations();
    expect(await second.outbox.resend(second.client, FINISH, who)).toBe(0);
    expect(await second.outbox.showHeld(second.client, who)).toBe(1);
    await second.client.refetchQueries();
    for (const queryKey of keys) expect(second.client.getQueryState(queryKey)?.status).toBe("error");

    const shown = (client: QueryClient) => ({
      week: (client.getQueryData<WorkoutEntry[]>(WEEK) ?? []).map((w) => [w.id, setsOf(w)]).sort(),
      recent: (client.getQueryData<Page>(recentHistoryKey("casey"))?.workouts ?? []).map((w) => [w.id, setsOf(w)]),
      list: (client.getQueryData<List>(historyQueryKey("casey"))?.pages.flatMap((p) => p.workouts) ?? []).map((w) => [w.id, setsOf(w)]),
    });
    const expected = { week: [["mon", 2], ["thu", 3], ["tue", 2]], recent: [["thu", 3], ["tue", 2], ["mon", 2]], list: [["thu", 3], ["tue", 2], ["mon", 2]] };
    expect(shown(second.client)).toEqual(expected);
    // The failed reads are still saved with their last answer: a second offline launch shows the same, once.
    const third = new QueryClient();
    clients.push(third);
    saveAndRestore(second.client, third);
    expect(shown(third)).toEqual(expected);

    // The connection comes back: the finish goes once, then the reads refresh from the server, which lists it.
    onlineManager.setOnline(true);
    void second.outbox.resend(second.client, FINISH, who);
    await second.client.resumePausedMutations();
    const end = Date.now() + 2000;
    while (second.client.getMutationCache().findAll({ status: "pending" }).length > 0 && Date.now() < end) await new Promise((r) => setTimeout(r, 2));
    expect(srv.finishes).toBe(1);
    expect(srv.rows.get("thu")).toBe(3);
    expect(second.outbox.isHeld("thu")).toBe(false);
    const secondHeld = async () => second.outbox.entries("casey");
    second.client.setQueryDefaults(WEEK, { queryFn: async () => withHeld(listed(), second.outbox.entries("casey")) });
    await second.client.fetchQuery({ queryKey: WEEK, staleTime: 0 });
    await second.client.fetchQuery({ ...recentHistoryOptions<null>(second.client, "casey", page, second.outbox.isHeld, secondHeld), staleTime: 0 });
    await second.client.fetchInfiniteQuery({ ...historyListOptions<null>("casey", page, undefined, secondHeld), staleTime: 0 });
    expect(shown(second.client)).toEqual(expected);
  });

  test("sign-out leaves neither a saved read nor a held workout", async () => {
    const srv = server();
    const store = memoryStore();
    const p = phone(srv, store);
    clients.push(p.client);
    await p.client.fetchQuery({ queryKey: WEEK, queryFn: async () => [entry("upper", 3)] });
    await p.outbox.hold({ uid: "casey", entry: entry("upper", 3) });
    // As clearQueryCache does it.
    p.client.clear();
    await p.outbox.clear();
    const saved = dehydrate(p.client, dehydrateOptions);
    expect(saved.queries).toEqual([]);
    expect(saved.mutations).toEqual([]);
    expect(p.outbox.entries("casey")).toEqual([]);
    expect(store.data.get("fourcore-workout-outbox")).toBe("[]");
  });
});
