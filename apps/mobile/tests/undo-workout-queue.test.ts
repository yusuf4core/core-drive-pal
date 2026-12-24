// Undo for a workout logged from + Log, with the workout queue (lib/workout-outbox.ts): an undone workout never comes
// back. Driven with a real QueryClient against a simulated server, as tests/workout-outbox.test.ts does. The finish is
// registered as data/train.ts registers it; the delete is the app's own (undoWorkoutDefaults, lib/undo-workout-write.ts).
// A kill is a phone whose writes stop for good, and a relaunch is a new phone on the same storage, with the saved
// cache taken as the app's persister takes it (dehydrate: paused writes only) and restored as it restores it.
import { afterEach, describe, expect, test } from "bun:test";
import { dehydrate, hydrate, onlineManager, QueryClient, QueryObserver, type DehydratedState } from "@tanstack/react-query";
import { MemberError } from "@4core/core/member-error";
import type { WorkoutEntry } from "@4core/core/programmes";
import { withHeld, type SignedInNow } from "@4core/core/workout-outbox";
import { confirmedFinish, forItsMember, onFinishFailed, workoutOutbox, workoutWriteRetry, type KeyValueStore } from "../src/lib/workout-outbox";
import { REMOVE_KEY, undoGameSync, undoWorkoutDefaults, type UndoWorkoutDeps } from "../src/lib/undo-workout-write";

const FINISH = ["train", "finish"];
const SCOPE = { id: "workout" };
const WEEK = { from: "2026-12-21", to: "2026-12-27" };
const weekKey = (uid: string) => [uid, "workouts", WEEK.from, WEEK.to];
const gameKey = (uid: string) => [uid, "game"];

type Vars = { uid: string; entry: WorkoutEntry; planId: null; planSessionId: null };
type Session = { uid: string | null; unreadable?: boolean };
const entry = (id: string) => ({ id, date: "2026-12-24", title: "Run", exercises: [] }) as unknown as WorkoutEntry;
const logged = (id: string, uid = "casey"): Vars => ({ uid, entry: entry(id), planId: null, planSessionId: null });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fast = () => wait(2);

async function until(ok: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error("timed out waiting");
    await wait(2);
  }
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

/**
 * The server: finished workouts with their member, every write as it arrived with its session, and the game rows,
 * which only game-sync writes (the workouts it counted at its last run, for each member).
 */
function server() {
  const s = { reachable: true, finishMs: 0, syncMs: 0, refuseDelete: false, syncFails: false, rows: new Map<string, { uid: string; entry: WorkoutEntry }>(), game: new Map<string, string[]>(), calls: [] as string[] };
  const net = () => {
    if (!s.reachable) throw new TypeError("Network request failed");
  };
  return Object.assign(s, {
    async finish(v: Vars, as: string | null) {
      net();
      if (s.finishMs) await wait(s.finishMs);
      s.calls.push(`finish ${v.entry.id} as ${as}`);
      s.rows.set(v.entry.id, { uid: v.uid, entry: v.entry });
      return v.entry;
    },
    // As deleteWorkout under row level security: only the member's own row goes, and a row that is not there is no error.
    async remove(id: string, as: string | null) {
      net();
      s.calls.push(`delete ${id} as ${as}`);
      if (s.refuseDelete) throw new MemberError("That didn’t work. Try again in a moment.", "23503");
      if (s.rows.get(id)?.uid === as) s.rows.delete(id);
    },
    list: (uid: string) => [...s.rows.values()].filter((r) => r.uid === uid).map((r) => r.entry),
    // game-sync replays the member's whole log, so any later run catches up on one that failed.
    async sync(as: string | null) {
      net();
      if (s.syncMs) await wait(s.syncMs);
      s.calls.push(`sync as ${as}`);
      if (s.syncFails) throw new Error("Game sync failed.");
      if (as) s.game.set(as, [...s.rows.entries()].filter(([, r]) => r.uid === as).map(([id]) => id).sort());
    },
    gameOf: (uid: string) => s.game.get(uid) ?? [],
  });
}

const clients: QueryClient[] = [];
afterEach(() => {
  onlineManager.setOnline(true);
  for (const c of clients.splice(0)) c.clear();
});

