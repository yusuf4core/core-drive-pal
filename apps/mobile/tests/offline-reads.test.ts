// With no connection a signed-in member keeps the app they had: a failed refresh never covers it, and the saved copy
// keeps what was last loaded. Behaviour with a real QueryClient and a real failed refresh, then pins on the wiring.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NoProfileError } from "@4core/api";
import { signedInLookupFailed } from "@4core/core/onboarding-flow";
import { keepStreakLine } from "@4core/core/keep-streak";
import { dehydrate, hydrate, QueryClient, QueryObserver } from "@tanstack/react-query";
import { dehydrateOptions, hasAnswer, serializeSavedCache, signedInReads } from "../src/lib/offline-reads";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");
const offline = () => Promise.reject(new Error("Network request failed"));

/** A read that loaded once, then failed to refresh: what useQuery gives the layout when the server is out of reach. */
async function failedRefresh<T>(client: QueryClient, key: string, data: T, error: () => Promise<never> = offline) {
  await client.fetchQuery({ queryKey: [key], queryFn: () => Promise.resolve(data) });
  const observer = new QueryObserver<T>(client, { queryKey: [key], queryFn: error, retry: false });
  const unsubscribe = observer.subscribe(() => {});
  await observer.refetch();
  const result = observer.getCurrentResult();
  unsubscribe();
  return result;
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

describe("a failed refresh with data kept", () => {
  test("is an error to TanStack, but the layout keeps the app open", async () => {
    const client = newClient();
    const profile = await failedRefresh(client, "profile", { id: "p", username: "casey" });
    const plan = await failedRefresh(client, "plan", { id: "plan" });
    expect(profile.isError && plan.isError).toBe(true);
    expect(profile.data).toEqual({ id: "p", username: "casey" });
    expect(signedInLookupFailed(signedInReads(profile, plan))).toBe(false);
  });

  test("still covers the app when nothing is kept, including no plan", async () => {
    const client = newClient();
    const profile = await failedRefresh(client, "profile", { id: "p" });
    const noPlan = await failedRefresh(client, "plan", null);
    expect(noPlan.isError).toBe(true);
    expect(signedInLookupFailed(signedInReads(profile, noPlan))).toBe(true);
    const never = new QueryObserver(client, { queryKey: ["never"], queryFn: offline, retry: false });
    await never.refetch();
    expect(signedInLookupFailed(signedInReads(profile, never.getCurrentResult()))).toBe(true);
  });

  test("keeps the + Log streak line from the last game state", async () => {
    const game = await failedRefresh(newClient(), "game", { streak_days: 0, streak_last_secured_on: null });
    expect(game.isSuccess).toBe(false);
    expect(hasAnswer(game)).toBe(true);
    expect(keepStreakLine({ streakDays: 0, securedOn: null, nowMs: Date.now(), loaded: hasAnswer(game) })).not.toBeNull();
  });
});

describe("the saved copy", () => {
  /** Save as the app does (dehydrate with its options, then its serializer), then restore into a new client. */
  function saveAndRestore(client: QueryClient, options: Parameters<typeof dehydrate>[1] = dehydrateOptions) {
    const text = serializeSavedCache({ timestamp: Date.now(), buster: "2", clientState: dehydrate(client, options) });
    const restored = newClient();
    hydrate(restored, JSON.parse(text).clientState);
    return restored;
  }

  test("restores a read that failed to refresh as its last answer", async () => {
    const client = newClient();
    await failedRefresh(client, "profile", { id: "p" });
    const restored = saveAndRestore(client).getQueryState(["profile"]);
    expect(restored?.status).toBe("success");
    expect(restored?.data).toEqual({ id: "p" });
    expect(restored?.error).toBeNull();
  });

  test("TanStack's own default would drop it, which is what emptied the app offline", async () => {
    const client = newClient();
    await failedRefresh(client, "profile", { id: "p" });
    expect(saveAndRestore(client, {}).getQueryState(["profile"])).toBeUndefined();
  });

  test("never saves an old profile the server said is gone", async () => {
    const client = newClient();
    await failedRefresh(client, "profile", { id: "old" }, () => Promise.reject(new NoProfileError()));
    await failedRefresh(client, "plan", { id: "plan" });
    const restored = saveAndRestore(client);
    expect(restored.getQueryState(["profile"])).toBeUndefined();
    expect(restored.getQueryState(["plan"])?.status).toBe("success");
  });
});

describe("the wiring", () => {
  test("the root layout decides with signedInReads, never isError alone", () => {
    const layout = read("src/app/_layout.tsx");
    expect(layout).toContain("const lookupFailed = signedIn && !noProfile && signedInLookupFailed(signedInReads(profile, plan));");
    expect(layout).not.toMatch(/profile\.isError \|\| plan\.isError/);
  });

  test("the persister and the provider use the saved-copy options", () => {
    expect(read("src/lib/query-client.ts")).toContain("serialize: serializeSavedCache,");
    expect(read("src/lib/query.tsx")).toContain("persistOptions={{ persister, maxAge: DAY, buster: CACHE_VERSION, dehydrateOptions }}");
  });

  test("the streak line counts the last answer as loaded", () => {
    const line = read("src/components/fuel/useKeepStreakLine.ts");
    expect(line).toContain("loaded: hasAnswer(game) });");
  });
});
