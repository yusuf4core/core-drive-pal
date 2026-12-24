// Fuel's take-backs on a real query client, with the app's own onMutate and onError (src/data/fuel-optimistic.ts) and
// saves that fail when the test says. The keys and the food scope are the ones registerFuelMutations uses
// (follow-ups-13.test.ts checks that). The rule for two writes on one row is alreadyTakenBack in core.
import { afterEach, describe, expect, test } from "bun:test";
import { MutationObserver, QueryClient, dehydrate, hydrate, onlineManager } from "@tanstack/react-query";
import { fuelKeys, fuelTakeBacks } from "../src/data/fuel-optimistic";

const UID = "member";
const DAY = "2026-12-24";
const FOOD_SCOPE = { id: "food-log" };
const K = {
  addFood: ["fuel", "add-food"],
  updateFood: ["fuel", "update-food"],
  deleteFood: ["fuel", "delete-food"],
  addWater: ["fuel", "add-water"],
  deleteWater: ["fuel", "delete-water"],
} as const;
type Name = keyof typeof K;

const glass = (id: string) => ({ id, user_id: UID, logged_on: DAY, amount_ml: 250 }) as never;
const food = (id: string, kcal = 100) => ({ id, name: "Oats", kcal }) as never;
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A query client with the app's take-backs, whose saves wait until the test answers them, in the order they ran. */
function setUp() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const calls: { name: Name; settle: (ok: boolean) => void }[] = [];
  const shown = fuelTakeBacks(client);
  for (const name of Object.keys(K) as Name[]) {
    client.setMutationDefaults(K[name], {
      ...(name === "addFood" || name === "deleteFood" ? { scope: FOOD_SCOPE } : {}),
      mutationFn: () => new Promise((resolve, reject) => calls.push({ name, settle: (ok) => (ok ? resolve("saved") : reject(new Error("timed out"))) })),
      ...(shown[name] as object),
    });
  }
  const run = async (name: Name, vars: object) => {
    void new MutationObserver(client, { mutationKey: K[name] }).mutate(vars as never).catch(() => {});
    await tick();
  };
  /** Answers the save of the nth write to reach the server (0 first), waiting for it to start if it is queued. */
  const answer = async (n: number, ok: boolean) => {
    for (let i = 0; i < 50 && !calls[n]; i++) await tick();
    calls[n].settle(ok);
    for (let i = 0; i < 5; i++) await tick();
  };
  const water = () => (client.getQueryData<{ id: string }[]>(fuelKeys.water(UID, DAY)) ?? []).map((r) => r.id);
  const foods = () => client.getQueryData<{ id: string; kcal: number }[]>(fuelKeys.food(UID)) ?? [];
  return { client, run, answer, water, foods, calls };
}

afterEach(() => onlineManager.setOnline(true));

