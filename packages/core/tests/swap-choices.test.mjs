import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { ALL_EQUIPMENT, EXERCISES } from "../src/exercises.ts";
import { alternativesFor, isForLaunch } from "../src/exercise-sheet.ts";
import { swapChoices, withoutUnitTests } from "../src/swap-choices.ts";
import { swapAlternatives } from "../src/workout-session.ts";

const all = ["machine", "barbell", "dumbbell", "cable", "bodyweight", "kettlebell", "band"];

describe("swap choices", () => {
  it("never swaps an everyday exercise for one counted in metres, calories or rounds", () => {
    // Seen on a device: the machine hack squat offered "Benchmark: ten-minute row" and "Benchmark: five-minute bike".
    expect(swapAlternatives("hack-squat", all, 50).some((e) => e.id === "bench-row-10" || e.id === "bench-bike-5")).toBe(true);
    const hack = swapChoices("hack-squat", all, 50);
    expect(hack.length).toBeGreaterThan(1);
    expect(hack.some((e) => e.id === "bench-row-10" || e.id === "bench-bike-5")).toBe(false);
    for (const ex of EXERCISES.filter((e) => !e.unit)) {
      expect([ex.id, swapChoices(ex.id, all, 50).filter((e) => e.unit).map((e) => e.id)]).toEqual([ex.id, []]);
    }
  });

  it("a distance or calorie test keeps every option it had, in order", () => {
    expect(swapChoices("row-distance", all, 50).length).toBeGreaterThan(0);
    for (const ex of EXERCISES.filter((e) => e.unit)) {
      expect(swapChoices(ex.id, all, 50).map((e) => e.id)).toEqual(swapAlternatives(ex.id, all, 50).map((e) => e.id));
    }
  });

  it("keeps Swap's order and cuts to 8 by default, after the tests are taken out", () => {
    for (const ex of EXERCISES) {
      const full = swapAlternatives(ex.id, all, Number.MAX_SAFE_INTEGER);
      const kept = withoutUnitTests(ex.id, full);
      expect(kept.every((e, i) => i === 0 || full.indexOf(kept[i - 1]) < full.indexOf(e))).toBe(true);
      expect(swapChoices(ex.id, all).map((e) => e.id)).toEqual(kept.slice(0, 8).map((e) => e.id));
    }
    expect(withoutUnitTests("not-an-exercise", [])).toEqual([]);
  });

  it("the Swap screen and the exercise sheet offer the same list", () => {
    for (const ex of EXERCISES.filter((e) => isForLaunch(e.id))) {
      for (const owned of [ALL_EQUIPMENT, ["dumbbell", "bodyweight"], ["barbell"]]) {
        const swapScreen = swapChoices(ex.id, owned).map((e) => e.id);
        const sheet = alternativesFor(ex.id, owned).map((a) => a.id);
        // The sheet also leaves out not-for-launch exercises; otherwise the two lists are the same.
        if (swapScreen.every(isForLaunch)) expect([ex.id, sheet]).toEqual([ex.id, swapScreen]);
        else expect([ex.id, sheet]).toEqual([ex.id, swapChoices(ex.id, owned, Number.MAX_SAFE_INTEGER).map((e) => e.id).filter(isForLaunch).slice(0, 8)]);
      }
    }
    const screen = readFileSync(new URL("../../../apps/mobile/src/app/logger/swap.tsx", import.meta.url), "utf8");
    expect(screen).toContain("swapChoices(ex.exerciseId, ctx.equipment)");
    expect(screen).not.toContain("swapAlternatives");
  });
});
