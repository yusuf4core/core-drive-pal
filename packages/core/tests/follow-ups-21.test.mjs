// Follow-ups 21: the water quick adds say which is a glass and which a bottle, and Train's plan line counts the same
// sessions as This week. The app's side is in apps/mobile/tests/follow-ups-21.test.ts.
import { describe, expect, it } from "bun:test";
import { WATER_QUICK_ADDS, WATER_QUICK_ML, waterQuickLabel } from "../src/fuel.ts";
import { formatLiquid } from "../src/units.ts";
import { spokenWater } from "../src/water-units.ts";
import { planDays, planReasoning, trainWeek } from "../src/train.ts";
import { DEFAULT_PLAN_PREFS, demoJakePlan, generateTrainingPlan } from "../src/training-plan.ts";
import { buildEnginePlan, CARDIO_CHOICES, defaultPlanAnswers, EVENT_IDS } from "../src/plan-engine.ts";
import { changeWeekStart, MONDAY_WEEK } from "../src/week-start.ts";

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

// Main's plan line counted daysPerWeek. This one counts the sessions. Where they are the same the line is unchanged.
// Since the fuel and body follow-ups, a plan with runs or rides says the figure is for its strength sessions (planDaysLine).
const mainShape = (count) => new RegExp(`^${count} days? a week(, about \\d+ min a (strength )?session)?\\.$`);

describe("where a plan's sessions equal its days a week, the plan line is what main showed", () => {
  const today = "2027-01-06";
  const check = (programme) => {
    expect(planDays(programme)).toBe(programme.daysPerWeek);
    expect(planReasoning(programme, { age: 30 }).days).toMatch(mainShape(programme.daysPerWeek));
  };

  it("every engine plan: each goal, 2 to 6 days, under and over 18, each level, kind of cardio and kit", () => {
    let n = 0;
    for (const goal of ["build", "perform", "maintain", "lean", "lose"])
      for (const days of [2, 3, 4, 5, 6])
        for (const age of [16, 30])
          for (const experience of ["beginner", "intermediate", "advanced"])
            for (const cardio of CARDIO_CHOICES)
              for (const equipment of ["gym", "home", "bodyweight"]) {
                check(buildEnginePlan({ ...defaultPlanAnswers(), goal, days, age, experience, cardio, equipment }, { today }).programme);
                n++;
              }
    expect(n).toBe(2700);
  }, 60_000);

  it("every event plan, 2 to 6 days, from 2 to 20 weeks out", () => {
    for (const id of EVENT_IDS)
      for (const days of [2, 3, 4, 5, 6])
        for (const weeksOut of [2, 6, 12, 20]) {
          const date = new Date(Date.parse(today) + weeksOut * 7 * 864e5).toISOString().slice(0, 10);
          check(buildEnginePlan({ ...defaultPlanAnswers(), goal: "event", event: { id, date, level: "finish" }, days }, { today }).programme);
        }
  });

  it("every gym plan from the older generator", () => {
    for (const goal of ["build", "perform", "maintain", "lean"])
      for (const days of [2, 3, 4, 5, 6])
        for (const age of [16, 30]) check(generateTrainingPlan({ days, goal, age, preferences: DEFAULT_PLAN_PREFS }));
  });
});

describe("where they differ, the plan line counts the sessions, as This week does", () => {
  it("a cardio day on top of a 4-day plan: 5 days a week, as This week says 0 of 5", () => {
    const plan = demoJakePlan();
    expect(plan.daysPerWeek).toBe(4);
    expect(plan.days.length).toBe(5);
    expect(planDays(plan)).toBe(5);
    expect(planReasoning(plan, { age: 32 }).days).toMatch(mainShape(5));
    const week = trainWeek({ id: "p", days: plan.days }, [], new Date(2027, 0, 4, 9), null);
    expect(week.label).toBe("0 of 5 done");
  });

  it("a saved day count left out of date by a weekly rebuild: the sessions on the plan", () => {
    const plan = demoJakePlan();
    expect(planReasoning({ ...plan, daysPerWeek: 3 }, { age: 32 }).days).toMatch(mainShape(5));
    const trimmed = { ...plan, daysPerWeek: 4, days: plan.days.slice(0, 2) };
    expect(planReasoning(trimmed, { age: 32 }).days).toMatch(mainShape(2));
  });

  it("a plan with no sessions yet keeps its own number", () => {
    expect(planDays({ daysPerWeek: 3, days: [] })).toBe(3);
  });

  it("never names cardio; with a run in the plan it says the figure is a strength session's (fuel and body follow-ups)", () => {
    expect(planReasoning(demoJakePlan(), { age: 32 }).days).not.toMatch(/cardio/);
    expect(planReasoning(demoJakePlan(), { age: 32 }).days).toMatch(/min a strength session\.$/);
  });
});

describe("“since your plan began” only in the week the plan began", () => {
  const plan = demoJakePlan();
  const prog = { id: "p", days: plan.days };

  it("a plan begun on Wednesday counts what was left", () => {
    const wed = new Date(2027, 0, 6, 9);
    const week = trainWeek(prog, [], wed, wed.toISOString());
    expect(week.total).toBeLessThan(plan.days.length);
    expect(week.label).toBe(`0 of ${week.total} done since your plan began`);
  });

  it("an ordinary later week never says it", () => {
    const began = new Date(2027, 0, 6, 9).toISOString();
    for (const day of [11, 13, 17, 20, 24]) {
      const week = trainWeek(prog, [], new Date(2027, 0, day, 9), began);
      expect(week.label).toBe("0 of 5 done");
    }
  });

  it("a switch to a Sunday start months into a plan does not say it", () => {
    // The plan began on 1 October 2026 and has a Sunday session. Week start changed to Sunday on Tuesday 12 January.
    const sunday = changeWeekStart(MONDAY_WEEK, "sunday", "2027-01-12");
    expect(sunday.weekStartSince).toBe("2027-01-12");
    const withSunday = { id: "p", days: plan.days.map((d) => (d.dayLabel === "Sat" ? { ...d, dayLabel: "Sun" } : d)) };
    const week = trainWeek(withSunday, [], new Date(2027, 0, 13, 9), new Date(2026, 9, 1, 9).toISOString(), sunday);
    // Last Sunday's session was in the old week, so it is left out: 4, not 5. That is not the plan beginning.
    expect(week.label).toBe("0 of 4 done");
  });
});
