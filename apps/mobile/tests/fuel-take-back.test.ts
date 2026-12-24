// Fuel's take-backs on a real query client, with the app's own onMutate and onError (src/data/fuel-optimistic.ts) and
// saves that fail when the test says. The keys and the food scope are the ones registerFuelMutations uses
// (follow-ups-13.test.ts checks that). The rule for two writes on one row is alreadyTakenBack in core.
import { afterEach, describe, expect, setSystemTime, test } from "bun:test";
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

  test("this build's own writes, in one millisecond, replayed after a restart: the saved stamps still tell them apart", async () => {
    // The clock frozen: both writes start in the same millisecond, so only the stamps they saved name and order them.
    setSystemTime(new Date("2026-12-24T12:00:00Z"));
    try {
      onlineManager.setOnline(false);
      const before = setUp();
      before.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1"), glass("w2")]);
      await before.run("deleteWater", { uid: UID, row: glass("w2") });
      await before.run("addWater", { uid: UID, row: glass("w2") });
      const saved = JSON.parse(JSON.stringify(dehydrate(before.client))) as { mutations: { state: { submittedAt: number; context: { stamp: number } } }[] };
      const [remove, undo] = saved.mutations;
      expect(remove!.state.submittedAt).toBe(undo!.state.submittedAt);
      expect(undo!.state.context.stamp).toBeGreaterThan(remove!.state.context.stamp);

      const after = setUp();
      hydrate(after.client, saved);
      onlineManager.setOnline(true);
      void after.client.resumePausedMutations();
      // The Undo fails first, then the remove: the server still has the glass.
      await after.answer(1, false);
      expect(after.water()).toEqual(["w1"]); // the remove is still saving
      await after.answer(0, false);
      expect(after.water().sort()).toEqual(["w1", "w2"]);
    } finally {
      setSystemTime();
    }
  });

  test("the clock gone back across a restart: a new write is still stamped after the restored ones", async () => {
    setSystemTime(new Date("2026-12-24T12:05:00Z"));
    try {
      onlineManager.setOnline(false);
      const before = setUp();
      before.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
      await before.run("addWater", { uid: UID, row: glass("w2") });
      const saved = JSON.parse(JSON.stringify(dehydrate(before.client)));
      const restored = (saved.mutations[0].state.context as { stamp: number }).stamp;

      // The phone’s clock is now five minutes earlier.
      setSystemTime(new Date("2026-12-24T12:00:00Z"));
      const after = setUp();
      hydrate(after.client, saved);
      await after.run("deleteWater", { uid: UID, row: glass("w2") });
      const writes = after.client.getMutationCache().findAll({ mutationKey: ["fuel"] });
      const fresh = (writes.at(-1)!.state.context as { stamp: number }).stamp;
      expect(fresh).toBeGreaterThan(restored);
    } finally {
      setSystemTime();
      onlineManager.setOnline(true);
    }
  });
});

