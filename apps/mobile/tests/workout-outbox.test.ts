// A workout's saves and its finish are never dropped (lib/workout-outbox.ts, rules in core workout-outbox.ts), driven
// with a real QueryClient against a simulated server that, like the real one, keeps one open workout per member and
// closes any other at its last saved set when a new one is saved live.
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { MemberError } from "@4core/core/member-error";
import type { WorkoutEntry } from "@4core/core/programmes";
import { withHeld, type RefusedTry, type SignedInNow } from "@4core/core/workout-outbox";
import { confirmedFinish, forItsMember, onFinishFailed, workoutOutbox, workoutWriteRetry, type KeyValueStore } from "../src/lib/workout-outbox";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");
const LIVE = ["train", "live"];
const FINISH = ["train", "finish"];
const SCOPE = { id: "workout" };

type Vars = { uid: string; entry: WorkoutEntry; planId: null; planSessionId: null };
const entry = (id: string, sets: number, title = "Upper B", date = "2026-12-24") => ({ id, date, title, exercises: [{ sets: Array.from({ length: sets }, () => ({ done: true })) }] }) as unknown as WorkoutEntry;
const vars = (uid: string, e: WorkoutEntry): Vars => ({ uid, entry: e, planId: null, planSessionId: null });
const setsOf = (e: WorkoutEntry) => e.exercises[0]?.sets.length ?? 0;

async function until(ok: () => boolean, ms = 2000) {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error("timed out waiting");
    await new Promise((r) => setTimeout(r, 2));
  }
}

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

/** A session reader for resend: this member signed in. */
const as = (uid: string | null) => async (): Promise<SignedInNow> => ({ uid });
/** A session reader for resend that follows the test's `signed` session, as the app's reads the phone's. */
const who = async (): Promise<SignedInNow> => (signed.unreadable || signed.throws ? "unreadable" : { uid: signed.uid });

/** The server: one open workout per member; a live save closes any other open one at its last set (or drops it). */
function server() {
  type Row = { sets: number; finished: boolean; auto: boolean };
  const s = { reachable: true, refuse: false, rows: new Map<string, Row>(), finishes: 0, lives: 0 };
  const net = () => {
    if (!s.reachable) throw new TypeError("Network request failed");
  };
  return Object.assign(s, {
    async live(e: WorkoutEntry) {
      net();
      s.lives += 1;
      for (const [id, row] of s.rows) {
        if (id === e.id || row.finished) continue;
        if (row.sets === 0) s.rows.delete(id);
        else s.rows.set(id, { ...row, finished: true, auto: true });
      }
      s.rows.set(e.id, { sets: setsOf(e), finished: false, auto: false });
      return e;
    },
    async finish(e: WorkoutEntry) {
      net();
      s.finishes += 1;
      if (s.refuse) throw new MemberError("That didn’t work. Try again in a moment.", "23514");
      s.rows.set(e.id, { sets: setsOf(e), finished: true, auto: false });
      return e;
    },
  });
}

