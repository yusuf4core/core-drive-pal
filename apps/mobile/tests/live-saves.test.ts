// A finish must reach the server within a few seconds, even after a long run of live saves. Live saves and the finish
// share one ordered queue, so these tests drive TanStack's real mutation queue with a slow network and check that a
// finish never waits behind saves that a newer write already replaced.
import { describe, expect, test } from "bun:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { liveSaveQueue } from "../src/lib/live-saves";

const NETWORK_MS = 40;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function setup() {
  const saves = liveSaveQueue();
  const calls: string[] = [];
  const client = new QueryClient();
  const scope = { id: "workout" };
  const request = async (what: string) => {
    calls.push(what);
    await wait(NETWORK_MS);
  };
  type Vars = { entry: { id: string; sets: number }; seq?: number };
  client.setMutationDefaults(["live"], {
    scope,
    mutationFn: saves.coalesce(
      (v: Vars) => request(`live ${v.entry.sets}`).then(() => v.entry),
      (v) => v.entry,
    ),
  });
  client.setMutationDefaults(["finish"], { scope, mutationFn: (v: Vars) => request(`finish ${v.entry.sets}`) });
  const live = (sets: number) => new MutationObserver(client, { mutationKey: ["live"] }).mutate({ entry: { id: "w1", sets }, seq: saves.stamp("w1") });
  const finish = (sets: number) => {
    saves.stamp("w1");
    return new MutationObserver(client, { mutationKey: ["finish"] }).mutate({ entry: { id: "w1", sets } });
  };
  return { saves, calls, live, finish };
}

describe("live saves before a finish", () => {
  test("a finish waits for at most the save already in flight, not a backlog", async () => {
    const { calls, live, finish } = setup();
    const queued = Array.from({ length: 20 }, (_, i) => live(i + 1));
    const started = Date.now();
    await finish(20);
    await Promise.all(queued);
    // Every queued save was replaced by the finish, which writes the whole workout. At most one save can be on its
    // way already, so the finish is the first or second request.
    expect(calls.at(-1)).toBe("finish 20");
    expect(calls.filter((c) => c.startsWith("live")).length).toBeLessThanOrEqual(1);
    expect(Date.now() - started).toBeLessThan(NETWORK_MS * 4);
  });

  test("only the newest of several queued saves is sent", async () => {
    const { calls, live } = setup();
    await Promise.all([live(1), live(2), live(3), live(4)]);
    expect(calls).toEqual(["live 4"]);
  });

  test("a save with no stamp, queued before an update, still runs", () => {
    const saves = liveSaveQueue();
    expect(saves.isStale("w1", undefined)).toBe(false);
    const first = saves.stamp("w1");
    expect(saves.isStale("w1", first)).toBe(false);
    saves.stamp("w1");
    expect(saves.isStale("w1", first)).toBe(true);
    expect(saves.isStale("other", first)).toBe(false);
  });
});

describe("the live-save effect", () => {
  const src = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

  test("saves only when the sets change, never because a save changed state", () => {
    // The effect used to depend on saveLive, which changed with every mutation state, so each save queued the next.
    const sync = src("components/LiveWorkoutSync.tsx");
    expect(sync).toContain("}, [exercises]);");
    const train = src("data/train.ts");
    expect(train).toContain("const { mutate: live } = useMutation");
    expect(train).not.toContain("live.mutate(");
  });
});