function phone(srv: ReturnType<typeof server>, store: KeyValueStore, session: Session) {
  const client = new QueryClient();
  clients.push(client);
  const outbox = workoutOutbox<Vars>(store);
  const told: string[] = [];
  // What the celebrations hold (lib/celebrations.ts) is told, in order: "landed run", "synced", "kept run".
  const cheers: Array<{ what: string; at: number }> = [];
  const who = async (): Promise<SignedInNow> => (session.unreadable ? "unreadable" : { uid: session.uid });
  client.setMutationDefaults(FINISH, {
    scope: SCOPE,
    // As data/train.ts: game-sync once the workout is safe, and a failing one never fails the finish.
    mutationFn: forItsMember(
      who,
      confirmedFinish(
        outbox,
        (v: Vars) => srv.finish(v, session.uid),
        async (saved) => {
          await srv.sync(session.uid).catch(() => null);
          return saved;
        },
      ),
    ),
    onError: onFinishFailed(outbox, () => undefined),
    onSettled: (_d, _e, v: Vars) => void client.invalidateQueries({ queryKey: gameKey(v.uid) }),
    retry: workoutWriteRetry.retry,
    // Long enough that an Undo tapped while the finish waits is queued behind it before its next try.
    retryDelay: 20,
  });
  const deps: UndoWorkoutDeps<Vars> = {
    outbox,
    signedIn: who,
    remove: (id) => srv.remove(id, session.uid),
    sync: () => srv.sync(session.uid),
    hide: async (uid, id) => void client.setQueryData<WorkoutEntry[]>(weekKey(uid), (old) => old?.filter((w) => w.id !== id)),
    refresh: (uid) => Promise.allSettled([client.invalidateQueries({ queryKey: weekKey(uid) }), client.invalidateQueries({ queryKey: gameKey(uid) })]),
    onRefused: (words) => told.push(words),
    celebrations: {
      landed: (_uid, id) => void cheers.push({ what: `landed ${id}`, at: Date.now() }),
      synced: (_uid, startedAt) => void cheers.push({ what: "synced", at: startedAt }),
      kept: (_uid, id) => void cheers.push({ what: `kept ${id}`, at: Date.now() }),
    },
    retryDelay: () => 3,
  };
  client.setMutationDefaults(REMOVE_KEY, undoWorkoutDefaults(deps));
  // As data/undo-workout.ts resyncAfterUndo, run by lib/query.tsx.
  const resync = undoGameSync(deps);
  const run = (key: readonly string[], v: unknown) => client.getMutationCache().build(client, { mutationKey: key }).execute(v).catch(() => undefined);
  // Today's week, read as data/queries.ts reads it: the server's workouts with the held ones laid in.
  const readWeek = (uid = "casey") => client.fetchQuery({ queryKey: weekKey(uid), queryFn: async () => withHeld(srv.list(uid), outbox.entries(uid), WEEK), staleTime: 0 });
  return {
    client,
    outbox,
    told,
    cheers,
    who,
    // As useTrainActions().finish: held first, then queued.
    finish: (v: Vars) => {
      void outbox.hold(v);
      return run(FINISH, v);
    },
    // As the toast's Undo.
    undo: (id: string, uid = "casey") => run(REMOVE_KEY, { uid, id, failed: "not removed" }),
    readWeek,
    pending: () => client.getMutationCache().findAll({ status: "pending" }).length,
    deletePaused: () => client.getMutationCache().findAll({ mutationKey: REMOVE_KEY }).some((m) => m.state.isPaused),
    // As lib/query.tsx resendHeldWorkouts.
    resendAll: async () => {
      await outbox.resend(client, FINISH, who, fast);
      await outbox.resendUndone(client, REMOVE_KEY, who, fast);
      await outbox.resyncOwed(who, resync, fast);
    },
    // As the persister: the saved cache restored, then the paused writes resumed.
    restore: async (saved: DehydratedState) => {
      hydrate(client, saved);
      await client.resumePausedMutations();
    },
  };
}

/** The saved cache as the app's persister writes it (paused writes only), through JSON. */
const savedCache = (client: QueryClient): DehydratedState => JSON.parse(JSON.stringify(dehydrate(client)));

type Order = "resend first" | "restore first";

