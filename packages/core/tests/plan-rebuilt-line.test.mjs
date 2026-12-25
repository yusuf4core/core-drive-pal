// Plan answers' toast says what the plan is now (end-of-day run, 25 December: it said the plan was rebuilt but not
// what changed). Figures come from what the rebuild returned; nothing is worked out for it.
import { describe, expect, test } from "bun:test";
import { planRebuiltLine, planRebuiltToast } from "../src/train.ts";

describe("planRebuiltLine", () => {
  test("a new goal: the plan and food targets, the goal and the days", () => {
    expect(planRebuiltLine({ goal: "lose", days: 3, goalChanged: true })).toBe("Plan and food targets rebuilt: Lose fat, 3 days a week.");
    expect(planRebuiltLine({ goal: "build", days: 4, goalChanged: true })).toBe("Plan and food targets rebuilt: Build muscle, 4 days a week.");
  });
  test("the same goal: the plan only", () => {
    expect(planRebuiltLine({ goal: "maintain", days: 5, goalChanged: false })).toBe("Plan rebuilt: More energy, 5 days a week.");
    expect(planRebuiltLine({ goal: "maintain", days: 1, goalChanged: false })).toBe("Plan rebuilt: More energy, 1 day a week.");
  });
  test("one line, no em dash", () => {
    for (const goalChanged of [true, false]) {
      const line = planRebuiltLine({ goal: "perform", days: 2, goalChanged });
      expect(line).not.toContain("\n");
      expect(line).not.toContain("—");
    }
  });
  test("the step-by-step answers keep their own toast", () => {
    expect(planRebuiltToast(true)).toBe("Your plan and food targets are rebuilt from your answers.");
  });
});
