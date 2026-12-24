// A workout's saves and its finish are never dropped (lib/workout-outbox.ts, rules in core workout-outbox.ts), driven
// with a real QueryClient against a simulated server that, like the real one, keeps one open workout per member and
// closes any other at its last saved set when a new one is saved live.
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { MemberError } from "@4core/core/member-error";
import type { WorkoutEntry } from "@4core/core/programmes";
import { withHeld } from "@4core/core/workout-outbox";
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
  return { data, getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v) };
}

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
function phone(srv: ReturnType<typeof server>, store: KeyValueStore, signedIn: { uid: string | null }) {
  const client = new QueryClient();
  const outbox = workoutOutbox<Vars>(store);
  const refused: WorkoutEntry[] = [];
  const who = async () => signedIn.uid;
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
    // As useTrainActions().finish: held first, then queued.
    finish: (v: Vars) => {
      void outbox.hold(v);
      return mutate(FINISH, v);
    },
    pending: () => client.getMutationCache().findAll({ status: "pending" }).length,
  };
}

const phones: Array<{ client: QueryClient }> = [];
const signed = { uid: "casey" as string | null };
afterEach(() => {
  signed.uid = "casey";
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
    expect(await second.outbox.resend(second.client, FINISH, "casey")).toBe(1);
    // Coming back to the app or reconnecting sends nothing twice while it is on its way.
    expect(await second.outbox.resend(second.client, FINISH, "casey")).toBe(0);
    srv.reachable = true;
    await until(() => second.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
    expect(srv.finishes).toBe(1);
    expect(JSON.parse(store.data.get("fourcore-workout-outbox") ?? "[]")).toEqual([]);
    // Nothing left to send.
    expect(await second.outbox.resend(second.client, FINISH, "casey")).toBe(0);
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
    expect(await p.outbox.resend(p.client, FINISH, "casey")).toBe(2);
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
    expect(await p.outbox.resend(p.client, FINISH, "casey")).toBe(0);
  });

  test("another member signed in on the phone: never run as them, held for the member who logged it", async () => {
    const srv = server();
    const p = open(srv, memoryStore());
    signed.uid = "jake";
    await p.finish(vars("casey", entry("upper", 3)));
    expect(srv.finishes).toBe(0);
    expect(p.refused).toEqual([]);
    expect(p.outbox.isHeld("upper")).toBe(true);
    expect(await p.outbox.resend(p.client, FINISH, "jake")).toBe(0);
    signed.uid = "casey";
    expect(await p.outbox.resend(p.client, FINISH, "casey")).toBe(1);
    await until(() => p.pending() === 0);
    expect(srv.rows.get("upper")).toEqual({ sets: 3, finished: true, auto: false });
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
    expect(await p.outbox.resend(p.client, FINISH, "casey")).toBe(0);
    const next = open(srv, store);
    expect(await next.outbox.resend(next.client, FINISH, "casey")).toBe(0);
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
    expect(train.indexOf("void heldWorkouts.hold(vars);")).toBeLessThan(train.indexOf("finish(vars);"));
    expect(train.match(/forItsMember\(signedIn,/g)?.length).toBe(3);
    expect(train).toContain("mutationFn: forItsMember(\n      signedIn,\n      confirmedFinish(");
    expect(train).toContain("readPage, notOnServerYet(client)), select: selectRecent });");
    expect(train).toContain("return (id: string) => onItsWay(id) || heldWorkouts.isHeld(id);");
  });
  test("held finishes are sent on launch, on coming back to the app and on reconnect; Today counts them", () => {
    const query = read("src/lib/query.tsx");
    expect(query.match(/resendHeldWorkouts/g)?.length).toBe(4);
    expect(query).toContain("if (online) void resendHeldWorkouts();");
    expect(query).toContain("if (s === \"active\") void queryClient.resumePausedMutations().then(resendHeldWorkouts);");
    expect(query).toContain("onSuccess={() => void queryClient.resumePausedMutations().then(resendHeldWorkouts).then(() => queryClient.invalidateQueries())}");
    expect(read("src/data/queries.ts")).toContain("withHeld(await listWorkouts(db, from, to), heldWorkouts.entries(uid), { from, to })");
  });
  test("the summaries say Not saved when the database refused the workout", () => {
    expect(read("src/app/logger/index.tsx")).toContain("f.notSaved ? tx(\"screens:logger.index.notSaved\")");
    expect(read("src/app/run/index.tsx")).toContain("f.notSaved ? tx(\"screens:run.index.notSaved\")");
  });
});
