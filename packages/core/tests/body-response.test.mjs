import { describe, expect, test } from "bun:test";
import { adaptCalories, ADAPT_MAX_TOTAL, BODY_RESPONSES, bodyResponseShare, SAFE_MIN_KCAL, weightTrend } from "../src/body-response.ts";
import { dayNumber } from "../src/days.ts";
import { computeTargets, JAKE_PROFILE } from "../src/goals.ts";
import { buildOnboardingResult, defaultOnboardingAnswers } from "../src/onboarding-flow.ts";
import { generateTrainingPlan } from "../src/training-plan.ts";
import { userProfileFromRow } from "../src/game-replay.ts";
import { mealIdeas } from "../src/meal-ideas.ts";
import { nutrientsForItem } from "../src/foods.ts";

const TODAY = "2026-12-20";
const date = (back) => new Date((dayNumber(TODAY) - back) * 864e5).toISOString().slice(0, 10);
/** Weigh-ins every 2 days for 14 days, moving by kg a week. */
const scales = (perWeek, kg = 80, backs = [14, 12, 10, 8, 6, 4, 2, 0]) => backs.map((b) => ({ date: date(b), kg: kg - (b / 7) * perWeek }));
const adapt = (o = {}) => adaptCalories({ weighIns: scales(0), changes: [], goal: "build", sex: "male", age: 30, kcal: 2800, today: TODAY, ...o });

describe("how your body responds", () => {
  const kcal = (bodyResponse, goal, o = {}, age = 32) => computeTargets({ ...JAKE_PROFILE, goal, bodyResponse, ...o }, age, true).kcal;

  test("moves starting calories by 5%, only for the goal it matters to", () => {
    const near = (a, b) => expect(Math.abs(a - b)).toBeLessThanOrEqual(5);
    near(kcal("hard-gain", "build"), kcal(null, "build") * 1.05);
    near(kcal("easy-gain", "lean"), kcal(null, "lean") * 0.95);
    for (const { id } of BODY_RESPONSES) for (const goal of ["build", "lean", "perform", "maintain"]) {
      if ((id === "hard-gain" && goal === "build") || (id === "easy-gain" && goal === "lean")) continue;
      expect([id, goal, kcal(id, goal)]).toEqual([id, goal, kcal(undefined, goal)]);
    }
  });

  test("changes calories and what makes them up, never protein or water", () => {
    const [a, b] = [null, "hard-gain"].map((bodyResponse) => computeTargets({ ...JAKE_PROFILE, bodyResponse }, 32, true));
    expect([b.protein, b.waterMl]).toEqual([a.protein, a.waterMl]);
    expect(b.carbs).toBeGreaterThan(a.carbs);
  });

  test("never takes calories below the safe minimum, and never down for under 18s", () => {
    const small = { sex: "female", weightKg: 45, heightCm: 150, activity: "sedentary" };
    expect(kcal("easy-gain", "lean", small, 60)).toBe(1200);
    expect(kcal("easy-gain", "lean", { ...small, kcalAdjust: -600 }, 60)).toBe(1200);
    expect(kcal(null, "lean", { kcalAdjust: -5000 })).toBe(SAFE_MIN_KCAL.male);
    expect(bodyResponseShare("easy-gain", "lean", 17)).toBe(0);
    expect(kcal("easy-gain", "lean", { kcalAdjust: -300 }, 17)).toBe(kcal(null, "lean", {}, 17));
    // Under 18s leaning out get what their body uses, not a deficit.
    expect(kcal(null, "lean", {}, 17)).toBeGreaterThan(kcal(null, "lean", {}, 18) + 300);
  });

  test("shows in the onboarding targets, is skippable, and never changes the plan", () => {
    const answers = { ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "2000" }, goal: "build", experience: "intermediate", equipment: "gym", sex: "male", heightCm: "182", weightKg: "84" };
    const now = new Date(2026, 11, 9);
    const none = buildOnboardingResult(answers, now);
    const hard = buildOnboardingResult({ ...answers, bodyResponse: "hard-gain" }, now);
    expect(hard.targets.kcal).toBeGreaterThan(none.targets.kcal);
    expect(hard.plan).toEqual(none.plan);
    expect(generateTrainingPlan.length).toBe(1);
  });

  test("is read from the saved profile with what weigh-ins have changed", () => {
    expect(userProfileFromRow({ body_response: "easy-gain", kcal_adjust: -120 })).toMatchObject({ bodyResponse: "easy-gain", kcalAdjust: -120 });
    expect(userProfileFromRow({ body_response: "square" }).bodyResponse).toBeUndefined();
    expect(kcal(null, "build", { kcalAdjust: 120 })).toBe(kcal(null, "build") + 120);
  });
});

