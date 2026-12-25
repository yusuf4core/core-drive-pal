// Plan answers' toast says what the plan is now (end-of-day run, 25 December: it said the plan was rebuilt but not
// what changed). Figures come from what the rebuild returned; nothing is worked out for it. It names the plan as the
// member chose it: an event by its generic name, a skipped goal or days as the Starter plan (code review, round 2).
import { describe, expect, test } from "bun:test";
import { planRebuiltLine, planRebuiltToast } from "../src/train.ts";
import { defaultOnboardingAnswers, profileGoalOf, rebuiltPlanName } from "../src/onboarding-flow.ts";
import { EVENT_IDS, EVENTS } from "../src/plan-engine.ts";

const answers = (patch) => ({ ...defaultOnboardingAnswers(), skipped: [], event: null, ...patch });
const lineFor = (a, age, days, goalChanged = false) =>
  planRebuiltLine({ name: rebuiltPlanName(a, profileGoalOf({ goal: a.goal, age })), days, goalChanged });

describe("planRebuiltLine", () => {
  test("every goal, named as the list names it", () => {
    expect(lineFor(answers({ goal: "build" }), 30, 4, true)).toBe("Plan and food targets rebuilt: Build muscle, 4 days a week.");
    expect(lineFor(answers({ goal: "perform" }), 30, 4)).toBe("Plan rebuilt: Get fitter for sport, 4 days a week.");
    expect(lineFor(answers({ goal: "maintain" }), 30, 5)).toBe("Plan rebuilt: More energy, 5 days a week.");
    expect(lineFor(answers({ goal: "lean" }), 30, 3)).toBe("Plan rebuilt: Recover better, 3 days a week.");
    expect(lineFor(answers({ goal: "lose" }), 30, 3, true)).toBe("Plan and food targets rebuilt: Lose fat, 3 days a week.");
  });

  test("an event: its generic name, not the Get fitter for sport the profile keeps", () => {
    const a = answers({ goal: "event", event: { id: "half-marathon", date: { d: 1, m: 6, y: 2027 }, level: {} } });
    expect(profileGoalOf({ goal: "event", age: 30 })).toBe("perform");
    expect(lineFor(a, 30, 4)).toBe("Plan rebuilt: Half marathon, 4 days a week.");
    for (const id of EVENT_IDS) {
      const line = lineFor(answers({ goal: "event", event: { id, date: { d: 1, m: 6, y: 2027 }, level: {} } }), 30, 3);
      expect(line).toBe(`Plan rebuilt: ${EVENTS[id].name}, 3 days a week.`);
      expect(line).not.toContain("Get fitter for sport");
    }
  });

  test("a skipped goal or days: the Starter plan", () => {
    expect(lineFor(answers({ goal: null }), 30, 3)).toBe("Plan rebuilt: Starter plan, 3 days a week.");
    expect(lineFor(answers({ goal: "maintain", skipped: ["goal"] }), 30, 3)).toBe("Plan rebuilt: Starter plan, 3 days a week.");
    expect(lineFor(answers({ goal: "build", skipped: ["training"] }), 30, 3)).toBe("Plan rebuilt: Starter plan, 3 days a week.");
  });

  test("an under 18 with Lose fat saved: More energy, as the profile keeps it and the list ticks it", () => {
    expect(lineFor(answers({ goal: "lose" }), 16, 3, true)).toBe("Plan and food targets rebuilt: More energy, 3 days a week.");
    expect(lineFor(answers({ goal: "build" }), 16, 3)).toBe("Plan rebuilt: Build muscle, 3 days a week.");
  });

  test("one day reads singular", () => {
    expect(planRebuiltLine({ name: "More energy", days: 1, goalChanged: false })).toBe("Plan rebuilt: More energy, 1 day a week.");
  });

  test("one line, no em dash", () => {
    for (const goalChanged of [true, false]) {
      const line = planRebuiltLine({ name: "Get fitter for sport", days: 2, goalChanged });
      expect(line).not.toContain("\n");
      expect(line).not.toContain("—");
    }
  });

  test("the step-by-step answers keep their own toast", () => {
    expect(planRebuiltToast(true)).toBe("Your plan and food targets are rebuilt from your answers.");
  });
});