/** Relaunches on the same storage with the saved cache, in one order of the launch resend and the restore. */
async function relaunch(srv: ReturnType<typeof server>, store: KeyValueStore, saved: DehydratedState, order: Order, unreadable: boolean) {
  const session: Session = { uid: "casey", unreadable };
  const p = phone(srv, store, session);
  // While the session cannot be read, the resend waits and the restored writes keep trying; then it can be read.
  if (unreadable) setTimeout(() => (session.unreadable = false), 40);
  if (order === "resend first") {
    const resent = p.resendAll();
    if (!unreadable) await resent;
    await p.restore(saved);
    await resent;
  } else {
    const restored = p.restore(saved);
    await p.resendAll();
    await restored;
  }
  await until(() => p.pending() === 0);
  return p;
}

/** The workout writes the server had, without game-sync. */
const writes = (srv: ReturnType<typeof server>) => srv.calls.filter((c) => !c.startsWith("sync"));

/** Not on the server, not drawn on the phone, nothing said. */
async function goneEverywhere(srv: ReturnType<typeof server>, p: ReturnType<typeof phone>) {
  expect(srv.rows.has("run")).toBe(false);
  expect(srv.calls.filter((c) => c.startsWith("finish run") && srv.calls.indexOf(c) > srv.calls.lastIndexOf("delete run as casey"))).toEqual([]);
  expect(p.outbox.isHeld("run")).toBe(false);
  expect(p.outbox.entries("casey")).toEqual([]);
  expect((await p.readWeek()).map((w) => w.id)).not.toContain("run");
  await p.outbox.showHeld(p.client, p.who);
  expect((p.client.getQueryData<WorkoutEntry[]>(weekKey("casey")) ?? []).map((w) => w.id)).not.toContain("run");
  expect(p.told).toEqual([]);
}

describe("(a) Undo with the server out of reach, then the app killed", () => {
  const cases: Array<{ name: string; kill: (srv: ReturnType<typeof server>, store: KeyValueStore) => Promise<DehydratedState> }> = [
    {
      name: "the finish never reached the server and was still trying",
      kill: async (srv, store) => {
        srv.reachable = false;
        const session: Session = { uid: "casey" };
        const p = phone(srv, store, session);
        void p.finish(logged("run"));
        await wait(5);
        void p.undo("run");
        await until(() => p.deletePaused());
        const saved = savedCache(p.client);
        // Only the delete is saved with the cache: the finish was mid-try, not paused.
        expect(saved.mutations.map((m) => m.mutationKey)).toEqual([REMOVE_KEY]);
        session.uid = "killed";
        p.client.clear();
        srv.reachable = true;
        return saved;
      },
    },
    {
      name: "the phone was offline, so the finish and the delete were both saved with the cache",
      kill: async (srv, store) => {
        onlineManager.setOnline(false);
        const session: Session = { uid: "casey" };
        const p = phone(srv, store, session);
        void p.finish(logged("run"));
        void p.undo("run");
        await until(() => p.deletePaused() && p.outbox.isHeld("run") === false);
        const saved = savedCache(p.client);
        expect(saved.mutations.map((m) => m.mutationKey)).toEqual([FINISH, REMOVE_KEY]);
        session.uid = "killed";
        p.client.clear();
        onlineManager.setOnline(true);
        return saved;
      },
    },
    {
      name: "the phone was offline and killed before the cache was saved again (the persister waits up to a second), so only the finish was saved",
      kill: async (srv, store) => {
        onlineManager.setOnline(false);
        const session: Session = { uid: "casey" };
        const p = phone(srv, store, session);
        void p.finish(logged("run"));
        await until(() => p.client.getMutationCache().getAll().some((m) => m.state.isPaused));
        const saved = savedCache(p.client);
        void p.undo("run");
        await until(() => p.deletePaused() && p.outbox.isHeld("run") === false);
        expect(saved.mutations.map((m) => m.mutationKey)).toEqual([FINISH]);
        session.uid = "killed";
        p.client.clear();
        onlineManager.setOnline(true);
        return saved;
      },
    },
    {
      name: "the finish had reached the server and the delete was still trying, so nothing was saved with the cache",
      kill: async (srv, store) => {
        const session: Session = { uid: "casey" };
        const p = phone(srv, store, session);
        await p.finish(logged("run"));
        expect(srv.rows.has("run")).toBe(true);
        srv.reachable = false;
        void p.undo("run");
        await wait(30);
        const saved = savedCache(p.client);
        expect(saved.mutations).toEqual([]);
        session.uid = "killed";
        p.client.clear();
        srv.reachable = true;
        return saved;
      },
    },
  ];
  for (const c of cases) {
    for (const order of ["resend first", "restore first"] as Order[]) {
      for (const unreadable of [false, true]) {
        test(`${c.name}: relaunched, ${order}, session ${unreadable ? "unreadable at first" : "readable"}`, async () => {
          const srv = server();
          const store = memoryStore();
          const saved = await c.kill(srv, store);
          const p = await relaunch(srv, store, saved, order, unreadable);
          await goneEverywhere(srv, p);
          // Never sent under anyone else, and never as nobody.
          expect(srv.calls.filter((x) => !x.endsWith("as casey"))).toEqual([]);
        });
      }
    }
  }
});

