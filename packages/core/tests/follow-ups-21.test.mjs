// Follow-ups 21: the water quick adds say which is a glass and which a bottle, and Train's plan line counts the same
// sessions as This week. The app's side is in apps/mobile/tests/follow-ups-21.test.ts.
import { describe, expect, it } from "bun:test";
import { WATER_QUICK_ADDS, WATER_QUICK_ML, waterQuickLabel } from "../src/fuel.ts";
import { formatLiquid } from "../src/units.ts";
import { spokenWater } from "../src/water-units.ts";
import { planDays, planReasoning, trainWeek } from "../src/train.ts";
import { demoJakePlan } from "../src/training-plan.ts";

describe("water quick adds name a glass and a bottle", () => {
  it("are a 250 ml glass and a 500 ml bottle", () => {
    expect(WATER_QUICK_ADDS).toEqual([{ ml: 250, kind: "glass" }, { ml: 500, kind: "bottle" }]);
    expect(WATER_QUICK_ADDS.map((q) => q.ml)).toEqual([...WATER_QUICK_ML]);
  });

  it("read the same way in ml and in fl oz", () => {
    const words = (unit) => WATER_QUICK_ADDS.map((q) => waterQuickLabel(q.kind, formatLiquid(q.ml, unit), spokenWater(q.ml, unit)));
    expect(words("ml")).toEqual([
      { label: "+250 ml glass", spoken: "Add a glass of water, 250 millilitres" },
      { label: "+500 ml bottle", spoken: "Add a bottle of water, 500 millilitres" },
    ]);
    expect(words("fl-oz")).toEqual([
      { label: "+8 fl oz glass", spoken: "Add a glass of water, 8 fluid ounces" },
      { label: "+17 fl oz bottle", spoken: "Add a bottle of water, 17 fluid ounces" },
    ]);
  });
});

describe("Train's plan line and This week count the same sessions", () => {
  it("a 4-day plan with a cardio day added says 5 days a week, as This week says 0 of 5", () => {
    const plan = demoJakePlan();
    expect(plan.daysPerWeek).toBe(4);
    expect(plan.days.length).toBe(5);
    expect(planDays(plan)).toBe(5);
    const why = planReasoning(plan, { age: 32 });
    expect(why.days).toMatch(/^5 days a week/);
    const week = trainWeek({ id: "p", days: plan.days }, [], new Date(2027, 0, 4, 9), null);
    expect(week.label).toBe("0 of 5 done");
  });

  it("a plan whose kept day count is out of date says what is on it", () => {
    const plan = demoJakePlan();
    expect(planReasoning({ ...plan, daysPerWeek: 3 }, { age: 32 }).days).toMatch(/^5 days a week/);
  });

  it("a plan with no sessions yet keeps its own number", () => {
    expect(planDays({ daysPerWeek: 3, days: [] })).toBe(3);
  });
});