// Writes queued offline by an earlier build can replay on this one after an update. Their saved context is the shape
// that build kept, so the same writes are queued here and their context turned into it before the replay.
describe("writes queued by an earlier build, replayed on this one with every save failing", () => {
  type Saved = { mutations: { mutationKey?: readonly string[]; state: { context?: Record<string, unknown>; submittedAt: number } }[] };
  /**
   * #168 (177e20c) kept `{ overlap }`, and an edit also its row as it was in `before`. 5691b5f kept only `before`. Those
   * builds named writes by their start time, with no stamp. Each write here starts at its stamp, so the start times
   * are apart, as they were for the writes those builds queued (two in one millisecond were beyond them).
   */
  const asBuild = (saved: Saved, build: "168" | "5691b5f") => {
    for (const m of saved.mutations) {
      const ctx = m.state.context as { overlap?: number[]; rows?: Record<string, { before: unknown }>; before?: unknown; stamp?: number } | undefined;
      if (ctx?.stamp !== undefined) m.state.submittedAt = ctx.stamp;
      if (!ctx?.rows) continue;
      const edit = m.mutationKey?.[1] === "update-food";
      const before = edit ? Object.values(ctx.rows)[0]?.before : undefined;
      m.state.context = build === "168" ? { overlap: ctx.overlap, ...(edit ? { before } : {}) } : edit ? { before } : undefined;
    }
    return saved;
  };
  async function replay(build: "168" | "5691b5f", queue: (s: ReturnType<typeof setUp>) => Promise<void>, start: (s: ReturnType<typeof setUp>) => void) {
    onlineManager.setOnline(false);
    const before = setUp();
    start(before);
    await queue(before);
    expect(before.calls).toHaveLength(0);
    const saved = asBuild(JSON.parse(JSON.stringify(dehydrate(before.client))), build);
    expect(saved.mutations.every((m) => !(m.state.context as { rows?: unknown } | undefined)?.rows)).toBe(true);
    const after = setUp();
    hydrate(after.client, saved);
    // The lists come back as saved, with the queued writes already shown on them, as the app restores its cache.
    onlineManager.setOnline(true);
    void after.client.resumePausedMutations();
    for (let n = 0; n < saved.mutations.length; n++) await after.answer(n, false);
    return after;
  }

  test("#168's shape: add a glass, Undo, both fail: no glass, as that build gave", async () => {
    const s = await replay(
      "168",
      async (b) => {
        await b.run("addWater", { uid: UID, row: glass("w2") });
        await b.run("deleteWater", { uid: UID, row: glass("w2") });
      },
      (b) => b.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]),
    );
    expect(s.water()).toEqual(["w1"]);
  });

  test("#168's shape: remove food, Undo, both fail: the entry stays, as that build gave", async () => {
    const s = await replay(
      "168",
      async (b) => {
        await b.run("deleteFood", { uid: UID, entry: food("f2", 300) });
        await b.run("addFood", { uid: UID, entries: [food("f2", 300)] });
      },
      (b) => b.client.setQueryData(fuelKeys.food(UID), [food("f1", 100), food("f2", 300)]),
    );
    expect(s.foods().map((f) => `${f.id}:${f.kcal}`).sort()).toEqual(["f1:100", "f2:300"]);
  });

  test("#168's shape: edit 300 to 450, then remove, both fail: never the unsaved 450", async () => {
    const s = await replay(
      "168",
      async (b) => {
        await b.run("updateFood", { uid: UID, entry: food("f2", 450) });
        await b.run("deleteFood", { uid: UID, entry: food("f2", 450) });
      },
      (b) => b.client.setQueryData(fuelKeys.food(UID), [food("f1", 100), food("f2", 300)]),
    );
    // That build's own answer for its own writes: the entry hidden (one of the six cases this PR fixes for new
    // writes). Never the edit the server did not save; the next refetch shows the entry.
    expect(s.foods().map((f) => `${f.id}:${f.kcal}`).sort()).toEqual(["f1:100"]);
  });

  test("5691b5f's shape (no overlap): each write takes back its own change, as that build did", async () => {
    const s = await replay(
      "5691b5f",
      async (b) => {
        await b.run("updateFood", { uid: UID, entry: food("f2", 450) });
        await b.run("addWater", { uid: UID, row: glass("w2") });
      },
      (b) => {
        b.client.setQueryData(fuelKeys.food(UID), [food("f1", 100), food("f2", 300)]);
        b.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
      },
    );
    expect(s.foods().map((f) => `${f.id}:${f.kcal}`).sort()).toEqual(["f1:100", "f2:300"]);
    expect(s.water()).toEqual(["w1"]);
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

// Follow-ups 14: the six food cases with an edit in them that the code re-stamp of #168 found still wrong when every
// save fails (main was wrong the same way). The edit is not in the food scope, so it saves side by side with the rest.
describe("an edit with a remove or an Undo, every save failing: what the server has", () => {
  const kcal = (s: ReturnType<typeof setUp>) => s.foods().map((f) => `${f.id}:${f.kcal}`).sort();

  for (const order of [[0, 1], [1, 0]]) {
    test(`edit an entry, then remove it, both fail (answered ${order.join(", ")}): the entry is back, unedited`, async () => {
      const s = setUp();
      s.client.setQueryData(fuelKeys.food(UID), [food("f1", 100), food("f2", 300)]);
      await s.run("updateFood", { uid: UID, entry: food("f2", 450) });
      await s.run("deleteFood", { uid: UID, entry: food("f2", 450) });
      expect(kcal(s)).toEqual(["f1:100"]);
      for (const n of order) await s.answer(n, false);
      expect(kcal(s)).toEqual(["f1:100", "f2:300"]);
    });
  }

  // Calls reach the server as: the remove (0), the edit (1, no scope), then the Undo once the remove has answered (2).
  for (const order of [[0, 1, 2], [1, 0, 2], [0, 2, 1]]) {
    test(`remove an entry, Undo, edit it, all fail (answered ${order.join(", ")}): the entry as the server has it`, async () => {
      const s = setUp();
      s.client.setQueryData(fuelKeys.food(UID), [food("f1", 100), food("f2", 300)]);
      await s.run("deleteFood", { uid: UID, entry: food("f2", 300) });
      await s.run("addFood", { uid: UID, entries: [food("f2", 300)] });
      await s.run("updateFood", { uid: UID, entry: food("f2", 450) });
      expect(kcal(s)).toEqual(["f1:100", "f2:450"]);
      for (const n of order) await s.answer(n, false);
      expect(s.calls.map((c) => c.name)).toEqual(["deleteFood", "updateFood", "addFood"]);
      expect(kcal(s)).toEqual(["f1:100", "f2:300"]);
    });
  }
});

// Every short run of writes on one row that the screens allow, every order the saves can answer in, every save
// failing: the screen ends as the server has it. Writes start straight after each other, so each starts while the
// ones before it are still saving.
describe("every save failing, in every order: what the server has", () => {
  type Op = "add" | "remove" | "edit";
  type Row = { shown: boolean; kcal: number };
  const allowed = (r: Row, ops: Op[]) => ops.filter((op) => (op === "add" ? !r.shown : r.shown));
  const step = (r: Row, op: Op): Row => (op === "add" ? { shown: true, kcal: r.kcal } : op === "remove" ? { shown: false, kcal: r.kcal } : { shown: true, kcal: r.kcal + 1 });
  function sequences(start: Row, ops: Op[], most: number): Op[][] {
    const out: Op[][] = [];
    const walk = (r: Row, seq: Op[]) => {
      if (seq.length) out.push(seq);
      if (seq.length < most) for (const op of allowed(r, ops)) walk(step(r, op), [...seq, op]);
    };
    walk(start, []);
    return out;
  }
  const orders = (n: number): number[][] => (n <= 1 ? [[0]] : orders(n - 1).flatMap((o) => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)])));

  /** Runs the writes, answers them in `order` (false if that order cannot happen) and returns what the screen ends on. */
  async function play(kind: "food" | "water", start: Row, seq: Op[], order: number[]): Promise<Row | false> {
    const s = setUp();
    const item = (kcalNow: number) => (kind === "food" ? food("f2", kcalNow) : ({ ...(glass("f2") as object), amount_ml: kcalNow } as never));
    const key = kind === "food" ? fuelKeys.food(UID) : fuelKeys.water(UID, DAY);
    s.client.setQueryData(key, start.shown ? [item(start.kcal)] : []);
    let r = start;
    for (const op of seq) {
      r = step(r, op);
      if (kind === "food") await s.run(op === "add" ? "addFood" : op === "remove" ? "deleteFood" : "updateFood", op === "add" ? { uid: UID, entries: [item(r.kcal)] } : { uid: UID, entry: item(r.kcal) });
      else await s.run(op === "add" ? "addWater" : "deleteWater", { uid: UID, row: item(r.kcal) });
    }
    for (const n of order) {
      for (let i = 0; i < 10 && !s.calls[n]; i++) await tick();
      if (!s.calls[n]) return false;
      await s.answer(n, false);
    }
    const rows = s.client.getQueryData<{ id: string; kcal?: number; amount_ml?: number }[]>(key) ?? [];
    const f2 = rows.find((x) => x.id === "f2");
    return f2 ? { shown: true, kcal: (kind === "food" ? f2.kcal : f2.amount_ml)! } : { shown: false, kcal: start.kcal };
  }

  for (const [kind, ops, most] of [["food", ["add", "remove", "edit"], 4], ["water", ["add", "remove"], 4]] as const) {
    test(`${kind}: every run of up to ${most} writes on one row ends as the server has it`, async () => {
      let runs = 0;
      const wrong: string[] = [];
      for (const start of [{ shown: true, kcal: 300 }, { shown: false, kcal: 300 }]) {
        for (const seq of sequences(start, [...ops], most)) {
          for (const order of orders(seq.length)) {
            const end = await play(kind, start, seq, order);
            if (end === false) continue;
            runs++;
            if (end.shown !== start.shown || (end.shown && end.kcal !== start.kcal)) wrong.push(`${start.shown ? "shown" : "not shown"}: ${seq.join(", ")} answered ${order.join(", ")}`);
          }
        }
      }
      expect(wrong).toEqual([]);
      expect(runs).toBeGreaterThan(kind === "food" ? 100 : 40);
    }, 60_000);
  }

  // Every write in the same millisecond (the clock frozen): each still has its own stamp, in order (nextStamp in core).
  for (const [kind, ops, most] of [["food", ["add", "remove", "edit"], 3], ["water", ["add", "remove"], 4]] as const) {
    test(`${kind}, the clock frozen so every write shares one millisecond: every run still ends as the server has it`, async () => {
      setSystemTime(new Date("2026-12-24T12:00:00Z"));
      try {
        const wrong: string[] = [];
        for (const start of [{ shown: true, kcal: 300 }, { shown: false, kcal: 300 }]) {
          for (const seq of sequences(start, [...ops], most)) {
            for (const order of orders(seq.length)) {
              const end = await play(kind, start, seq, order);
              if (end === false) continue;
              if (end.shown !== start.shown || (end.shown && end.kcal !== start.kcal)) wrong.push(`${start.shown ? "shown" : "not shown"}: ${seq.join(", ")} answered ${order.join(", ")}`);
            }
          }
        }
        expect(wrong).toEqual([]);
      } finally {
        setSystemTime();
      }
    }, 60_000);
  }
});

