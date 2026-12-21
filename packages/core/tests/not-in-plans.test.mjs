import { describe, expect, test } from "bun:test";
import { buildEnginePlan, defaultPlanAnswers } from "../src/plan-engine.ts";
import { EXERCISES, NOT_IN_PLANS_OR_SWAPS, exerciseById, inPlansAndSwaps, smartSwapAlternatives } from "../src/exercises.ts";
import { allowedPlanExercise } from "../src/training-plan.ts";
import { swapAlternatives } from "../src/workout-session.ts";

const today = "2026-12-21";
const OUT = ["door-frame-row", "table-row", "towel-door-row"];

describe("exercises kept out of plans and swaps", () => {
  test("the door frame, table and towel door rows are out, and still in the library", () => {
    expect([...NOT_IN_PLANS_OR_SWAPS].sort()).toEqual([...OUT].sort());
    for (const id of OUT) {
      expect(inPlansAndSwaps(id)).toBe(false);
      expect(exerciseById(id)).toBeTruthy();
    }
    for (const id of ["prone-ytw-raise", "prone-back-extension", "reverse-snow-angel"]) expect(inPlansAndSwaps(id)).toBe(true);
  });

  test("no plan offers them, for any kit, goal or day count", () => {
    for (const equipment of ["bodyweight", "dumbbells", "gym"]) {
      for (const goal of ["build", "perform", "maintain", "lose", "lean"]) {
        for (const days of [2, 3, 4, 5, 6]) {
          const p = buildEnginePlan({ ...defaultPlanAnswers(), age: 30, equipment, goal, days, experience: "beginner" }, { today });
          const ids = JSON.stringify(p);
          for (const id of OUT) expect(ids).not.toContain(`"${id}"`);
        }
      }
    }
  });

  test("plan rules refuse them", () => {
    const prefs = { split: "full", experience: "beginner", equipment: "bodyweight", injuries: [] };
    for (const id of OUT) expect(allowedPlanExercise(exerciseById(id), prefs, 30)).toBe(false);
  });

  test("swaps never offer them, from any row", () => {
    const rows = EXERCISES.filter((e) => e.movementPattern === "pull" || e.primaryMuscles.includes("upper_back"));
    expect(rows.length).toBeGreaterThan(5);
    for (const e of rows) {
      const ids = [...swapAlternatives(e.id, ["bodyweight", "dumbbell"], 30), ...smartSwapAlternatives(e.id, ["bodyweight"], 30)].map((x) => x.id);
      for (const id of OUT) expect(ids).not.toContain(id);
    }
  });

  test("every bodyweight plan with back work gets a floor back exercise", () => {
    const floor = ["prone-ytw-raise", "prone-back-extension", "reverse-snow-angel"];
    for (const goal of ["build", "perform", "maintain", "lose", "lean"]) {
      for (const days of [2, 3, 4, 5, 6]) {
        const p = buildEnginePlan({ ...defaultPlanAnswers(), age: 30, equipment: "bodyweight", goal, days, experience: "beginner" }, { today });
        const ids = JSON.stringify(p);
        expect(floor.some((id) => ids.includes(`"${id}"`))).toBe(true);
      }
    }
  });
});
