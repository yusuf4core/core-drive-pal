// Follow-ups 20: pull to refresh when the phone knows it is offline, the timeline's facts read from a real query client,
// the timer cleared once the reads end, and each screen's list of reads. The rule itself is refreshStep, tested in
// packages/core/tests/follow-ups-20.test.mjs.
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, onlineManager } from "@tanstack/react-query";
import { REFRESH_WAIT_MS } from "@4core/core/pull-refresh";
import { readsPaused, readsRetrying, runPullRefresh, type Schedule } from "../src/lib/pull-refresh-run";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(() => onlineManager.setOnline(true));

function play(reads: () => Promise<unknown>[], o: { retrying?: () => boolean; paused?: () => boolean; limitMs?: number; schedule?: Schedule } = {}) {
  const log: string[] = [];
  const done = runPullRefresh({ reads, retrying: o.retrying ?? (() => false), paused: o.paused ?? (() => false), spinner: (on) => log.push(on ? "spin" : "stop"), tell: () => log.push("say"), limitMs: o.limitMs ?? 30, schedule: o.schedule });
  return { log, done };
}

describe("the phone knows it is offline", () => {
  test("the reads wait: the spinner stops and the message shows at once, not after the limit", async () => {
    let land: (v: unknown) => void = () => undefined;
    const { log, done } = play(() => [new Promise((r) => (land = r))], { paused: () => true, limitMs: 10_000 });
    expect(log).toEqual(["spin", "stop", "say"]);
    // Back online later, the reads land fine: nothing more for this pull.
    land({ isError: false });
    await done;
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("offline while waiting: the message shows at the limit, once, even when the reads later fail", async () => {
    let offline = false;
    const { log, done } = play(() => [wait(80).then(() => ({ isError: true }))], { paused: () => offline });
    offline = true;
    await wait(50);
    expect(log).toEqual(["spin", "stop", "say"]);
    await done;
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("the app tells the query client from NetInfo, so readsPaused sees the phone’s own offline", () => {
    expect(read("lib/query.tsx")).toContain("onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)));");
    expect(read("lib/pull-refresh.ts")).toContain("paused: () => readsPaused(client),");
  });
});

describe("the timer", () => {
  test("is cleared once the reads end: a fast success says nothing later, even with another read trying again", async () => {
    const { log, done } = play(() => [Promise.resolve({ isError: false })], { retrying: () => true });
    await done;
    await wait(60);
    expect(log).toEqual(["spin", "stop"]);
  });

  test("a fast failure is said once, and the limit passing later adds nothing", async () => {
    const { log, done } = play(() => [Promise.resolve({ isError: true })], { retrying: () => true });
    await done;
    await wait(60);
    expect(log).toEqual(["spin", "stop", "say"]);
  });

  test("runs for REFRESH_WAIT_MS unless told otherwise, and is cleared when the reads end", async () => {
    const asked: number[] = [];
    let cleared = 0;
    const schedule: Schedule = (_run, ms) => {
      asked.push(ms);
      return () => void cleared++;
    };
    await runPullRefresh({ reads: () => [Promise.resolve({ isError: false })], retrying: () => false, paused: () => false, spinner: () => undefined, tell: () => undefined, schedule });
    expect(asked).toEqual([REFRESH_WAIT_MS]);
    expect(cleared).toBe(1);
    // The hook never passes a limit of its own.
    expect(read("lib/pull-refresh.ts")).not.toContain("limitMs");
  });

  test("a first pull that ends late never stops a second pull’s spinner", async () => {
    const shown: boolean[] = [];
    const first = runPullRefresh({ reads: () => [wait(80).then(() => ({ isError: false }))], retrying: () => false, paused: () => false, spinner: (on) => shown.push(on), tell: () => undefined, limitMs: 20 });
    await wait(40);
    // The spinner is the screen's one state: the second pull turns it on again.
    const second = runPullRefresh({ reads: () => [wait(200).then(() => ({ isError: false }))], retrying: () => false, paused: () => false, spinner: (on) => shown.push(on), tell: () => undefined, limitMs: 1000 });
    await first;
    expect(shown).toEqual([true, false, true]);
    await second;
    expect(shown).toEqual([true, false, true, false]);
  });
});

describe("the facts, from a real query client", () => {
  test("trying again is a read fetching after a failure; a first try in flight is not", async () => {
    const client = new QueryClient();
    let fail = true;
    const slow = client.fetchQuery({ queryKey: ["slow"], queryFn: () => wait(60).then(() => 1), retry: false });
    expect(readsRetrying(client)).toBe(false);
    const flaky = client.fetchQuery({
      queryKey: ["flaky"],
      queryFn: async () => {
        if (fail) {
          fail = false;
          throw new Error("Network request failed");
        }
        return 2;
      },
      retry: 1,
      retryDelay: 40,
    });
    await wait(10);
    expect(readsRetrying(client)).toBe(true);
    await Promise.all([slow, flaky]);
    expect(readsRetrying(client)).toBe(false);
    client.clear();
  });

  test("paused is the phone offline with a read waiting; online, or offline with nothing asked, is not", async () => {
    const client = new QueryClient();
    onlineManager.setOnline(false);
    expect(readsPaused(client)).toBe(false);
    void client.fetchQuery({ queryKey: ["today"], queryFn: async () => 1 }).catch(() => undefined);
    expect(readsPaused(client)).toBe(true);
    onlineManager.setOnline(true);
    expect(readsPaused(client)).toBe(false);
    await wait(5);
    client.clear();
  });
});

describe("each screen refreshes the reads it lists", () => {
  test("Today, Fuel, Train, Squad and Profile, read by read", () => {
    expect(read("app/(tabs)/(today)/index.tsx")).toContain("usePullRefresh(() => [today.refetch(), game.refetch(), plan.refetch(), workouts.refetch(), profile.refetch()],");
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("usePullRefresh(() => [refetch()],");
    expect(read("data/fuel.ts")).toContain("const refetch = () => Promise.allSettled([profile.refetch(), food.refetch(), water.refetch(), plan.refetch(), workouts.refetch(), sleep.refetch(), daily.refetch(), watch.refetch()]);");
    expect(read("app/(tabs)/train/index.tsx")).toContain("usePullRefresh(() => [plan.refetch(), week.refetch(), refreshHistory()],");
    const squad = read("app/(tabs)/squad/index.tsx");
    expect(squad).toContain("const load = { settings: settings.refetch, feed: feed.refetch, league: league.refetch, lastLeague: lastLeague.refetch, people: people.refetch, game: game.refetch, groups: groups.refetch, challenges: challenges.refetch, duels: duels.refetch, notices: notices.refetch };");
    expect(squad).toContain("usePullRefresh(() => Object.values(load).map((f) => f()),");
    expect(read("app/profile.tsx")).toContain("usePullRefresh(() => [profileQuery.refetch(), gameQuery.refetch(), badges.refetch()],");
  });
});
