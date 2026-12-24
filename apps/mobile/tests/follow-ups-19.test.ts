// Follow-ups 19 wiring: one pull to refresh for all five screens, its time limit, and Train’s Plan ask cleared after
// use. The rules are in packages/core/tests/follow-ups-19.test.mjs; restarts with stamped writes in fuel-take-back.test.ts.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runPullRefresh } from "../src/lib/pull-refresh-run";
import { takePlanAsk } from "../src/lib/train-ask";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs one refresh with a short limit and records the spinner and the messages, in order. */
async function play(reads: () => Promise<unknown>[], retrying = false, limitMs = 30) {
  const log: string[] = [];
  const done = runPullRefresh({ reads, retrying: () => retrying, paused: () => false, spinner: (on) => log.push(on ? "spin" : "stop"), tell: () => log.push("say"), limitMs });
  return { log, done };
}

describe("one pull to refresh, on every screen", () => {
  test("Today, Fuel, Train, Squad and Profile all use usePullRefresh, with their own message", () => {
    for (const [f, key] of [
      ["app/(tabs)/(today)/index.tsx", "tabs.today"],
      ["app/(tabs)/fuel/index.tsx", "tabs.fuel"],
      ["app/(tabs)/train/index.tsx", "tabs.train"],
      ["app/(tabs)/squad/index.tsx", "tabs.squad"],
      ["app/profile.tsx", "app.profile"],
    ] as const) {
      const src = read(f);
      expect(src).toContain(`() => t("errors:${key}.couldNotRefreshCheckYour"))`);
      expect(src).toContain("usePullRefresh(");
      // No screen judges failure on its own any more.
      expect(src).not.toMatch(/r\.status === "rejected"|r\.isError|"isError" in/);
    }
  });

  test("a fast failure: the spinner stops and the message shows once", async () => {
    const { log, done } = await play(() => [Promise.resolve({ isError: false }), Promise.resolve({ isError: true })]);
    await done;
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("Fuel’s shape, a list of settled reads with one failed: the message shows (the fault on main)", async () => {
    const { log, done } = await play(() => [Promise.allSettled([Promise.resolve({ isError: false }), Promise.resolve({ isError: true })])]);
    await done;
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("a fast success: the spinner stops, no message", async () => {
    const { log, done } = await play(() => [Promise.resolve({ isError: false })]);
    await done;
    expect(log).toEqual(["spin", "stop"]);
  });

  test("slow, with a read already failing and trying again: the spinner stops at the limit with the message, and no second one", async () => {
    const { log, done } = await play(() => [wait(80).then(() => ({ isError: true }))], true);
    await wait(50);
    expect(log).toEqual(["spin", "stop", "say"]);
    await done;
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("slow with no failure yet: the spinner stops at the limit with no message; a late failure is said once", async () => {
    const { log, done } = await play(() => [wait(80).then(() => ({ isError: true }))], false);
    await wait(50);
    expect(log).toEqual(["spin", "stop"]);
    await done;
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("slow, then a late success: no message at all", async () => {
    const { log, done } = await play(() => [wait(80).then(() => ({ isError: false }))], false);
    await done;
    expect(log).toEqual(["spin", "stop"]);
  });
});

describe("Train’s Plan ask", () => {
  test("shows the Plan side and is cleared after use", () => {
    const did: string[] = [];
    const act = { showPlan: () => did.push("plan"), clear: () => did.push("clear") };
    expect(takePlanAsk("plan", act)).toBe(true);
    expect(did).toEqual(["plan", "clear"]);
  });

  test("anything else is left alone: no side change, nothing cleared", () => {
    const did: string[] = [];
    const act = { showPlan: () => did.push("plan"), clear: () => did.push("clear") };
    for (const show of [undefined, "", "history", "Plan"]) expect(takePlanAsk(show, act)).toBe(false);
    expect(did).toEqual([]);
  });

  test("Train’s effect hands it both, the clear being the route’s own", () => {
    expect(read("app/(tabs)/train/index.tsx")).toContain('takePlanAsk(show, { showPlan: () => setSegment("plan"), clear: () => router.setParams({ show: undefined }) });');
  });
});