describe("(b) a finish in flight when Undo is tapped", () => {
  test("lands, then the delete follows it and takes it away", async () => {
    const srv = server();
    srv.finishMs = 30;
    const p = phone(srv, memoryStore(), { uid: "casey" });
    void p.finish(logged("run"));
    await wait(5);
    void p.undo("run");
    await until(() => p.pending() === 0);
    expect(writes(srv)).toEqual(["finish run as casey", "delete run as casey"]);
    expect(srv.rows.has("run")).toBe(false);
    // Remembered after the delete lands, so a finish restored with an older saved cache still does nothing.
    expect(await p.outbox.isUndone("run")).toBe(true);
    await goneEverywhere(srv, p);
  });
});

describe("(c) Undo, then a sign-out and another member signs in", () => {
  test("the delete never runs under the other member, and runs when its own member is back", async () => {
    const srv = server();
    const store = memoryStore();
    const session: Session = { uid: "casey" };
    const p = phone(srv, store, session);
    await p.finish(logged("run"));
    srv.reachable = false;
    void p.undo("run");
    await wait(20);
    // Sign-out, as clearQueryCache: the cache and the held finishes go.
    session.uid = null;
    p.client.clear();
    await p.outbox.clear();
    session.uid = "sam";
    srv.reachable = true;
    await wait(40);
    const next = phone(srv, store, session);
    expect(await next.outbox.resendUndone(next.client, REMOVE_KEY, next.who, fast)).toBe(0);
    await wait(20);
    expect(srv.calls.filter((c) => c.startsWith("delete"))).toEqual([]);
    expect(srv.rows.get("run")?.uid).toBe("casey");
    // The first member signs in again: the workout they undid is taken away.
    session.uid = "casey";
    expect(await next.outbox.resendUndone(next.client, REMOVE_KEY, next.who, fast)).toBe(1);
    await until(() => next.pending() === 0);
    expect(srv.calls.filter((c) => c.startsWith("delete"))).toEqual(["delete run as casey"]);
    expect(srv.rows.has("run")).toBe(false);
  });
});

describe("(d) Undo in the one workout queue", () => {
  test("tapped before the finish has gone: the finish is never sent, the delete follows it harmlessly, nothing is left held", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    void p.finish(logged("run"));
    void p.undo("run");
    await until(() => p.pending() === 0);
    expect(writes(srv)).toEqual(["delete run as casey"]);
    await goneEverywhere(srv, p);
  });

  test("while the finish waits for a server out of reach: it is let go at once and never sent; the delete waits for the server", async () => {
    const srv = server();
    srv.reachable = false;
    const p = phone(srv, memoryStore(), { uid: "casey" });
    void p.finish(logged("run"));
    await wait(5);
    void p.undo("run");
    await until(() => p.outbox.isHeld("run") === false);
    await wait(80);
    // The finish did nothing on its next try; the delete is still trying, with nothing said.
    expect(p.pending()).toBe(1);
    expect(p.told).toEqual([]);
    expect(writes(srv)).toEqual([]);
    srv.reachable = true;
    await until(() => p.pending() === 0);
    expect(writes(srv)).toEqual(["delete run as casey"]);
    await goneEverywhere(srv, p);
  });

  test("a server out of reach once the delete runs: no message after 3 tries, it keeps trying, and lands when the server answers", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    await p.finish(logged("run"));
    srv.reachable = false;
    void p.undo("run");
    await wait(80);
    expect(p.pending()).toBe(1);
    expect(p.told).toEqual([]);
    expect(srv.rows.has("run")).toBe(true);
    srv.reachable = true;
    await until(() => p.pending() === 0);
    await goneEverywhere(srv, p);
  });

  test("a delete the database refuses for good: tried 3 times, the member is told once, and it is no longer undone", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    await p.finish(logged("run"));
    srv.refuseDelete = true;
    await p.undo("run");
    expect(srv.calls.filter((c) => c.startsWith("delete"))).toHaveLength(3);
    expect(p.told).toEqual(["not removed"]);
    expect(await p.outbox.isUndone("run")).toBe(false);
    expect(srv.rows.has("run")).toBe(true);
  });
});