describe("a write and its Undo both failing", () => {
  test("add water, Undo while it saves, add fails then Undo fails: no glass, as the server has none", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
    await s.run("addWater", { uid: UID, row: glass("w2") });
    await s.run("deleteWater", { uid: UID, row: glass("w2") });
    expect(s.water()).toEqual(["w1"]);
    await s.answer(0, false);
    expect(s.water()).toEqual(["w1"]);
    await s.answer(1, false);
    expect(s.water()).toEqual(["w1"]);
  });

  test("the same with the Undo failing first (water saves run side by side): still no glass", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
    await s.run("addWater", { uid: UID, row: glass("w2") });
    await s.run("deleteWater", { uid: UID, row: glass("w2") });
    await s.answer(1, false);
    expect(s.water()).toEqual(["w1", "w2"]); // the add is still saving, so its glass shows
    await s.answer(0, false);
    expect(s.water()).toEqual(["w1"]);
  });

  test("remove water, Undo, both fail: the glass stays, as the server still has it", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1"), glass("w2")]);
    await s.run("deleteWater", { uid: UID, row: glass("w2") });
    await s.run("addWater", { uid: UID, row: glass("w2") });
    await s.answer(0, false);
    await s.answer(1, false);
    expect(s.water().sort()).toEqual(["w1", "w2"]);
  });

  test("remove water, Undo, the Undo failing first: the glass stays", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1"), glass("w2")]);
    await s.run("deleteWater", { uid: UID, row: glass("w2") });
    await s.run("addWater", { uid: UID, row: glass("w2") });
    await s.answer(1, false);
    expect(s.water()).toEqual(["w1"]); // the remove is still saving
    await s.answer(0, false);
    expect(s.water().sort()).toEqual(["w1", "w2"]);
  });

  test("log food, Undo while it saves, both fail (in order, through the food scope): no entry", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.food(UID), [food("f1")]);
    await s.run("addFood", { uid: UID, entries: [food("f2")] });
    await s.run("deleteFood", { uid: UID, entry: food("f2") });
    expect(s.foods().map((f) => f.id)).toEqual(["f1"]);
    await s.answer(0, false);
    await s.answer(1, false);
    expect(s.calls.map((c) => c.name)).toEqual(["addFood", "deleteFood"]);
    expect(s.foods().map((f) => f.id)).toEqual(["f1"]);
  });

  test("remove food, Undo, both fail: the entry stays", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.food(UID), [food("f1"), food("f2")]);
    await s.run("deleteFood", { uid: UID, entry: food("f2") });
    await s.run("addFood", { uid: UID, entries: [food("f2")] });
    await s.answer(0, false);
    await s.answer(1, false);
    expect(s.foods().map((f) => f.id).sort()).toEqual(["f1", "f2"]);
  });

  test("replayed after a restart, both failing: the same answers", async () => {
    // Offline, the writes wait. The cache is saved with them, and a new client (the app opened again) replays them.
    onlineManager.setOnline(false);
    const before = setUp();
    before.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
    before.client.setQueryData(fuelKeys.food(UID), [food("f1"), food("f2")]);
    await before.run("addWater", { uid: UID, row: glass("w2") });
    await before.run("deleteWater", { uid: UID, row: glass("w2") });
    await before.run("deleteFood", { uid: UID, entry: food("f2") });
    await before.run("addFood", { uid: UID, entries: [food("f2")] });
    expect(before.calls).toHaveLength(0);
    const saved = JSON.parse(JSON.stringify(dehydrate(before.client)));

    const after = setUp();
    hydrate(after.client, saved);
    onlineManager.setOnline(true);
    void after.client.resumePausedMutations();
    for (let n = 0; n < 4; n++) await after.answer(n, false);
    expect(after.water()).toEqual(["w1"]);
    expect(after.foods().map((f) => f.id).sort()).toEqual(["f1", "f2"]);
  });
});

describe("one failed write on its own", () => {
  test("a failed edit puts the old value back", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.food(UID), [food("f1", 100), food("f2", 300)]);
    await s.run("updateFood", { uid: UID, entry: food("f1", 450) });
    expect(s.foods().find((f) => f.id === "f1")?.kcal).toBe(450);
    await s.answer(0, false);
    // An edit shows its row last (as before this change); Fuel sorts by time.
    expect([...s.foods()].sort((a, b) => a.id.localeCompare(b.id))).toEqual([food("f1", 100), food("f2", 300)]);
  });

  test("two edits of one entry, both failing: the value the server still has", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.food(UID), [food("f1", 100)]);
    await s.run("updateFood", { uid: UID, entry: food("f1", 200) });
    await s.run("updateFood", { uid: UID, entry: food("f1", 300) });
    await s.answer(0, false);
    await s.answer(1, false);
    expect(s.foods()).toEqual([food("f1", 100)]);
  });

  test("a failed add or remove takes back only its own row", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
    await s.run("addWater", { uid: UID, row: glass("w2") });
    await s.run("addWater", { uid: UID, row: glass("w3") });
    await s.answer(0, false);
    await s.answer(1, true);
    expect(s.water()).toEqual(["w1", "w3"]);
    await s.run("deleteWater", { uid: UID, row: glass("w1") });
    await s.answer(2, false);
    expect(s.water().sort()).toEqual(["w1", "w3"]);
  });

  test("a remove that failed earlier does not stop a later remove of the same row coming back", async () => {
    const s = setUp();
    s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
    await s.run("deleteWater", { uid: UID, row: glass("w1") });
    await s.answer(0, false);
    expect(s.water()).toEqual(["w1"]);
    await s.run("deleteWater", { uid: UID, row: glass("w1") });
    expect(s.water()).toEqual([]);
    await s.answer(1, false);
    expect(s.water()).toEqual(["w1"]);
  });
});
