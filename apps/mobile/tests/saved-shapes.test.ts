// The query cache is saved on the phone as JSON (lib/query-client.ts) and restored on the next launch. JSON writes a
// Map or Set as {} and a Date as a string, so a query holding one comes back broken: Train > History crashed after a
// restart on `trainedWith.get`. These tests put the labels queries through the persister's own save and restore, and
// guard against a saved query holding a Map, Set or Date again.
import { afterEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { dehydrate, hydrate, InfiniteQueryObserver, QueryClient, QueryObserver, type DehydratedState } from "@tanstack/react-query";
import { isHistoryQueryKey, savedWithFirstPageOnly } from "@4core/core/history-pages";
import { labelsQueryOptions, type TogetherLabel } from "../src/lib/saved-labels";
import { historyListOptions, withTimeLimit } from "../src/lib/history-refresh";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let cleanup: Array<() => void> = [];
afterEach(() => {
  for (const f of cleanup.reverse()) f();
  cleanup = [];
});
function newClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.mount();
  cleanup.push(() => client.unmount(), () => client.clear());
  return client;
}

/** The persister's save (the same serialise as lib/query-client.ts) and a new launch's restore. */
function saveAndRestore(client: QueryClient): QueryClient {
  const state = dehydrate(client);
  const saved = JSON.parse(JSON.stringify({ ...state, queries: savedWithFirstPageOnly(state.queries, isHistoryQueryKey) })) as DehydratedState;
  const next = newClient();
  hydrate(next, saved);
  return next;
}

const labels = new Map<string, TogetherLabel>([["w1", { names: ["Sam"], others: 0 }], ["w2", { names: ["Alex", "Jo"], others: 2 }]]);

describe("trained-with labels survive a restart", () => {
  for (const [name, key] of [["History (useTogetherLabels)", ["u", "together", "labels", "w1,w2"]], ["Squad feed and post (usePostTogetherLabels)", ["u", "together", "post-labels", "p1,p2"]]] as const) {
    test(`${name}: saved, restored, and read with .get as the screen does`, async () => {
      const options = labelsQueryOptions(key, async () => labels);
      const client = newClient();
      const first = new QueryObserver(client, options);
      cleanup.push(first.subscribe(() => undefined));
      await wait(5);
      expect(first.getCurrentResult().data?.get("w1")).toEqual({ names: ["Sam"], others: 0 });

      const restored = saveAndRestore(client);
      const after = new QueryObserver(restored, { ...options, queryFn: () => new Promise<never>(() => undefined) });
      cleanup.push(after.subscribe(() => undefined));
      const data = after.getCurrentResult().data;
      // What (tabs)/train/index.tsx and the Squad screens call.
      expect(data?.get("w1")).toEqual({ names: ["Sam"], others: 0 });
      expect(data?.get("w2")?.others).toBe(2);
      expect(data?.get("missing")).toBeUndefined();
    });
  }

  test("a copy an older version saved ({}) reads as no labels, never a crash", () => {
    const options = labelsQueryOptions(["u", "together", "labels", "w1"], async () => labels);
    const client = newClient();
    hydrate(client, { mutations: [], queries: [{ queryKey: options.queryKey, queryHash: JSON.stringify(options.queryKey), state: { data: {}, dataUpdateCount: 1, dataUpdatedAt: Date.now(), error: null, errorUpdateCount: 0, errorUpdatedAt: 0, fetchFailureCount: 0, fetchFailureReason: null, fetchMeta: null, isInvalidated: false, status: "success", fetchStatus: "idle" } }] } as unknown as DehydratedState);
    const observer = new QueryObserver(client, { ...options, queryFn: () => new Promise<never>(() => undefined) });
    cleanup.push(observer.subscribe(() => undefined));
    expect(() => observer.getCurrentResult().data?.get("w1")).not.toThrow();
    expect(observer.getCurrentResult().data?.get("w1")).toBeUndefined();
  });
});

describe("no saved query holds a Map, Set or Date", () => {
  const root = join(import.meta.dir, "..", "..", "..");
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
  const api = files(join(root, "packages/api/src")).map((p) => readFileSync(p, "utf8")).join("\n");
  const app = files(join(root, "apps/mobile/src")).map((p) => [p, readFileSync(p, "utf8")] as const);
  // Every exported api read whose declared result holds a Map, Set or Date.
  const unsafe = [...api.matchAll(/export (?:async )?function (\w+)\([^)]*\)\s*:\s*Promise<([^\n]*)>\s*\{/g)].filter((m) => /\b(Readonly)?(Map|Set)<|\bDate\b/.test(m[2]!)).map((m) => m[1]!);

  test("the api reads that return a Map are exactly the two labels reads", () => {
    expect(unsafe.sort()).toEqual(["postTogetherLabels", "togetherLabels"]);
  });

  test("they reach a query only through labelsQueryOptions, which saves pairs", () => {
    for (const [path, src] of app) {
      for (const line of src.split("\n")) {
        for (const fn of unsafe) {
          if (!new RegExp(`\\b${fn}\\(`).test(line)) continue;
          expect({ path, line: line.trim(), saved: line.includes("labelsQueryOptions(") }).toEqual({ path, line: line.trim(), saved: true });
        }
      }
    }
  });

  test("no query in the app builds a Map, Set or Date in its queryFn", () => {
    for (const [path, src] of app) {
      for (const m of src.matchAll(/queryFn:[^\n]*/g)) expect({ path, queryFn: m[0], bad: /new (Map|Set|Date)\(/.test(m[0]) }).toEqual({ path, queryFn: m[0], bad: false });
    }
  });
});

describe("older workout reads have a time limit", () => {
  test("a hung read fails after the limit, tries once more, and shows the error", async () => {
    const client = newClient();
    let calls = 0;
    const observer = new InfiniteQueryObserver(client, historyListOptions("u", () => (calls++, new Promise<never>(() => undefined)), 20));
    cleanup.push(observer.subscribe(() => undefined));
    await wait(30);
    expect(observer.getCurrentResult().isError).toBe(false);
    await wait(40);
    expect(calls).toBe(2);
    expect(observer.getCurrentResult().isError).toBe(true);
  });

  test("a refused connection shows the error at once after one retry", async () => {
    const client = newClient();
    let calls = 0;
    const observer = new InfiniteQueryObserver(client, historyListOptions("u", () => (calls++, Promise.reject(new Error("refused"))), 20));
    cleanup.push(observer.subscribe(() => undefined));
    await wait(10);
    expect(calls).toBe(2);
    expect(observer.getCurrentResult().isError).toBe(true);
  });

  test("an answer in time is the answer", async () => {
    expect(await withTimeLimit(Promise.resolve(3), 20)).toBe(3);
    expect(withTimeLimit(new Promise(() => undefined), 5)).rejects.toThrow("timed out");
  });
});