describe("(e) XP, streak and cores follow the delete", () => {
  test("the game read is read again once the delete has landed and game-sync has run, and not before", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    const game = new QueryObserver(p.client, { queryKey: gameKey("casey"), queryFn: async () => srv.gameOf("casey"), staleTime: Infinity });
    const stop = game.subscribe(() => undefined);
    try {
      await p.finish(logged("run"));
      await until(() => game.getCurrentResult().data?.join() === "run" && !game.getCurrentResult().isFetching);
      srv.reachable = false;
      void p.undo("run");
      await wait(40);
      // The delete has not landed: game-sync has not run, and the read is as it was.
      expect(game.getCurrentResult().data).toEqual(["run"]);
      srv.reachable = true;
      await until(() => p.pending() === 0);
      await until(() => game.getCurrentResult().data?.length === 0 && !game.getCurrentResult().isFetching);
      expect(srv.calls.slice(-2)).toEqual(["delete run as casey", "sync as casey"]);
    } finally {
      stop();
    }
  });

  test("game-sync failing after the delete never holds the queue: a later workout reaches the server, and the game rows catch up at the next game-sync", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    const game = new QueryObserver(p.client, { queryKey: gameKey("casey"), queryFn: async () => srv.gameOf("casey"), staleTime: Infinity });
    const stop = game.subscribe(() => undefined);
    try {
      await p.finish(logged("run"));
      srv.syncFails = true;
      void p.undo("run");
      void p.finish(logged("next"));
      await until(() => p.pending() === 0);
      // The delete was sent once, the later workout is on the server, and nothing was said.
      expect(writes(srv)).toEqual(["finish run as casey", "delete run as casey", "finish next as casey"]);
      expect([...srv.rows.keys()]).toEqual(["next"]);
      expect(p.told).toEqual([]);
      // The game rows still count the undone workout: game-sync has not run since.
      await until(() => !game.getCurrentResult().isFetching);
      expect(game.getCurrentResult().data).toEqual(["run"]);
      // The next write's game-sync replays the whole log, and the read follows it.
      srv.syncFails = false;
      await p.finish(logged("third"));
      await until(() => game.getCurrentResult().data?.join() === "next,third" && !game.getCurrentResult().isFetching);
      expect(writes(srv).filter((c) => c.startsWith("delete"))).toEqual(["delete run as casey"]);
    } finally {
      stop();
    }
  });
});

