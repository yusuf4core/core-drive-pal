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
import { REMOVE_KEY, undoWorkoutDefaults } from "../src/lib/undo-workout-write";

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

/** The server: finished workouts with their member, XP from them, and every write as it arrived, with its session. */
function server() {
  const s = { reachable: true, finishMs: 0, refuseDelete: false, rows: new Map<string, { uid: string; entry: WorkoutEntry }>(), calls: [] as string[] };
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
    xp: (uid: string) => [...s.rows.values()].filter((r) => r.uid === uid).length * 10,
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
  const who = async (): Promise<SignedInNow> => (session.unreadable ? "unreadable" : { uid: session.uid });
  client.setMutationDefaults(FINISH, {
    scope: SCOPE,
    mutationFn: forItsMember(who, confirmedFinish(outbox, (v: Vars) => srv.finish(v, session.uid), async (saved) => saved)),
    onError: onFinishFailed(outbox, () => undefined),
    retry: workoutWriteRetry.retry,
    // Long enough that an Undo tapped while the finish waits is queued behind it before its next try.
    retryDelay: 20,
  });
  client.setMutationDefaults(
    REMOVE_KEY,
    undoWorkoutDefaults({
      outbox,
      signedIn: who,
      remove: (id) => srv.remove(id, session.uid),
      hide: async (uid, id) => void client.setQueryData<WorkoutEntry[]>(weekKey(uid), (old) => old?.filter((w) => w.id !== id)),
      refresh: (uid) => Promise.allSettled([client.invalidateQueries({ queryKey: weekKey(uid) }), client.invalidateQueries({ queryKey: gameKey(uid) })]),
      onRefused: (words) => told.push(words),
      retryDelay: () => 3,
    }),
  );
  const run = (key: readonly string[], v: unknown) => client.getMutationCache().build(client, { mutationKey: key }).execute(v).catch(() => undefined);
  // Today's week, read as data/queries.ts reads it: the server's workouts with the held ones laid in.
  const readWeek = (uid = "casey") => client.fetchQuery({ queryKey: weekKey(uid), queryFn: async () => withHeld(srv.list(uid), outbox.entries(uid), WEEK), staleTime: 0 });
  return {
    client,
    outbox,
    told,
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
    expect(srv.calls).toEqual(["finish run as casey", "delete run as casey"]);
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
    expect(srv.calls).toEqual(["delete run as casey"]);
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
    expect(srv.calls).toEqual([]);
    srv.reachable = true;
    await until(() => p.pending() === 0);
    expect(srv.calls).toEqual(["delete run as casey"]);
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
  test("the game read is read again once the delete has landed, and not before", async () => {
    const srv = server();
    const p = phone(srv, memoryStore(), { uid: "casey" });
    const game = new QueryObserver(p.client, { queryKey: gameKey("casey"), queryFn: async () => srv.xp("casey"), staleTime: Infinity });
    const stop = game.subscribe(() => undefined);
    try {
      await p.finish(logged("run"));
      await p.client.invalidateQueries({ queryKey: gameKey("casey") });
      expect(game.getCurrentResult().data).toBe(10);
      srv.reachable = false;
      void p.undo("run");
      await wait(40);
      // The delete has not landed: game-sync has not run, and the read is as it was.
      expect(game.getCurrentResult().data).toBe(10);
      srv.reachable = true;
      await until(() => p.pending() === 0);
      await until(() => game.getCurrentResult().data === 0 && !game.getCurrentResult().isFetching);
      expect(srv.calls.at(-1)).toBe("delete run as casey");
    } finally {
      stop();
    }
  });
});
