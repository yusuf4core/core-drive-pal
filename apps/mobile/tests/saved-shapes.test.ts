// The query cache is saved on the phone as JSON (lib/query-client.ts) and restored on the next launch. JSON writes a
// Map or Set as {} and a Date as a string, so a query holding one comes back broken: Train > History crashed after a
// restart on `trainedWith.get`. These tests put the labels queries through the persister's own save and restore, and
// guard against a saved query holding a Map, Set or Date again.
import { afterEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { dehydrate, hydrate, InfiniteQueryObserver, QueryClient, QueryObserver, type DehydratedState } from "@tanstack/react-query";
import { isHistoryQueryKey, savedWithFirstPageOnly, showNoWorkouts } from "@4core/core/history-pages";
import { labelsQueryOptions, type TogetherLabel } from "../src/lib/saved-labels";
import { historyListOptions, OLDER_READ_LIMIT_MS, olderReadRetry, withTimeLimit } from "../src/lib/history-refresh";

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

  // An api read with no declared result type is caught when it returns a new Map, Set or Date directly (return or
  // arrow). One that builds one in a variable and returns that is not caught: a source scan cannot follow it simply.
  test("no other api function returns a new Map, Set or Date", () => {
    const files2 = files(join(root, "packages/api/src")).map((p) => readFileSync(p, "utf8"));
    const found: string[] = [];
    for (const src of files2) {
      const lines = src.split("\n");
      lines.forEach((line, i) => {
        // new Date(...).toISOString() and the like are strings, not Dates.
        if (!/(return|=>)\s*new (Map|Set|Date)\b/.test(line) || /new (Map|Set|Date)\b[^;]*\)\.\w+\(/.test(line)) return;
        const owner = lines.slice(0, i + 1).reverse().map((l) => l.match(/export (?:async )?function (\w+)|export const (\w+)/)).find(Boolean);
        found.push(owner?.[1] ?? owner?.[2] ?? `line ${i + 1}`);
      });
    }
    expect([...new Set(found)].sort()).toEqual(["postTogetherLabels", "togetherLabels"]);
  });

  /** Each queryFn with the lines that continue it (indented deeper than the line it starts on). */
  const queryFns = (src: string) => {
    const lines = src.split("\n");
    return lines.flatMap((line, i) => {
      if (!line.includes("queryFn:")) return [];
      const indent = line.search(/\S/);
      const rest = lines.slice(i + 1);
      const end = rest.findIndex((l) => l.trim() !== "" && l.search(/\S/) <= indent);
      return [[line, ...rest.slice(0, end === -1 ? rest.length : end)].join("\n")];
    });
  };

  test("no query in the app builds a Map, Set or Date in its queryFn, on one line or several", () => {
    for (const [path, src] of app) {
      for (const fn of queryFns(src)) expect({ path, fn, bad: /new (Map|Set|Date)\b/.test(fn) }).toEqual({ path, fn, bad: false });
    }
  });

  test("the queryFn scan reads generics and several lines", () => {
    expect(queryFns("  useQuery({\n    queryFn: async () => new Map<string, number>(),\n  });").some((f) => /new (Map|Set|Date)\b/.test(f))).toBe(true);
    expect(queryFns("  useQuery({\n    queryFn: async () => {\n      const s = new Set();\n      return s;\n    },\n    enabled: true,\n  });").some((f) => /new (Map|Set|Date)\b/.test(f))).toBe(true);
    expect(queryFns("  useQuery({\n    queryFn: () => read(),\n    select: (d) => new Map(d),\n  });").some((f) => /new (Map|Set|Date)\b/.test(f))).toBe(false);
  });
});

describe("older workout reads have a time limit", () => {
  // The list's first page comes back at once with more after it; then the older page is the one under test.
  const firstThen = (older: () => Promise<never>) => (after: string | null) => (after === null ? Promise.resolve({ workouts: [], next: "c1", total: 300 }) : older());

  test("a hung older page fails after the limit, tries once more, and shows the error", async () => {
    const client = newClient();
    let calls = 0;
    const observer = new InfiniteQueryObserver(client, historyListOptions("u", firstThen(() => (calls++, new Promise<never>(() => undefined))), 20));
    cleanup.push(observer.subscribe(() => undefined));
    await wait(5);
    const next = observer.fetchNextPage();
    await wait(30);
    expect(observer.getCurrentResult().isFetchNextPageError).toBe(false);
    await next;
    expect(calls).toBe(2);
    expect(observer.getCurrentResult().isFetchNextPageError).toBe(true);
  });

  test("a refused connection shows the error at once after one retry", async () => {
    const client = newClient();
    let calls = 0;
    const observer = new InfiniteQueryObserver(client, historyListOptions("u", firstThen(() => (calls++, Promise.reject(new Error("refused")))), 20));
    cleanup.push(observer.subscribe(() => undefined));
    await wait(5);
    const started = Date.now();
    await observer.fetchNextPage();
    expect(Date.now() - started).toBeLessThan(20);
    expect(calls).toBe(2);
    expect(observer.getCurrentResult().isFetchNextPageError).toBe(true);
  });

  test("an answer in time is the answer, and its timer is cleared", async () => {
    const real = globalThis.clearTimeout;
    let cleared = 0;
    globalThis.clearTimeout = ((h: Parameters<typeof clearTimeout>[0]) => (cleared++, real(h))) as typeof clearTimeout;
    try {
      expect(await withTimeLimit(Promise.resolve(3), 20)).toBe(3);
    } finally {
      globalThis.clearTimeout = real;
    }
    expect(cleared).toBe(1);
    expect(withTimeLimit(new Promise(() => undefined), 5)).rejects.toThrow("timed out");
  });

  test("the limit: about 10 seconds to the error in all, with the retry", () => {
    expect(OLDER_READ_LIMIT_MS).toBe(5_000);
    expect(OLDER_READ_LIMIT_MS * (olderReadRetry.retry + 1) + olderReadRetry.retryDelay).toBeLessThanOrEqual(10_000);
  });

  test("the list's own first page is never cut short; only older pages are", async () => {
    const client = newClient();
    const calls: Array<string | null> = [];
    const read = (after: string | null) => (calls.push(after), new Promise<{ workouts: never[]; next: string | null; total: number | null }>((r) => setTimeout(() => r({ workouts: [], next: after === null ? "c1" : null, total: after === null ? 300 : null }), 60)));
    const observer = new InfiniteQueryObserver(client, historyListOptions("u", read, 20));
    cleanup.push(observer.subscribe(() => undefined));
    // A slow first page: still loading after the limit, never an error, then in.
    await wait(40);
    expect(observer.getCurrentResult().isPending).toBe(true);
    expect(observer.getCurrentResult().isError).toBe(false);
    // While it is on its way, History never says “No workouts yet”.
    expect(showNoWorkouts({ count: 0, known: false })).toBe(false);
    await wait(40);
    expect(observer.getCurrentResult().isSuccess).toBe(true);
    expect(calls).toEqual([null]);
    // A slow older page is cut short.
    await observer.fetchNextPage();
    expect(observer.getCurrentResult().isFetchNextPageError).toBe(true);
  });
});
