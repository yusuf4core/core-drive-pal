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

// Third-pass review, 22 December 2026: no gap the member's own kit could fill.
describe("plan gaps the member's kit can fill", () => {
  const ids = (a) => buildEnginePlan({ ...defaultPlanAnswers(), ...a }, { today: "2026-12-14", startDate: "2026-12-14" })
    .programme.days.flatMap((d) => d.exercises.map((e) => e.id));
  test("one full-body day a week in a gym has a vertical pull", () => {
    for (const goal of ["perform", "lean", "maintain"]) for (const age of [30, 17]) {
      const week = ids({ goal, days: 2, equipment: "gym", experience: "intermediate", age });
      expect(week.some((id) => ["lat-pulldown", "neutral-grip-pull-up", "chin-up", "neutral-pullup"].includes(id))).toBe(true);
    }
  });
  test("one full-body day a week in a gym keeps a row and a vertical pull when the barbell row and pulldown are held back", async () => {
    const { NOT_IN_PLANS_OR_SWAPS, exerciseById } = await import("../src/exercises.ts");
    const held = ["barbell-row", "lat-pulldown"];
    held.forEach((id) => NOT_IN_PLANS_OR_SWAPS.add(id));
    try {
      for (const goal of ["perform", "lean", "maintain"]) for (const age of [30, 17]) {
        const poses = ids({ goal, days: 2, equipment: "gym", experience: "intermediate", age }).map((id) => exerciseById(id)?.pose);
        expect(poses).toContain("row");
        expect(poses.some((p) => p === "pulldown" || p === "pullup")).toBe(true);
      }
    } finally {
      held.forEach((id) => NOT_IN_PLANS_OR_SWAPS.delete(id));
    }
  });
  test("a bodyweight plan with a band rows every week, and never uses a door", () => {
    for (const goal of ["build", "perform", "lose", "maintain"]) for (const days of [2, 3, 4, 5]) {
      const week = ids({ goal, days, equipment: "bodyweight", bands: true, experience: "intermediate", age: 30 });
      expect(week).toContain("band-row");
      expect(week.some((id) => /door|band-pulldown/.test(id))).toBe(false);
    }
  });
  test("without a band, a bodyweight plan uses no band exercises", () => {
    for (const days of [2, 3, 4]) {
      const week = ids({ goal: "build", days, equipment: "bodyweight", experience: "intermediate", age: 30 });
      expect(week.some((id) => id.startsWith("band-"))).toBe(false);
    }
  });
});

describe("the resistance band answer", () => {
  test("is saved with the plan's answers and read back", async () => {
    const { engineAnswersToSave, savedEngineAnswers, defaultOnboardingAnswers } = await import("../src/onboarding-flow.ts");
    const a = { ...defaultOnboardingAnswers(), equipment: "bodyweight", bands: true };
    expect(savedEngineAnswers(JSON.parse(JSON.stringify(engineAnswersToSave(a)))).bands).toBe(true);
    expect(savedEngineAnswers({}).bands).toBeUndefined();
    expect(defaultOnboardingAnswers().bands).toBe(false);
  });
});
