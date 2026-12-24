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

  test("the logger's heading and the finish screen's Sets figure come from core", () => {
    const src = read("app/logger/index.tsx");
    expect(src).toContain('<Text variant="heading">{liveExerciseTitle(e)}</Text>');
    expect(src).toContain("finishSetsValue(entry, { done: summary.sets, planned: credit.planned, plannedBlocks: summary.plannedBlocks })");
  });
});