/** A phone: its own QueryClient, the workout writes registered as data/train.ts registers them, and the outbox. */
type Session = { uid: string | null; unreadable?: boolean; throws?: boolean };
function phone(srv: ReturnType<typeof server>, store: KeyValueStore, signedIn: Session) {
  const client = new QueryClient();
  const outbox = workoutOutbox<Vars>(store);
  const refused: WorkoutEntry[] = [];
  // As train.ts reads it: an error from getSession is "unreadable"; no session and no error is nobody.
  const who = async (): Promise<SignedInNow> => {
    if (signedIn.throws) throw new Error("storage failed");
    return signedIn.unreadable ? "unreadable" : { uid: signedIn.uid };
  };
  // Short waits for the test; the real ones are core's workoutRetryWait.
  const retry = { retry: workoutWriteRetry.retry, retryDelay: 3 };
  client.setMutationDefaults(LIVE, { scope: SCOPE, mutationFn: forItsMember(who, (v: Vars) => srv.live(v.entry)), ...retry });
  client.setMutationDefaults(FINISH, {
    scope: SCOPE,
    mutationFn: forItsMember(who, confirmedFinish(outbox, (v: Vars) => srv.finish(v.entry), async (saved) => saved)),
    onError: onFinishFailed(outbox, (e) => refused.push(e)),
    ...retry,
  });
  const mutate = (key: string[], v: Vars) => client.getMutationCache().build(client, { mutationKey: key }).execute(v).catch(() => undefined);
  return {
    client,
    outbox,
    refused,
    live: (v: Vars) => mutate(LIVE, v),
    // As useTrainActions().saveLive: queued only once the launch resend has queued every held finish.
    saveLive: (v: Vars) => outbox.afterFirstResend(() => mutate(LIVE, v)),
    // As useTrainActions().finish: held first, then queued.
    finish: (v: Vars) => {
      void outbox.hold(v);
      return mutate(FINISH, v);
    },
    pending: () => client.getMutationCache().findAll({ status: "pending" }).length,
  };
}

const phones: Array<{ client: QueryClient }> = [];
const signed: Session = { uid: "casey" };
afterEach(() => {
  signed.uid = "casey";
  signed.unreadable = false;
  signed.throws = false;
  for (const p of phones.splice(0)) p.client.clear();
});
function open(srv: ReturnType<typeof server>, store: KeyValueStore, who = signed) {
  const p = phone(srv, store, who);
  phones.push(p);
  return p;
}

describe("a finish while the server cannot be reached", () => {
  test("is tried until the server answers, then has every set; the held copy goes only then", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    await p.live(vars("casey", entry("upper", 1)));
    srv.reachable = false;
    void p.finish(vars("casey", entry("upper", 3)));
    await new Promise((r) => setTimeout(r, 60));
    // Many tries later it is still on its way and still held: never given up.
    expect(p.pending()).toBe(1);
    expect(p.outbox.isHeld("upper")).toBe(true);
    expect(srv.rows.get("upper")).toEqual({ sets: 1, finished: false, auto: false });
    srv.reachable = true;
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(p.outbox.isHeld("upper")).toBe(false);
    expect(p.refused).toEqual([]);
  });

  test("a later workout's live save waits behind it, so it never closes the earlier one at its warm-up", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    await p.live(vars("casey", entry("upper", 1)));
    srv.reachable = false;
    void p.finish(vars("casey", entry("upper", 3)));
    void p.live(vars("casey", entry("lower", 0, "Lower A")));
    await new Promise((r) => setTimeout(r, 30));
    srv.reachable = true;
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(srv.rows.get("lower")).toEqual({ sets: 0, finished: false, auto: false });
  });

  test("on main the finish gave up after 3 retries and the next live save closed the workout at its warm-up", async () => {
    // The old wiring, kept here so the test shows what it fixes.
    const srv = server();
    const client = new QueryClient();
    phones.push({ client });
    client.setMutationDefaults(LIVE, { scope: SCOPE, mutationFn: (v: Vars) => srv.live(v.entry), retry: 3, retryDelay: 1 });
    client.setMutationDefaults(FINISH, { scope: SCOPE, mutationFn: (v: Vars) => srv.finish(v.entry), retry: 3, retryDelay: 1 });
    const run = (key: string[], v: Vars) => client.getMutationCache().build(client, { mutationKey: key }).execute(v).catch(() => undefined);
    await run(LIVE, vars("casey", entry("upper", 1)));
    srv.reachable = false;
    await run(FINISH, vars("casey", entry("upper", 3)));
    srv.reachable = true;
    await run(LIVE, vars("casey", entry("lower", 0)));
    expect(srv.rows.get("upper")).toEqual({ sets: 1, finished: true, auto: true });
  });
});

