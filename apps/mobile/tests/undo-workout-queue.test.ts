// Undo for a workout logged from + Log, with the workout queue from main (lib/workout-outbox.ts): the finish is held
// on the phone and tried until the server answers, and the Undo's delete waits behind it in the same queue. Driven
// with a real QueryClient against a simulated server, as tests/workout-outbox.test.ts does. The writes are registered
// as data/train.ts (finish) and data/undo-workout.ts (remove) register them; tests/undo-workout.test.ts pins that wiring.
import { afterEach, describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import type { WorkoutEntry } from "@4core/core/programmes";
import type { SignedInNow } from "@4core/core/workout-outbox";
import { confirmedFinish, forItsMember, onFinishFailed, workoutOutbox, workoutWriteRetry, type KeyValueStore } from "../src/lib/workout-outbox";

const FINISH = ["train", "finish"];
const REMOVE = ["train", "remove-logged"];
const SCOPE = { id: "workout" };

type Vars = { uid: string; entry: WorkoutEntry; planId: null; planSessionId: null };
type RemoveVars = { uid: string; id: string; failed?: string };
const entry = (id: string) => ({ id, date: "2026-12-24", title: "Run", exercises: [] }) as unknown as WorkoutEntry;

async function until(ok: () => boolean, ms = 2000) {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error("timed out waiting");
    await new Promise((r) => setTimeout(r, 2));
  }
}

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

/** The server: finished workouts by id, and the order the writes reached it. */
function server() {
  const s = { reachable: true, rows: new Set<string>(), calls: [] as string[] };
  const net = () => {
    if (!s.reachable) throw new TypeError("Network request failed");
  };
  return Object.assign(s, {
    async finish(e: WorkoutEntry) {
      net();
      s.calls.push(`finish ${e.id}`);
      s.rows.add(e.id);
      return e;
    },
    // As deleteWorkout: a delete of a row that is not there is no error.
    async remove(id: string) {
      net();
      s.calls.push(`delete ${id}`);
      s.rows.delete(id);
    },
  });
}

const clients: QueryClient[] = [];
afterEach(() => {
  for (const c of clients.splice(0)) c.clear();
});

function phone(srv: ReturnType<typeof server>) {
  const client = new QueryClient();
  clients.push(client);
  const outbox = workoutOutbox<Vars>(memoryStore());
  const failed: string[] = [];
  const who = async (): Promise<SignedInNow> => ({ uid: "casey" });
  client.setMutationDefaults(FINISH, {
    scope: SCOPE,
    mutationFn: forItsMember(who, confirmedFinish(outbox, (v: Vars) => srv.finish(v.entry), async (saved) => saved)),
    onError: onFinishFailed(outbox, () => undefined),
    retry: workoutWriteRetry.retry,
    retryDelay: 3,
  });
  // As registerUndoWorkoutMutations: the same queue, 3 retries, the failure words carried with the write.
  client.setMutationDefaults(REMOVE, {
    scope: SCOPE,
    mutationFn: ({ id }: RemoveVars) => srv.remove(id),
    onError: (_e, { failed: words }: RemoveVars) => {
      if (words) failed.push(words);
    },
    retry: 3,
    retryDelay: 1,
  });
  const run = (key: string[], v: unknown) => client.getMutationCache().build(client, { mutationKey: key }).execute(v).catch(() => undefined);
  return {
    outbox,
    failed,
    // As useTrainActions().finish: held first, then queued.
    finish: (v: Vars) => {
      void outbox.hold(v);
      return run(FINISH, v);
    },
    undo: (id: string) => run(REMOVE, { uid: "casey", id, failed: "not removed" }),
    pending: () => client.getMutationCache().findAll({ status: "pending" }).length,
  };
}

const logged = (id: string): Vars => ({ uid: "casey", entry: entry(id), planId: null, planSessionId: null });

describe("Undo for a workout logged from + Log, with the workout queue", () => {
  test("tapped at once: the finish reaches the server first, then the delete, and nothing is left held", async () => {
    const srv = server();
    const p = phone(srv);
    void p.finish(logged("run"));
    void p.undo("run");
    await until(() => p.pending() === 0);
    expect(srv.calls).toEqual(["finish run", "delete run"]);
    expect(srv.rows.has("run")).toBe(false);
    expect(p.outbox.isHeld("run")).toBe(false);
    expect(p.failed).toEqual([]);
  });

  test("while the finish waits for a server out of reach, the delete waits behind it and never uses up its retries", async () => {
    const srv = server();
    srv.reachable = false;
    const p = phone(srv);
    void p.finish(logged("run"));
    void p.undo("run");
    // Far longer than the delete's 3 retries would take: the finish is still trying, the delete has not started.
    await new Promise((r) => setTimeout(r, 60));
    expect(p.pending()).toBe(2);
    expect(p.outbox.isHeld("run")).toBe(true);
    expect(srv.calls).toEqual([]);
    srv.reachable = true;
    await until(() => p.pending() === 0);
    expect(srv.calls).toEqual(["finish run", "delete run"]);
    expect(srv.rows.has("run")).toBe(false);
    expect(p.outbox.isHeld("run")).toBe(false);
    expect(p.failed).toEqual([]);
  });

  test("a server still out of reach once the delete runs: tried 3 more times, then the member is told and the workout stays", async () => {
    const srv = server();
    const p = phone(srv);
    await p.finish(logged("run"));
    srv.reachable = false;
    await p.undo("run");
    expect(p.failed).toEqual(["not removed"]);
    expect(srv.rows.has("run")).toBe(true);
  });
});