describe("calories that follow the scales", () => {
  test("wait for 14 days and 6 weigh-ins", () => {
    expect(adapt()).not.toBeNull();
    expect(adapt({ weighIns: scales(0, 80, [13, 12, 10, 8, 6, 4, 2, 0]) })).toBeNull();
    expect(adapt({ weighIns: scales(0, 80, [14, 11, 8, 5, 0]) })).toBeNull();
    expect(adapt({ weighIns: scales(0, 80, [14, 11, 8, 5, 2, 0]) })).not.toBeNull();
    // Six in one week, and a first one long ago, say nothing about the last two.
    expect(adapt({ weighIns: scales(0, 80, [40, 6, 5, 4, 3, 2, 1, 0]) })).toBeNull();
    expect(weightTrend([...scales(0), ...scales(0)], TODAY).kg).toBeCloseTo(80);
  });

  test("say when and why, in plain words", () => {
    expect(adapt()).toEqual({ date: TODAY, kcal: 140, message: "Your weight has held steady for 2 weeks, so we’ve raised your calories by 140 kcal." });
    expect(adapt({ weighIns: scales(0.8) }).message).toBe("Your weight has gone up for 2 weeks, so we’ve lowered your calories by 140 kcal.");
    expect(adapt({ goal: "lose", weighIns: scales(-1.2) }).message).toBe("Your weight has gone down for 2 weeks, so we’ve raised your calories by 140 kcal.");
    expect(adapt({ goal: "lose", weighIns: scales(-0.1) }).message).toStartWith("Your weight has gone down slowly for 2 weeks, so we’ve lowered");
  });

  test("leave a weight that is moving as the goal expects", () => {
    expect(adapt({ weighIns: scales(0.2) })).toBeNull();
    expect(adapt({ goal: "lose", weighIns: scales(-0.4) })).toBeNull();
    expect(adapt({ goal: "maintain" })).toBeNull();
    expect(adapt({ goal: "perform" })).toBeNull();
    // Recover better is at maintenance: a steady weight is right, and a falling one is raised back.
    expect(adapt({ goal: "lean" })).toBeNull();
    expect(adapt({ goal: "lean", weighIns: scales(-1.2) }).kcal).toBeGreaterThan(0);
  });

  test("change by at most 5% a week, and no more often", () => {
    for (const kcal of [1800, 2400, 3300]) expect(Math.abs(adapt({ kcal, weighIns: scales(-3) }).kcal)).toBeLessThanOrEqual(kcal * 0.05);
    expect(adapt({ changes: [{ date: date(6), kcal: 100 }] })).toBeNull();
    expect(adapt({ changes: [{ date: date(7), kcal: 100 }] })).not.toBeNull();
    expect(adapt({ changes: [{ date: date(30), kcal: ADAPT_MAX_TOTAL - 50 }] }).kcal).toBe(50);
    expect(adapt({ changes: [{ date: date(30), kcal: ADAPT_MAX_TOTAL }] })).toBeNull();
  });

  test("never go below the safe minimum, and never down for under 18s", () => {
    const gaining = { goal: "lose", weighIns: scales(0.5) };
    expect(adapt({ ...gaining, kcal: 1550 }).kcal).toBe(-50);
    expect(adapt({ ...gaining, kcal: 1500 })).toBeNull();
    expect(adapt({ ...gaining, kcal: 1400 })).toBeNull();
    expect(adapt({ ...gaining, sex: "female", kcal: 1260 }).kcal).toBe(-60);
    expect(adapt({ ...gaining, age: 17 })).toBeNull();
    expect(adapt({ goal: "lose", weighIns: scales(-0.8), age: 17 }).kcal).toBeGreaterThan(0);
  });
});

describe("meal ideas", () => {
  const mean = (r, f) => mealIdeas(r, "omnivore").foods.reduce((n, x) => n + f(nutrientsForItem(x, "serving", 1)), 0) / 6;
  test("lean higher in calories, or higher in protein and filling", () => {
    expect(mean("hard-gain", (n) => n.kcal)).toBeGreaterThan(mean("between", (n) => n.kcal));
    const share = (n) => (n.protein * 4) / n.kcal;
    expect(mean("easy-gain", share)).toBeGreaterThan(mean("hard-gain", share));
    expect(mean("easy-gain", (n) => n.kcal)).toBeLessThan(mean("hard-gain", (n) => n.kcal));
  });
  test("suit the diet", () => {
    for (const r of ["hard-gain", "easy-gain", null]) {
      for (const diet of ["omnivore", "pescatarian", "vegetarian", "vegan", "halal"]) expect(mealIdeas(r, diet).foods.length).toBeGreaterThanOrEqual(4);
      expect(mealIdeas(r, "vegan", 99).foods.map((f) => f.name).join()).not.toMatch(/chicken|beef|salmon|tuna|egg|yogurt|cheese|porridge/i);
      expect(mealIdeas(r, "halal", 99).foods.map((f) => f.name).join()).not.toMatch(/chicken|beef|bacon|steak/i);
    }
  });
});