describe("the phone's undone list", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const heldOf = (id: string) => ({ uid: "casey", id, heldAt: 1, vars: logged(id) });

  test("a held copy left behind after its delete landed (its release never saved): let go on the next resend, never sent or drawn", async () => {
    const srv = server();
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", JSON.stringify([heldOf("run")]));
    store.data.set("fourcore-workout-outbox:undone", JSON.stringify([{ uid: "casey", id: "run", at: Date.now() - 1000, deletedAt: Date.now() - 500 }]));
    const p = phone(srv, store, { uid: "casey" });
    expect(await p.outbox.resend(p.client, FINISH, p.who, fast)).toBe(1);
    await until(() => p.pending() === 0);
    expect(JSON.parse(store.data.get("fourcore-workout-outbox") ?? "null")).toEqual([]);
    // Relaunched: nothing left to send.
    const again = phone(srv, store, { uid: "casey" });
    expect(await again.outbox.resend(again.client, FINISH, again.who, fast)).toBe(0);
    expect(writes(srv)).toEqual([]);
    await goneEverywhere(srv, again);
  });

  test("text that is not a list is kept aside, read as nothing undone, and a finish is then sent (never dropped)", async () => {
    const srv = server();
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox:undone", "{not a list");
    const p = phone(srv, store, { uid: "casey" });
    await p.finish(logged("run"));
    expect(srv.rows.has("run")).toBe(true);
    await p.undo("next");
    expect(store.data.get("fourcore-workout-outbox:undone:unreadable")).toBe("{not a list");
    expect(JSON.parse(store.data.get("fourcore-workout-outbox:undone") ?? "[]").map((u: { id: string }) => u.id)).toEqual(["next"]);
  });

  test("while the phone cannot read the undone list, a held finish waits rather than send a workout that may be undone", async () => {
    const srv = server();
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", JSON.stringify([heldOf("run")]));
    store.data.set("fourcore-workout-outbox:undone", JSON.stringify([{ uid: "casey", id: "run", at: Date.now() - 1000 }]));
    let failing = true;
    const flaky: KeyValueStore = {
      getItem: async (k) => {
        if (failing && k.endsWith(":undone")) throw new Error("storage failed");
        return store.getItem(k);
      },
      setItem: (k, v) => store.setItem(k, v),
      removeItem: (k) => store.removeItem(k),
    };
    const p = phone(srv, flaky, { uid: "casey" });
    expect(await p.outbox.resend(p.client, FINISH, p.who, fast)).toBe(1);
    await wait(60);
    expect(p.pending()).toBe(1);
    expect(writes(srv)).toEqual([]);
    failing = false;
    await until(() => p.pending() === 0);
    expect(writes(srv)).toEqual([]);
    expect(p.outbox.isHeld("run")).toBe(false);
  });

  test("a delete not confirmed in 30 days is let go; one confirmed a day ago is still kept", async () => {
    const srv = server();
    const store = memoryStore();
    const now = Date.now();
    store.data.set(
      "fourcore-workout-outbox:undone",
      JSON.stringify([
        { uid: "casey", id: "old", at: now - 31 * DAY },
        { uid: "casey", id: "landed", at: now - 2 * DAY, deletedAt: now - DAY },
      ]),
    );
    const p = phone(srv, store, { uid: "casey" });
    expect(await p.outbox.resendUndone(p.client, REMOVE_KEY, p.who, fast)).toBe(0);
    expect(await p.outbox.isUndone("old")).toBe(false);
    expect(await p.outbox.isUndone("landed")).toBe(true);
  });

  test("deleting the account on this phone clears the list and its kept-aside copy", async () => {
    const srv = server();
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox:undone:unreadable", "{old");
    const p = phone(srv, store, { uid: "casey" });
    await p.finish(logged("run"));
    srv.reachable = false;
    void p.undo("run");
    await until(() => (store.data.get("fourcore-workout-outbox:undone") ?? "").includes("run"));
    await p.outbox.clearUndone();
    expect(store.data.get("fourcore-workout-outbox:undone")).toBe("[]");
    expect(store.data.has("fourcore-workout-outbox:undone:unreadable")).toBe(false);
    const next = phone(srv, store, { uid: "casey" });
    srv.reachable = true;
    expect(await next.outbox.resendUndone(next.client, REMOVE_KEY, next.who, fast)).toBe(0);
  });
});

describe("game-sync owed after an undone workout's delete landed", () => {
  const syncs = (srv: ReturnType<typeof server>) => srv.calls.filter((c) => c.startsWith("sync"));
  const deletes = (srv: ReturnType<typeof server>) => srv.calls.filter((c) => c.startsWith("delete"));
  const savedUndone = (store: ReturnType<typeof memoryStore>) => JSON.parse(store.data.get("fourcore-workout-outbox:undone") ?? "[]") as Array<{ id: string; syncOwed?: boolean }>;
  /** The state a kill leaves when the delete landed and its game-sync never ran: the game rows still count the workout. */
  function deletedNotSynced(srv: ReturnType<typeof server>, store: ReturnType<typeof memoryStore>) {
    srv.game.set("casey", ["run"]);
    store.data.set("fourcore-workout-outbox:undone", JSON.stringify([{ uid: "casey", id: "run", at: Date.now() - 2000, deletedAt: Date.now() - 1000, syncOwed: true }]));
  }

  test("a game-sync that fails is owed, and runs again on the next resend until one succeeds; the delete is never sent again, and nothing is said", async () => {
    const srv = server();
    const store = memoryStore();
    const p = phone(srv, store, { uid: "casey" });
    await p.finish(logged("run"));
    expect(srv.gameOf("casey")).toEqual(["run"]);
    srv.syncFails = true;
    await p.undo("run");
    await until(() => syncs(srv).length === 2 && savedUndone(store)[0]?.syncOwed === true);
    expect(srv.gameOf("casey")).toEqual(["run"]);
    // Still failing: tried again, still owed.
    await p.resendAll();
    await until(() => syncs(srv).length === 3);
    await wait(10);
    expect(savedUndone(store)[0]?.syncOwed).toBe(true);
    srv.syncFails = false;
    await p.resendAll();
    await until(() => srv.gameOf("casey").length === 0 && savedUndone(store)[0]?.syncOwed === false);
    // Nothing owed now: the next resend runs no game-sync.
    const before = syncs(srv).length;
    await p.resendAll();
    await wait(20);
    expect(syncs(srv).length).toBe(before);
    expect(deletes(srv)).toEqual(["delete run as casey"]);
    expect(p.told).toEqual([]);
    expect(p.pending()).toBe(0);
  });

  for (const unreadable of [false, true]) {
    test(`killed after the delete landed and before its game-sync: the next launch runs it (session ${unreadable ? "unreadable at first" : "readable"})`, async () => {
      const srv = server();
      const store = memoryStore();
      deletedNotSynced(srv, store);
      const session: Session = { uid: "casey", unreadable };
      const p = phone(srv, store, session);
      if (unreadable) setTimeout(() => (session.unreadable = false), 40);
      await p.resendAll();
      await until(() => srv.gameOf("casey").length === 0);
      await until(() => savedUndone(store)[0]?.syncOwed === false);
      expect(syncs(srv)).toEqual(["sync as casey"]);
      expect(deletes(srv)).toEqual([]);
      // Nothing went into the workout queue.
      expect(p.client.getMutationCache().getAll()).toEqual([]);
    });
  }

  test("another member signed in: no game-sync under them; the member who undid it back: it runs", async () => {
    const srv = server();
    const store = memoryStore();
    deletedNotSynced(srv, store);
    const session: Session = { uid: "sam" };
    const p = phone(srv, store, session);
    await p.resendAll();
    await wait(20);
    expect(syncs(srv)).toEqual([]);
    session.uid = "casey";
    await p.resendAll();
    await until(() => srv.gameOf("casey").length === 0);
    expect(syncs(srv)).toEqual(["sync as casey"]);
  });

  test("a game-sync that loses its member mid-way (signed out) is not counted, and runs for them later", async () => {
    const srv = server();
    const store = memoryStore();
    deletedNotSynced(srv, store);
    const session: Session = { uid: null };
    const p = phone(srv, store, session);
    // Run straight as the app would after the delete, with nobody signed in: never sent, still owed.
    await p.outbox.resyncOwed(async () => ({ uid: "casey" }), (uid) => undoGameSync({ outbox: p.outbox, signedIn: p.who, sync: () => srv.sync(session.uid), refresh: async () => undefined })(uid), fast);
    await wait(20);
    expect(syncs(srv)).toEqual([]);
    expect(savedUndone(store)[0]?.syncOwed).toBe(true);
  });

  test("one at a time: a resend while the owed game-sync is still running starts no second one", async () => {
    const srv = server();
    const store = memoryStore();
    deletedNotSynced(srv, store);
    srv.syncMs = 80;
    const p = phone(srv, store, { uid: "casey" });
    void p.resendAll();
    await wait(15);
    expect(srv.calls).toEqual([]);
    // Launch, then coming back to the app and a reconnect, all while the first game-sync is on its way.
    await p.resendAll();
    await p.resendAll();
    await until(() => savedUndone(store)[0]?.syncOwed === false);
    await wait(20);
    expect(syncs(srv)).toEqual(["sync as casey"]);
  });

  test("a delete that lands while a slow game-sync runs is still owed afterwards: that sync started before it", async () => {
    const srv = server();
    const store = memoryStore();
    const p = phone(srv, store, { uid: "casey" });
    await p.finish(logged("run"));
    await p.finish(logged("walk"));
    // From here, the first game-sync is slow and succeeds; every later one fails.
    const real = srv.sync;
    let runs = 0;
    srv.sync = async (as) => {
      runs += 1;
      if (runs > 1) throw new Error("Game sync failed.");
      await wait(120);
      return real(as);
    };
    await p.undo("run");
    // The run's game-sync has started and is still running when the walk's delete lands.
    await until(() => runs === 1);
    await p.undo("walk");
    await until(() => !srv.rows.has("walk") && runs === 2);
    await until(() => savedUndone(store).find((u) => u.id === "run")?.syncOwed === false, 1000);
    expect(savedUndone(store).find((u) => u.id === "walk")?.syncOwed).toBe(true);
  });

  test("never holds the workout queue: a new workout lands while the owed game-sync is still running", async () => {
    const srv = server();
    const store = memoryStore();
    deletedNotSynced(srv, store);
    srv.syncMs = 150;
    const p = phone(srv, store, { uid: "casey" });
    await p.resendAll();
    await wait(5);
    void p.finish(logged("next"));
    await until(() => srv.rows.has("next"), 100);
    // The owed game-sync has not finished: the game rows still count the deleted workout.
    expect(srv.gameOf("casey")).toEqual(["run"]);
    await until(() => !srv.gameOf("casey").includes("run"));
  });
});

describe("a refused delete puts the workout back", () => {
  test("the reads are taken again once it is refused, so the workout shows again", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    let reads = 0;
    const week = new QueryObserver(p.client, {
      queryKey: weekKey("casey"),
      queryFn: async () => {
        reads += 1;
        return withHeld(srv.list("casey"), p.outbox.entries("casey"), WEEK);
      },
      staleTime: Infinity,
    });
    const stop = week.subscribe(() => undefined);
    try {
      await p.finish(logged("run"));
      await p.client.invalidateQueries({ queryKey: weekKey("casey") });
      await until(() => (week.getCurrentResult().data ?? []).some((w) => w.id === "run"));
      srv.refuseDelete = true;
      const before = reads;
      await p.undo("run");
      await until(() => reads > before && !week.getCurrentResult().isFetching);
      expect((week.getCurrentResult().data ?? []).map((w) => w.id)).toEqual(["run"]);
      expect(p.told).toEqual(["not removed"]);
    } finally {
      stop();
    }
  });
});