describe("a finish that has not reached the server survives a restart", () => {
  test("killed while the server was out of reach: sent on the next launch, once, with every set", async () => {
    const srv = server();
    const store = memoryStore();
    const before = { uid: "casey" as string | null };
    const first = open(srv, store, before);
    await first.live(vars("casey", entry("upper", 1)));
    srv.reachable = false;
    void first.finish(vars("casey", entry("upper", 3)));
    await until(() => store.data.has("fourcore-workout-outbox"));
    // The app is killed: this phone's writes stop for good.
    before.uid = "killed";
    await until(() => first.pending() === 0);
    first.client.clear();
    expect(srv.rows.get("upper")?.sets).toBe(1);

    // Launched again, the server still out of reach: sent, and on its way until it answers.
    const second = open(srv, store);
    expect(await second.outbox.resend(second.client, FINISH, as("casey"))).toBe(1);
    // Coming back to the app or reconnecting sends nothing twice while it is on its way.
    expect(await second.outbox.resend(second.client, FINISH, as("casey"))).toBe(0);
    srv.reachable = true;
    await until(() => second.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(srv.finishes).toBe(1);
    expect(JSON.parse(store.data.get("fourcore-workout-outbox") ?? "[]")).toEqual([]);
    // Nothing left to send.
    expect(await second.outbox.resend(second.client, FINISH, as("casey"))).toBe(0);
  });

  test("sent twice (a reply lost on its way back), the workout is the same", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    await p.finish(vars("casey", entry("upper", 3)));
    await p.client.getMutationCache().build(p.client, { mutationKey: FINISH }).execute(vars("casey", entry("upper", 3)));
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(srv.rows.size).toBe(1);
  });

  test("held finishes go out oldest first, behind each other in the one queue", async () => {
    const srv = server();
    const store = memoryStore();
    const outbox = workoutOutbox<Vars>(store);
    await outbox.hold(vars("casey", entry("monday", 2)), 1);
    await outbox.hold(vars("casey", entry("tuesday", 4)), 2);
    const p = open(srv, store);
    const order: string[] = [];
    const real = srv.finish;
    srv.finish = async (e) => {
      order.push(e.id);
      return real(e);
    };
    expect(await p.outbox.resend(p.client, FINISH, as("casey"))).toBe(2);
    await until(() => p.pending() === 0);
    expect(order).toEqual(["monday", "tuesday"]);
  });
});

describe("a finish that can never be saved, and one for another member", () => {
  test("refused by the database: tried 3 times, then let go and the member is told once", async () => {
    const srv = server();
    srv.refuse = true;
    const p = open(srv, memoryStore());
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(3);
    expect(p.refused.map((e) => e.id)).toEqual(["upper"]);
    expect(p.outbox.isHeld("upper")).toBe(false);
    expect(await p.outbox.resend(p.client, FINISH, as("casey"))).toBe(0);
  });

  test("another member signed in on the phone: never run as them, held for the member who logged it", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    signed.uid = "jake";
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(0);
    expect(p.refused).toEqual([]);
    expect(p.outbox.isHeld("upper")).toBe(true);
    await until(() => p.pending() === 0);
    // A resend while Jake is signed in (as the app sends it, reading the phone's session) leaves Casey's untouched: not
    // queued, so nothing is written into Casey's cache keys on Jake's phone.
    const built = p.client.getMutationCache().findAll({ mutationKey: FINISH }).length;
    expect(await p.outbox.resend(p.client, FINISH, who)).toBe(0);
    // No finish built at all, so its onMutate never runs for Casey.
    expect(p.client.getMutationCache().findAll({ mutationKey: FINISH }).length).toBe(built);
    expect(srv.finishes).toBe(0);
    expect(p.outbox.isHeld("upper")).toBe(true);
    expect(p.outbox.entries("casey").map((e) => e.id)).toEqual(["upper"]);
    signed.uid = "casey";
    expect(await p.outbox.resend(p.client, FINISH, as("casey"))).toBe(1);
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
  });
});

