import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { ALL_EQUIPMENT, EXERCISES } from "../src/exercises.ts";
import { alternativesFor, isForLaunch } from "../src/exercise-sheet.ts";
import { swapChoices, withoutUnitTests } from "../src/swap-choices.ts";
import { equipmentForPreference } from "../src/train.ts";
import { swapAlternatives } from "../src/workout-session.ts";

// The equipment a member can have: everything, the plan's three choices, barbell only and none.
const KITS = [[...ALL_EQUIPMENT], equipmentForPreference("gym"), equipmentForPreference("dumbbells"), equipmentForPreference("bodyweight"), ["barbell"], []];
const ids = (list) => list.map((e) => e.id);
const filtered = (ex) => ex.type !== "cardio" && !ex.unit;

describe("swap choices", () => {
  it("the machine hack squat no longer offers the two Benchmark rows (seen on a device)", () => {
    const all = equipmentForPreference("gym");
    expect(ids(swapAlternatives("hack-squat", all, 50))).toContain("bench-row-10");
    const hack = ids(swapChoices("hack-squat", all, 50));
    expect(hack.length).toBeGreaterThan(1);
    expect(hack).not.toContain("bench-row-10");
    expect(hack).not.toContain("bench-bike-5");
  });

  it("a cardio exercise keeps main's list exactly, with every kit", () => {
    const cardio = EXERCISES.filter((e) => e.type === "cardio");
    expect(cardio.length).toBeGreaterThan(10);
    for (const ex of cardio) for (const kit of KITS) {
      expect([ex.id, ids(swapChoices(ex.id, kit))]).toEqual([ex.id, ids(swapAlternatives(ex.id, kit))]);
    }
    // A too-wide rule once cut these: the rowing machine still offers a row by distance, calories or minutes.
    expect(swapChoices("rowing-erg", ["barbell"]).some((e) => e.unit)).toBe(true);
  });

  it("a strength exercise is offered no measured test, and keeps everything else main offered, in main's order", () => {
    for (const ex of EXERCISES.filter((e) => e.type !== "cardio")) for (const kit of KITS) {
      const main = swapAlternatives(ex.id, kit, Number.MAX_SAFE_INTEGER);
      const got = swapChoices(ex.id, kit);
      const expected = filtered(ex) ? main.filter((e) => !e.unit) : main;
      expect([ex.id, ids(got)]).toEqual([ex.id, ids(expected.slice(0, 8))]);
      if (filtered(ex)) expect([ex.id, ids(got.filter((e) => e.unit))]).toEqual([ex.id, []]);
    }
  });

  it("no list goes from some to none", () => {
    for (const ex of EXERCISES) for (const kit of KITS) {
      if (swapAlternatives(ex.id, kit).length > 0) expect([ex.id, swapChoices(ex.id, kit).length > 0]).toEqual([ex.id, true]);
    }
    expect(withoutUnitTests("not-an-exercise", [])).toEqual([]);
  });

  it("the Swap screen and the exercise sheet offer the same list", () => {
    for (const ex of EXERCISES.filter((e) => isForLaunch(e.id))) for (const kit of KITS) {
      const sheet = ids(alternativesFor(ex.id, kit));
      // The sheet also leaves out not-for-launch exercises; otherwise the two lists are the same.
      expect([ex.id, sheet]).toEqual([ex.id, ids(swapChoices(ex.id, kit, Number.MAX_SAFE_INTEGER)).filter(isForLaunch).slice(0, 8)]);
      const screen = ids(swapChoices(ex.id, kit));
      if (screen.every(isForLaunch)) expect([ex.id, sheet]).toEqual([ex.id, screen]);
    }
    const screen = readFileSync(new URL("../../../apps/mobile/src/app/logger/swap.tsx", import.meta.url), "utf8");
    expect(screen).toContain("swapChoices(ex.exerciseId, ctx.equipment)");
    expect(screen).not.toContain("swapAlternatives");
  });
});
