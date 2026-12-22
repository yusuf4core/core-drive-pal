// Reading workout history again (lib/history-refresh.ts), with a real QueryClient: a refresh always happens, even
// while a next page is loading, and focus, reconnect and mount keep the first page fresh however long the list is.
import { describe, expect, test } from "bun:test";
import { InfiniteQueryObserver, QueryClient } from "@tanstack/react-query";
import { historyEventRefetch, refreshFirstPage } from "../src/lib/history-refresh";

type Page = { version: number; ids: string[]; next: number | null };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function server() {
  const s = { version: 1, calls: [] as Array<number | null>, slow: 0 };
  const read = async ({ pageParam }: { pageParam: number | null }): Promise<Page> => {
    s.calls.push(pageParam);
    const version = s.version;
    if (pageParam !== null && s.slow) await wait(s.slow);
    const start = pageParam ?? 0;
    return { version, ids: [`w${start}`, `w${start + 1}`], next: start + 2 < 8 ? start + 2 : null };
  };
  return { s, read };
}

describe("refreshFirstPage", () => {
  test("cancels a next page in flight, then reads the first page again and drops the rest", async () => {
    const { s, read } = server();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const options = { queryKey: ["u", "train", "history", "pages"], queryFn: read, initialPageParam: null as number | null, getNextPageParam: (p: Page) => p.next ?? undefined };
    const observer = new InfiniteQueryObserver(client, options);
    const unsubscribe = observer.subscribe(() => undefined);
    await wait(5);
    await observer.fetchNextPage();
    expect(client.getQueryData<{ pages: Page[] }>(options.queryKey)?.pages.length).toBe(2);

    // A workout arrives on the server while the member scrolls, and a refresh starts during the next page.
    s.version = 2;
    s.slow = 50;
    const nextPage = observer.fetchNextPage();
    await wait(5);
    await refreshFirstPage(client, options);
    await nextPage.catch(() => undefined);

    const data = client.getQueryData<{ pages: Page[] }>(options.queryKey);
    expect(data?.pages.length).toBe(1);
    expect(data?.pages[0]?.version).toBe(2);
    expect(s.calls.at(-1)).toBe(null);
    unsubscribe();
    client.clear();
  });
});

describe("historyEventRefetch", () => {
  const query = (pages: number, stale: boolean, uid = "u") => ({ queryKey: [uid, "train", "history", "pages"], state: { data: pages ? { pages: Array.from({ length: pages }, () => ({})) } : undefined }, isStaleByTime: () => stale });

  test("one page: TanStack Query's own refetch, nothing extra", async () => {
    const asked: string[] = [];
    const onEvent = historyEventRefetch((uid) => asked.push(uid), 60_000);
    expect(onEvent(query(1, true))).toBe(true);
    expect(onEvent(query(0, true))).toBe(true);
    await wait(5);
    expect(asked).toEqual([]);
  });

  test("more pages and stale: the first page only, once however many screens ask", async () => {
    const asked: string[] = [];
    const onEvent = historyEventRefetch((uid) => asked.push(uid), 60_000);
    expect(onEvent(query(3, true))).toBe(false);
    expect(onEvent(query(3, true))).toBe(false);
    expect(onEvent(query(3, true))).toBe(false);
    await wait(5);
    expect(asked).toEqual(["u"]);
    // A later event asks again.
    onEvent(query(3, true));
    await wait(5);
    expect(asked).toEqual(["u", "u"]);
  });

  test("more pages and fresh: nothing", async () => {
    const asked: string[] = [];
    const onEvent = historyEventRefetch((uid) => asked.push(uid), 60_000);
    expect(onEvent(query(3, false))).toBe(false);
    await wait(5);
    expect(asked).toEqual([]);
  });

  test("a failed refresh is quiet", async () => {
    const onEvent = historyEventRefetch(() => Promise.reject(new Error("offline")), 60_000);
    onEvent(query(2, true));
    await wait(5);
  });
});