describe("a 42501 from a token that expired during the write", () => {
  test("with the session unreadable straight after, it waits and never counts as a refusal", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    const real = srv.finish;
    let calls = 0;
    srv.finish = async (e) => {
      calls += 1;
      // Sent with the token that just expired; its refresh fails, so row level security says no.
      if (calls <= 3) {
        signed.unreadable = true;
        throw new MemberError("That didn’t work. Try again in a moment.", "42501");
      }
      return real(e);
    };
    void p.finish(vars("casey", entry("upper", 3)));
    for (let n = 0; n < 3; n += 1) {
      await until(() => calls > n && signed.unreadable === true);
      await new Promise((r) => setTimeout(r, 10));
      signed.unreadable = false;
    }
    await until(() => p.pending() === 0);
    expect(p.refused).toEqual([]);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
  });

  test("with the session still the member's, it is a refusal as before", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    srv.finish = async () => {
      srv.finishes += 1;
      throw new MemberError("That didn’t work. Try again in a moment.", "42501");
    };
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(3);
    expect(p.refused.map((e) => e.id)).toEqual(["upper"]);
  });
});

describe("refusals are counted on their own", () => {
  test("a refusal after many waits is still tried 3 times before the member is told", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    srv.reachable = false;
    void p.finish(vars("casey", entry("upper", 3)));
    // Several waits first: React Query counts each as a failure.
    await new Promise((r) => setTimeout(r, 40));
    expect(p.pending()).toBe(1);
    srv.refuse = true;
    srv.reachable = true;
    await until(() => p.pending() === 0);
    expect(srv.finishes).toBe(3);
    expect(p.refused.map((e) => e.id)).toEqual(["upper"]);
  });

  test("a refusal from a sign-out during the write is held: no alert on a signed-out phone", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    srv.finish = async () => {
      srv.finishes += 1;
      // The member signs out while the write is on its way: it goes without their token.
      signed.uid = null;
      throw new MemberError("That didn’t work. Try again in a moment.", "42501");
    };
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(1);
    expect(p.refused).toEqual([]);
    expect(p.outbox.isHeld("upper")).toBe(true);
  });

  test("a sign-out during the third refused try still holds: the member is never told on a signed-out phone", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    srv.finish = async () => {
      srv.finishes += 1;
      // Two refusals with the member signed in, then a sign-out during the third.
      if (srv.finishes === 3) signed.uid = null;
      throw new MemberError("That didn’t work. Try again in a moment.", "23514");
    };
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(3);
    expect(p.refused).toEqual([]);
    expect(p.outbox.isHeld("upper")).toBe(true);
  });

  test("the count is per write and starts again after a success", async () => {
    let refuse = 2;
    const write = forItsMember(as("casey"), async () => {
      if (refuse > 0) {
        refuse -= 1;
        throw new MemberError("That didn’t work. Try again in a moment.", "23514");
      }
      return "ok";
    });
    const v = vars("casey", entry("upper", 3));
    const tries: number[] = [];
    for (let n = 0; n < 2; n += 1) await write(v).catch((e: RefusedTry) => tries.push(e.tries));
    expect(await write(v)).toBe("ok");
    refuse = 1;
    await write(v).catch((e: RefusedTry) => tries.push(e.tries));
    expect(tries).toEqual([1, 2, 1]);
    // Another write's count is its own.
    refuse = 1;
    await write(vars("casey", entry("lower", 1))).catch((e: RefusedTry) => tries.push(e.tries));
    expect(tries.at(-1)).toBe(1);
  });

  test("the same for another member signed in by then", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    srv.finish = async () => {
      srv.finishes += 1;
      signed.uid = "jake";
      throw new MemberError("That didn’t work. Try again in a moment.", "42501");
    };
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(1);
    expect(p.refused).toEqual([]);
  });
});