describe("two writes in the same millisecond", () => {
  test("remove water, Undo, the Undo failing first, the clock frozen: the glass stays", async () => {
    setSystemTime(new Date("2026-12-24T12:00:00Z"));
    try {
      const s = setUp();
      s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1"), glass("w2")]);
      await s.run("deleteWater", { uid: UID, row: glass("w2") });
      await s.run("addWater", { uid: UID, row: glass("w2") });
      const writes = s.client.getMutationCache().findAll({ mutationKey: ["fuel"] });
      // Both started in the same millisecond, yet each has its own stamp, the later one after.
      expect(writes[0]!.state.submittedAt).toBe(writes[1]!.state.submittedAt);
      const stamps = writes.map((m) => (m.state.context as { stamp: number }).stamp);
      expect(stamps[1]!).toBeGreaterThan(stamps[0]!);
      await s.answer(1, false);
      expect(s.water()).toEqual(["w1"]); // the remove is still saving
      await s.answer(0, false);
      expect(s.water().sort()).toEqual(["w1", "w2"]);
    } finally {
      setSystemTime();
    }
  });

  // Follow-ups 20: the stamp is worked out from the writes in the cache alone (no separate last stamp is kept).
  test("four writes in one millisecond are stamped in order, also after a finished one has left the cache", async () => {
    setSystemTime(new Date("2026-12-24T12:00:00Z"));
    try {
      const s = setUp();
      s.client.setQueryData(fuelKeys.water(UID, DAY), [glass("w1")]);
      const stampsNow = () => s.client.getMutationCache().findAll({ mutationKey: ["fuel"] }).map((m) => (m.state.context as { stamp: number }).stamp);
      await s.run("addWater", { uid: UID, row: glass("w2") });
      await s.run("addWater", { uid: UID, row: glass("w3") });
      await s.run("deleteWater", { uid: UID, row: glass("w2") });
      const three = stampsNow();
      expect(three[1]!).toBeGreaterThan(three[0]!);
      expect(three[2]!).toBeGreaterThan(three[1]!);
      // The first saves and leaves the cache; the next write is still after the two held.
      await s.answer(0, true);
      const first = s.client.getMutationCache().findAll({ mutationKey: ["fuel"] })[0]!;
      s.client.getMutationCache().remove(first);
      await s.run("addWater", { uid: UID, row: glass("w4") });
      const after = stampsNow();
      expect(after).toHaveLength(3);
      expect(after[2]!).toBeGreaterThan(after[1]!);
      expect(after[1]!).toBeGreaterThan(after[0]!);
    } finally {
      setSystemTime();
    }
  });
});
