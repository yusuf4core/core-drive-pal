// Plan answers: a goal or days a week picked there answers the question skipped in onboarding, as Getting started
// does (answerStep), so the rebuild uses it and is no longer the Starter plan (code review, round 3; found on main).
import { describe, expect, test } from "bun:test";
import { defaultOnboardingAnswers, isStarterPlan, planAnswersChange, profileGoalOf, rebuiltPlanName } from "../src/onboarding-flow.ts";
import { planRebuiltLine } from "../src/train.ts";

const saved = (patch) => ({ ...defaultOnboardingAnswers(), event: null, ...patch });
const rebuilt = (s, edit) => {
  const used = { ...s, ...planAnswersChange(s, edit) };
  return { used, line: planRebuiltLine({ name: rebuiltPlanName(used, profileGoalOf({ goal: used.goal, age: 30 })), days: used.trainingDays, goalChanged: true }) };
};

describe("planAnswersChange", () => {
  test("a goal picked after a skipped goal: off the skipped list, not the Starter plan, and the toast names the goal", () => {
    const s = saved({ goal: "maintain", trainingDays: 4, skipped: ["goal", "lifts"] });
    expect(isStarterPlan(s)).toBe(true);
    const { used, line } = rebuilt(s, { goal: "build" });
    expect(used.skipped).toEqual(["lifts"]);
    expect(isStarterPlan(used)).toBe(false);
    expect(line).toBe("Plan and food targets rebuilt: Build muscle, 4 days a week.");
  });

  test("days picked after skipped days: likewise", () => {
    const s = saved({ goal: "lose", trainingDays: 3, skipped: ["training"] });
    const { used, line } = rebuilt(s, { trainingDays: 5 });
    expect(used.skipped).toEqual([]);
    expect(isStarterPlan(used)).toBe(false);
    expect(line).toBe("Plan and food targets rebuilt: Lose fat, 5 days a week.");
  });

  test("both skipped, both picked: both come off", () => {
    const s = saved({ goal: "maintain", trainingDays: 3, skipped: ["goal", "training", "cardio"] });
    expect(planAnswersChange(s, { goal: "perform", trainingDays: 4 })).toEqual({ goal: "perform", trainingDays: 4, skipped: ["cardio"] });
  });

  test("only the goal picked with days still skipped: still the Starter plan, as the rebuild makes it", () => {
    const s = saved({ goal: "maintain", trainingDays: 3, skipped: ["goal", "training"] });
    const { used, line } = rebuilt(s, { goal: "build" });
    expect(used.skipped).toEqual(["training"]);
    expect(line).toBe("Plan and food targets rebuilt: Starter plan, 3 days a week.");
  });

  test("nothing skipped, or another answer changed: the change as it was", () => {
    const edit = { goal: "build" };
    expect(planAnswersChange(saved({ skipped: [] }), edit)).toBe(edit);
    const equipment = { equipment: "dumbbells" };
    expect(planAnswersChange(saved({ skipped: ["goal"] }), equipment)).toBe(equipment);
  });
});