describe("who is signed in cannot be read right now (an expired token whose refresh failed)", () => {
  test("the finish keeps its place and keeps trying, then lands once the session can be read", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    await p.live(vars("casey", entry("upper", 1)));
    signed.unreadable = true;
    void p.finish(vars("casey", entry("upper", 3)));
    await new Promise((r) => setTimeout(r, 60));
    // Not held for another member, not given up: still on its way.
    expect(p.pending()).toBe(1);
    expect(srv.finishes).toBe(0);
    expect(p.outbox.isHeld("upper")).toBe(true);
    signed.unreadable = false;
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(p.outbox.isHeld("upper")).toBe(false);
    expect(p.refused).toEqual([]);
  });

  test("a session read that throws is treated the same: wait, never hold", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    signed.throws = true;
    void p.finish(vars("casey", entry("upper", 3)));
    await new Promise((r) => setTimeout(r, 30));
    expect(p.pending()).toBe(1);
    signed.throws = false;
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
  });

  test("a new workout started meanwhile waits behind it, so it never closes the held one early", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    await p.live(vars("casey", entry("upper", 1)));
    // A long outage: the server is out of reach and the token expires with it.
    srv.reachable = false;
    signed.unreadable = true;
    void p.finish(vars("casey", entry("upper", 3)));
    void p.live(vars("casey", entry("lower", 2, "Lower A")));
    await new Promise((r) => setTimeout(r, 40));
    // The server comes back first, the phone never counting as offline: the session is still unreadable.
    srv.reachable = true;
    await new Promise((r) => setTimeout(r, 40));
    expect(srv.lives).toBe(1);
    expect(srv.rows.get("upper")).toEqual({ sets: 1, finished: false, auto: false });
    signed.unreadable = false;
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(srv.rows.get("lower")).toEqual({ sets: 2, finished: false, auto: false });
  });
});

describe("relaunch order", () => {
  test("a live save for a workout restored on the phone queues only after the held finish", async () => {
    const srv = server();
    const store = memoryStore();
    srv.rows.set("upper", { sets: 1, finished: false, auto: false });
    await workoutOutbox<Vars>(store).hold(vars("casey", entry("upper", 3)), 1);
    const p = open(srv, store);
    const order: string[] = [];
    const [live, finish] = [srv.live, srv.finish];
    srv.live = async (e) => (order.push(`live ${e.id}`), live(e));
    srv.finish = async (e) => (order.push(`finish ${e.id}`), finish(e));
    // The restored workout saves live before the launch resend has run.
    const saving = p.saveLive(vars("casey", entry("lower", 1)));
    await new Promise((r) => setTimeout(r, 20));
    expect(order).toEqual([]);
    expect(await p.outbox.resend(p.client, FINISH, who)).toBe(1);
    await saving;
    await until(() => p.pending() === 0);
    expect(order).toEqual(["finish upper", "live lower"]);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
  });

  test("launched while who is signed in cannot be read: nothing is queued and the gate stays shut until it can", async () => {
    const srv = server();
    const store = memoryStore();
    srv.rows.set("upper", { sets: 1, finished: false, auto: false });
    await workoutOutbox<Vars>(store).hold(vars("casey", entry("upper", 3)), 1);
    const p = open(srv, store);
    const order: string[] = [];
    const [live, finish] = [srv.live, srv.finish];
    srv.live = async (e) => (order.push(`live ${e.id}`), live(e));
    srv.finish = async (e) => (order.push(`finish ${e.id}`), finish(e));
    signed.unreadable = true;
    const sleeps: number[] = [];
    const resending = p.outbox.resend(p.client, FINISH, who, async (ms) => {
      sleeps.push(ms);
      await new Promise((r) => setTimeout(r, 2));
    });
    const saving = p.saveLive(vars("casey", entry("lower", 1)));
    await until(() => sleeps.length >= 3);
    // Still reading again on the growing wait: nothing queued, the live save held back.
    expect(sleeps.slice(0, 3)).toEqual([1000, 2000, 4000]);
    expect(p.client.getMutationCache().getAll()).toEqual([]);
    signed.unreadable = false;
    expect(await resending).toBe(1);
    await saving;
    await until(() => p.pending() === 0);
    expect(order).toEqual(["finish upper", "live lower"]);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
  });

  test("launched with nobody signed in: nothing is queued, the held list is untouched, and the way opens", async () => {
    const srv = server();
    const store = memoryStore();
    await workoutOutbox<Vars>(store).hold(vars("casey", entry("upper", 3)), 1);
    const p = open(srv, store);
    signed.uid = null;
    expect(await p.outbox.resend(p.client, FINISH, who)).toBe(0);
    expect(p.client.getMutationCache().getAll()).toEqual([]);
    expect(p.outbox.entries("casey").map((e) => e.id)).toEqual(["upper"]);
    await p.outbox.afterFirstResend(() => undefined);
  });

  test("the launch resend opens the way even when nothing is held, or the list cannot be read", async () => {
    const srv = server();
    const store = memoryStore();
    store.getItem = async () => {
      throw new Error("storage busy");
    };
    const p = open(srv, store);
    const saving = p.saveLive(vars("casey", entry("lower", 1)));
    expect(await p.outbox.resend(p.client, FINISH, who)).toBe(0);
    await saving;
    await until(() => srv.lives === 1);
  });
});

