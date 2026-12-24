// Follow-ups 13 wiring: the rules are in core (packages/core/tests/follow-ups-13.test.mjs); these pin that the app
// uses them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

/** The options passed to client.setMutationDefaults(K.<name>, { ... }), up to the next one. */
function defaultsFor(src: string, name: string): string {
  const start = src.indexOf(`client.setMutationDefaults(K.${name},`);
  expect(start).toBeGreaterThan(-1);
  const next = src.indexOf("client.setMutationDefaults(", start + 1);
  return src.slice(start, next === -1 ? undefined : next);
}

describe("follow-ups 13", () => {
  test("every food and water write that moves the cache first takes it back when the save fails", () => {
    const src = read("data/fuel.ts");
    expect(src).toContain('import { takeBack } from "@4core/core/optimistic";');
    // Water: the Log sheet, Today's Hydration, Fuel's water and Getting started all read this one list.
    expect(defaultsFor(src, "addWater")).toContain("onError: (_e, { uid, row }: WaterVars) => void client.setQueryData<WaterRow[]>(fuelKeys.water(uid, row.logged_on), (old) => takeBack(old, { added: [row] })),");
    expect(defaultsFor(src, "deleteWater")).toContain("takeBack(old, { removed: [row] })");
    // Food, and quick add, which logs through the same addFood write.
    expect(defaultsFor(src, "addFood")).toContain("takeBack(old, { added: entries })");
    expect(defaultsFor(src, "deleteFood")).toContain("takeBack(old, { removed: [entry] })");
    const update = defaultsFor(src, "updateFood");
    expect(update).toContain("return { before };");
    expect(update).toContain("takeBack(old, { replaced: [ctx.before as LogEntry] })");
    // The take-back runs before onSettled's refetch, so the screen moves back even when the refetch fails too.
    for (const name of ["addFood", "updateFood", "deleteFood", "addWater", "deleteWater"]) {
      const block = defaultsFor(src, name);
      expect(block.indexOf("onError")).toBeGreaterThan(block.indexOf("onMutate"));
      expect(block.indexOf("onError")).toBeLessThan(block.indexOf("onSettled"));
    }
    expect(read("app/log/food.tsx")).toContain("actions.logFood([entry], [],");
  });

  test("every Fuel write says its own error through saveOrSay, never through mutate's own onError", () => {
    const src = read("data/fuel.ts");
    const actions = src.slice(src.indexOf("export function useFuelActions"));
    expect(actions).not.toContain(".mutate(");
    expect(actions).not.toContain("failed(");
    // add, edit and remove food (quick add is add food), add and remove water, each with its Undo.
    for (const call of [
      "saveOrSay(addFood.mutateAsync, { uid, entries, ownFoods }, say(",
      "saveOrSay(updateFood.mutateAsync, { uid, entry }, say(",
      "saveOrSay(deleteFood.mutateAsync, { uid, entry }, say(",
      "saveOrSay(addWaterM.mutateAsync, { uid, row }, say(",
      "saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(",
    ])
      expect(actions).toContain(call);
    // The write starts before its "logged" or "added" toast, so a failure (always later) replaces that toast.
    for (const [save, said] of [
      ["saveOrSay(addFood.mutateAsync, { uid, entries, ownFoods }", "toast(logged,"],
      ["saveOrSay(addWaterM.mutateAsync, { uid, row }, say(t(\"screens:data.fuel.addWater\"", "screens:data.fuel.addedWater"],
      ["saveOrSay(deleteFood.mutateAsync, { uid, entry }, say(t(\"screens:data.fuel.removeThat\"", "screens:data.fuel.removedFromFuel"],
      ["saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t(\"screens:data.fuel.removeThat\"", "screens:data.fuel.removedWater"],
    ])
      expect(actions.indexOf(save)).toBeLessThan(actions.indexOf(said));
    // Quick add closes its sheet straight after saving.
    expect(read("app/log/food.tsx")).toMatch(/actions\.logFood\(\[entry\], \[\],[^\n]*\n\s*router\.dismissAll\(\);/);
  });

  test("a failed save is said after its screen has gone, and the error replaces the logged toast", async () => {
    const { MutationObserver, QueryClient } = await import("@tanstack/react-query");
    const { saveOrSay } = await import("../src/lib/save-or-say");
    const client = new QueryClient();
    client.setMutationDefaults(["fuel", "add-food"], { mutationFn: () => Promise.reject(new Error("gateway down")) });
    const toasts: string[] = [];
    const toast = (m: string) => toasts.push(m);

    // What main did: onError passed to mutate() on the sheet's observer, then the sheet closed.
    const before = new MutationObserver(client, { mutationKey: ["fuel", "add-food"] });
    const unsubscribeBefore = before.subscribe(() => {});
    void before.mutate({ entry: 1 }, { onError: () => toast("Could not save that. Try again.") }).catch(() => {});
    toast("Quick add logged to Breakfast");
    unsubscribeBefore();
    await new Promise((r) => setTimeout(r, 20));
    expect(toasts.at(-1)).toBe("Quick add logged to Breakfast");

    // Now: saveOrSay on the same kind of observer, closed the same way.
    toasts.length = 0;
    const after = new MutationObserver(client, { mutationKey: ["fuel", "add-food"] });
    const unsubscribeAfter = after.subscribe(() => {});
    saveOrSay((v: { entry: number }) => after.mutate(v), { entry: 1 }, () => toast("Could not save that. Try again."));
    toast("Quick add logged to Breakfast");
    unsubscribeAfter();
    await new Promise((r) => setTimeout(r, 20));
    expect(toasts).toEqual(["Quick add logged to Breakfast", "Could not save that. Try again."]);
  });

  test("a save that works says nothing more", async () => {
    const { saveOrSay } = await import("../src/lib/save-or-say");
    let said = 0;
    saveOrSay(() => Promise.resolve("saved"), {}, () => said++);
    await new Promise((r) => setTimeout(r, 5));
    expect(said).toBe(0);
  });

  test("the logger's heading and the finish screen's Sets figure come from core", () => {
    const src = read("app/logger/index.tsx");
    expect(src).toContain('<Text variant="heading">{liveExerciseTitle(e)}</Text>');
    expect(src).toContain("finishSetsValue(entry, { done: summary.sets, planned: credit.planned, plannedBlocks: summary.plannedBlocks })");
  });
});