describe("celebrations held back for an undone workout (lib/celebrations.ts)", () => {
  const whats = (p: { cheers: Array<{ what: string }> }) => p.cheers.map((c) => c.what);

  test("let go only by a game-sync that started after the delete landed, once the game is read again", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    await p.finish(logged("run"));
    srv.syncMs = 30;
    // The game read taken again, in the same list, so its order against "synced" shows.
    const stop = p.client.getQueryCache().subscribe((e) => {
      if (e.type === "updated" && e.action.type === "invalidate" && e.query.queryKey[1] === "game") p.cheers.push({ what: "game read again", at: Date.now() });
    });
    p.client.setQueryData(gameKey("casey"), { level: 2 });
    try {
      await p.undo("run");
      await until(() => whats(p).includes("synced"));
      // The delete's own refresh reads the game first; the one after game-sync comes before "synced".
      expect([...new Set(whats(p))]).toEqual(["landed run", "game read again", "synced"]);
      expect(whats(p).lastIndexOf("game read again")).toBeLessThan(whats(p).indexOf("synced"));
      const reads = whats(p).filter((w) => w === "game read again").length;
      const landed = p.cheers.find((c) => c.what === "landed run")!;
      const synced = p.cheers.find((c) => c.what === "synced")!;
      // The sync that lets it go started once the delete had landed.
      expect(synced.at).toBeGreaterThanOrEqual(landed.at);
      expect(reads).toBeGreaterThan(0);
      expect(srv.gameOf("casey")).toEqual([]);
    } finally {
      stop();
    }
  });

  test("a game-sync that fails lets nothing go; the next one that succeeds does", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    await p.finish(logged("run"));
    srv.syncFails = true;
    await p.undo("run");
    await until(() => srv.calls.filter((c) => c.startsWith("sync")).length === 2);
    await wait(20);
    expect(whats(p)).toEqual(["landed run"]);
    srv.syncFails = false;
    await p.resendAll();
    await until(() => whats(p).includes("synced"));
    expect(whats(p)).toEqual(["landed run", "synced"]);
  });

  test("a delete refused for good lets go as kept", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    await p.finish(logged("run"));
    srv.refuseDelete = true;
    await p.undo("run");
    await until(() => whats(p).length > 0);
    expect(whats(p)).toEqual(["kept run"]);
  });
});