describe("a held list that cannot be read", () => {
  const saved = (id: string) => ({ uid: "casey", id, heldAt: 1, vars: vars("casey", entry(id, 2)) });

  test("a failed read is tried again, and nothing is written over the saved list until it has been read", async () => {
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", JSON.stringify([saved("monday")]));
    const real = store.getItem;
    let fail = true;
    store.getItem = async (k) => {
      if (fail) throw new Error("storage busy");
      return real(k);
    };
    const outbox = workoutOutbox<Vars>(store);
    await outbox.load();
    // Held while the saved list could not be read: kept in memory, not written over Monday.
    await outbox.hold(vars("casey", entry("tuesday", 3)), 2);
    expect(JSON.parse(store.data.get("fourcore-workout-outbox") ?? "[]").map((h: { id: string }) => h.id)).toEqual(["monday"]);
    fail = false;
    await outbox.release("nothing");
    expect(JSON.parse(store.data.get("fourcore-workout-outbox") ?? "[]").map((h: { id: string }) => h.id).sort()).toEqual(["monday", "tuesday"]);
    expect(outbox.entries("casey").map((e) => e.id).sort()).toEqual(["monday", "tuesday"]);
  });

  test("a workout released before the saved list was read does not come back from it", async () => {
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", JSON.stringify([saved("monday")]));
    const outbox = workoutOutbox<Vars>(store);
    await outbox.release("monday");
    await outbox.load();
    expect(outbox.isHeld("monday")).toBe(false);
    expect(store.data.get("fourcore-workout-outbox")).toBe("[]");
  });

  test("text that is not a list is kept under its own key, never lost by the next write", async () => {
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", "{not json");
    const outbox = workoutOutbox<Vars>(store);
    await outbox.hold(vars("casey", entry("tuesday", 3)), 2);
    expect(store.data.get("fourcore-workout-outbox:unreadable")).toBe("{not json");
    expect(JSON.parse(store.data.get("fourcore-workout-outbox") ?? "[]").map((h: { id: string }) => h.id)).toEqual(["tuesday"]);
  });

  test("sign-out removes the copy kept aside too, so no earlier member's workout text stays on the phone", async () => {
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", "{not json");
    const outbox = workoutOutbox<Vars>(store);
    await outbox.load();
    expect(store.data.has("fourcore-workout-outbox:unreadable")).toBe(true);
    await outbox.clear();
    expect(store.data.has("fourcore-workout-outbox:unreadable")).toBe(false);
    expect(store.data.get("fourcore-workout-outbox")).toBe("[]");
  });
});

describe("sign-out, as for every other write waiting on the phone", () => {
  test("a waiting finish is cleared with the cache: never sent, never shown, not even for the same member signing back in", async () => {
    const srv = server();
    const store = memoryStore();
    const p = open(srv, store);
    await p.live(vars("casey", entry("upper", 1)));
    srv.reachable = false;
    void p.finish(vars("casey", entry("upper", 3)));
    await until(() => (store.data.get("fourcore-workout-outbox") ?? "").includes("upper"));
    // Sign-out, as lib/auth.tsx and clearQueryCache do it.
    signed.uid = null;
    p.client.clear();
    await p.outbox.clear();
    await until(() => p.pending() === 0);
    expect(p.outbox.isHeld("upper")).toBe(false);
    expect(p.outbox.entries("casey")).toEqual([]);
    expect(store.data.get("fourcore-workout-outbox")).toBe("[]");
    srv.reachable = true;
    // The running finish stops at its next try: nobody is signed in.
    await new Promise((r) => setTimeout(r, 30));
    expect(srv.finishes).toBe(0);
    // Signing back in, on this phone or a fresh launch of it, sends nothing.
    signed.uid = "casey";
    expect(await p.outbox.resend(p.client, FINISH, as("casey"))).toBe(0);
    const next = open(srv, store);
    expect(await next.outbox.resend(next.client, FINISH, as("casey"))).toBe(0);
    expect(srv.rows.get("upper")).toEqual({ sets: 1, finished: false, auto: false });
    expect(p.refused).toEqual([]);
  });

  test("a clear while the saved list is still being read leaves nothing behind", async () => {
    const store = memoryStore();
    store.data.set("fourcore-workout-outbox", JSON.stringify([{ uid: "casey", id: "old", heldAt: 1, vars: vars("casey", entry("old", 2)) }]));
    const outbox = workoutOutbox<Vars>(store);
    const reading = outbox.load();
    await outbox.clear();
    await reading;
    expect(outbox.isHeld("old")).toBe(false);
    expect(store.data.get("fourcore-workout-outbox")).toBe("[]");
  });

  test("sign-out clears held workouts in the same place as the saved cache", () => {
    const client = read("src/lib/query-client.ts");
    expect(client).toContain("await Promise.all([persister.removeClient(), heldWorkouts.clear()]);");
    expect(read("src/lib/auth.tsx")).toContain("if (event === \"SIGNED_OUT\") void clearQueryCache();");
  });
});

describe("Today and History while a finish waits", () => {
  test("a read of the week shows the phone's copy, not the server's workout closed at its warm-up", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    srv.rows.set("upper", { sets: 1, finished: true, auto: true });
    await p.outbox.hold(vars("casey", entry("upper", 3)));
    const fromServer = [entry("upper", 1)];
    const week = await p.client.fetchQuery({ queryKey: ["casey", "workouts", "2026-12-21", "2026-12-27"], queryFn: async () => withHeld(fromServer, p.outbox.entries("casey"), { from: "2026-12-21", to: "2026-12-27" }) });
    expect(week.map(setsOf)).toEqual([3]);
    expect(p.outbox.entries("jake")).toEqual([]);
  });
});

describe("wiring", () => {
  const train = read("src/data/train.ts");
  test("every workout write waits for the server; the finish is held, confirmed, and reported when refused", () => {
    expect(train.match(/\.\.\.workoutWriteRetry,/g)?.length).toBe(4);
    expect(train).not.toContain("retry: 3");
    expect(train).toContain("confirmedFinish(\n        heldWorkouts,");
    expect(train).toContain("onError: onFinishFailed(heldWorkouts, (entry) => onNotSaved?.(entry)),");
    // Held, then queued, in that order and next to each other: fails if either line goes.
    expect(train).toContain("void heldWorkouts.hold(vars);\n      finish(vars);");
    expect(train.match(/forItsMember\(signedIn,/g)?.length).toBe(3);
    // An error reading the session is "unreadable" (wait), never nobody (hold).
    expect(train).toContain("return error ? \"unreadable\" : { uid: data.session?.user.id ?? null };");
    // Live saves queue only once the launch resend has queued the held finishes.
    expect(train).toContain("void heldWorkouts.afterFirstResend(() => live(vars));");
    expect(train).toContain("mutationFn: forItsMember(\n      signedIn,\n      confirmedFinish(");
    expect(train).toContain("readPage, notOnServerYet(client), heldFor(uid)), select: selectRecent });");
    expect(train).toContain("return (id: string) => onItsWay(id) || heldWorkouts.isHeld(id);");
  });
  test("held finishes are sent on launch, on coming back to the app and on reconnect; Today counts them", () => {
    const query = read("src/lib/query.tsx");
    expect(query.match(/resendHeldWorkouts/g)?.length).toBe(5);
    // At launch, at the top level: before any screen can queue a live save.
    expect(query).toMatch(/^void resendHeldWorkouts\(\);$/m);
    expect(query).toContain("await heldWorkouts.resend(queryClient, FINISH_KEY, signedIn);");
    expect(query).toContain("if (online) void resendHeldWorkouts();");
    expect(query).toContain("if (s === \"active\") void queryClient.resumePausedMutations().then(resendHeldWorkouts);");
    expect(query).toContain("onSuccess={() => void afterRestore()}");
    // After the restore: paused writes, then the resend (not waited for) and the held workouts laid into the restored
    // reads, then everything read again.
    expect(query).toContain(".resumePausedMutations()\n    .then(() => {\n      void resendHeldWorkouts();\n      return showHeldWorkouts();\n    })\n    .then(() => queryClient.invalidateQueries());");
    expect(query).toContain("await heldWorkouts.showHeld(queryClient, signedIn);");
    expect(read("src/data/queries.ts")).toContain("withHeld(await listWorkouts(db, from, to), heldWorkouts.entries(uid), { from, to })");
  });
  test("the summaries say Not saved when the database refused the workout", () => {
    for (const [file, ns] of [["src/app/logger/index.tsx", "logger"], ["src/app/run/index.tsx", "run"]]) {
      const screen = read(file);
      // Every tile's value on one line that shrinks to fit: no tile changes height between “Saving…” and “+60 XP”.
      expect(screen).toContain('<Text variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: accent ? DARK.accent : DARK.text }}>{value}</Text>');
      expect(screen).not.toContain('<Text variant="title" style={{ color: accent ? DARK.accent : DARK.text }}>{value}</Text>');
      expect(screen).toContain("const saveState = finishSaveState(f);");
      expect(screen).toContain("const line = performanceLine(credit, saveState);");
      expect(screen).toContain(`saveState === "notSaved" ? tx("screens:${ns}.index.notSaved") : saveState === "saving" ? tx("screens:${ns}.index.saving") : xp === null ? tx("screens:${ns}.index.syncing")`);
    }
    // The summary learns it is saved when the finish lands, with or without XP.
    // On a line of its own, with no condition: a finish that landed without XP yet is still saved.
    const train = read("src/data/train.ts");
    expect(train).toMatch(/\n {6}onFinished\?\.\(entry\.id, result\.xp\);\n/);
    expect(train).not.toMatch(/if \([^)]*\)\s*onFinished/);
    expect(train).not.toContain("result.xp !== null");
    expect(read("src/lib/query.tsx")).toContain("updateFinished((f) => ({ ...f, saved: true, xpEarned: xp ?? f.xpEarned }));");
    expect(read("src/lib/query.tsx")).toContain("updateRunFinished((f) => ({ ...f, saved: true, xpEarned: xp ?? f.xpEarned }));");
  });
  test("the words while a workout waits, and after a refusal", async () => {
    const screens = JSON.parse(read("../../packages/core/languages/en-GB/screens.json"));
    const errors = JSON.parse(read("../../packages/core/languages/en-GB/errors.json"));
    for (const ns of ["logger", "run"]) {
      expect(screens[ns].index.saving).toBe("Saving…");
      // Kept for a workout already saved whose XP game-sync has not given yet.
      expect(screens[ns].index.syncing).toBe("Syncing");
    }
    expect(errors.member.workoutNotSaved).toBe("“{{title}}” couldn’t be saved, so it isn’t in your history. Everything else you logged is safe. To add it, log it again.");
  });
});
