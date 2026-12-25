// Follow-ups 21: the water quick adds say which is a glass and which a bottle, and Train's plan line counts the same
// sessions as This week. The app's side is in apps/mobile/tests/follow-ups-21.test.ts.
import { describe, expect, it } from "bun:test";
import { WATER_QUICK_ADDS, WATER_QUICK_ML, waterQuickLabel } from "../src/fuel.ts";
import { formatLiquid } from "../src/units.ts";
import { spokenWater } from "../src/water-units.ts";
import { planDays, planReasoning, trainWeek } from "../src/train.ts";
import { demoJakePlan } from "../src/training-plan.ts";
import { bigChange } from "../src/adaptive-training.ts";

describe("water quick adds name a glass and a bottle", () => {
  it("are a 250 ml glass and a 500 ml bottle", () => {
    expect(WATER_QUICK_ADDS).toEqual([{ ml: 250, kind: "glass" }, { ml: 500, kind: "bottle" }]);
    expect(WATER_QUICK_ADDS.map((q) => q.ml)).toEqual([...WATER_QUICK_ML]);
  });

  it("read the same way in ml and in fl oz", () => {
    const words = (unit) => WATER_QUICK_ADDS.map((q) => waterQuickLabel(q.kind, formatLiquid(q.ml, unit), spokenWater(q.ml, unit)));
    // The word above the amount, so the row is no wider than “+250 ml” and “+500 ml” were.
    expect(words("ml")).toEqual([
      { label: "Glass\n+250 ml", spoken: "Add a glass of water, 250 millilitres" },
      { label: "Bottle\n+500 ml", spoken: "Add a bottle of water, 500 millilitres" },
    ]);
    expect(words("fl-oz")).toEqual([
      { label: "Glass\n+8 fl oz", spoken: "Add a glass of water, 8 fluid ounces" },
      { label: "Bottle\n+17 fl oz", spoken: "Add a bottle of water, 17 fluid ounces" },
    ]);
  });
});

describe("the plan's days say which are strength and which cardio", () => {
  it("a 4-day plan with a cardio day added says 4 strength, 1 cardio", () => {
    const why = planReasoning(demoJakePlan(), { age: 32 });
    expect(why.days).toMatch(/^5 days a week, about \d+ min a session\. 4 strength, 1 cardio\.$/);
  });

  it("a strength-only plan reads as before", () => {
    const plan = demoJakePlan();
    const strength = { ...plan, days: plan.days.filter((d) => d.id !== "demo-easy-run") };
    expect(planReasoning(strength, { age: 32 }).days).toMatch(/^4 days a week, about \d+ min a session\.$/);
  });
});

describe("in the week a plan begins, This week says the count is since then", () => {
  it("a plan begun on Wednesday counts what was left", () => {
    const plan = demoJakePlan();
    const wed = new Date(2027, 0, 6, 9);
    const week = trainWeek({ id: "p", days: plan.days }, [], wed, wed.toISOString());
    expect(week.total).toBeLessThan(plan.days.length);
    expect(week.label).toBe(`0 of ${week.total} done since your plan began`);
  });

  it("from the next week it is the plain count", () => {
    const plan = demoJakePlan();
    const week = trainWeek({ id: "p", days: plan.days }, [], new Date(2027, 0, 11, 9), new Date(2027, 0, 6, 9).toISOString());
    expect(week.label).toBe("0 of 5 done");
  });
});

describe("the fewer days card counts the plan's days and never suggests the member's own number", () => {
  const TODAY = "2026-12-21"; // a Monday
  const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
  const entry = (date) => ({ id: date, date, week: 1, programmeId: "p", dayId: "d", title: "Session", exercises: [] });
  const weeks = (perWeek) => [1, 2, 3].flatMap((w) => Array.from({ length: perWeek }, (_, i) => entry(back(7 * w - i))));
  const since = back(60);

  it("4 strength days kept, cardio skipped: no card to switch to the 4 days already chosen", () => {
    expect(bigChange({ today: TODAY, planDays: 5, trainingDays: 4, history: weeks(4), since })).toBeNull();
  });

  it("3 days a week on that plan: the card says 5 days and suggests 3", () => {
    const c = bigChange({ today: TODAY, planDays: 5, trainingDays: 4, history: weeks(3), since });
    expect(c).toMatchObject({ kind: "fewer-days", from: 5, to: 3 });
    expect(c.reason).toStartWith("Your plan has 5 days a week.");
  });

  it("without the chosen days it works as before", () => {
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(4), since })).toMatchObject({ to: 4 });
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
