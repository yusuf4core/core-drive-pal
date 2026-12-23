// The diet setting (X10 stage 1): the five choices, “Not set”, and what each reader of the diet does with every value.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { DIET_IDS, dietChoices, dietFooter, dietRowValue, effectiveDiet, savedDiet, shouldSaveDiet } from "../src/diet.ts";
import { computeTargets, DIETS, JAKE_PROFILE } from "../src/goals.ts";
import { DIET_TAKES, IDEAS, mealIdeas } from "../src/meal-ideas.ts";
import { replayGame, replayInputFromRows, userProfileFromRow } from "../src/game-replay.ts";
import { coachContext } from "../src/coach-prompt.ts";

const RESPONSES = ["hard-gain", "easy-gain", "between", "not-sure", null, undefined];
const MEAT = /chicken|beef|sirloin|steak|bacon|ham|pork|lamb|mince|turkey/i;
const FISH = /salmon|tuna|cod|fish|prawn|mackerel/i;
const ANIMAL = /egg|yog|cheese|milk|porridge|whey|butter|honey/i;
const words = JSON.parse(readFileSync(new URL("../languages/en-GB/diet.json", import.meta.url), "utf8"));
const allWords = JSON.stringify(words);

describe("the choices", () => {
  test("are the five diets the database takes, in the same order as DIETS", () => {
    expect(DIET_IDS).toEqual(["omnivore", "pescatarian", "vegetarian", "vegan", "halal"]);
    expect(dietChoices().map((d) => d.id)).toEqual(DIETS.map((d) => d.id));
  });

  test("each has the plan's name and one plain line, with no terms explained by other terms", () => {
    for (const d of dietChoices()) {
      expect(d.label).toBe(DIETS.find((x) => x.id === d.id).label);
      expect(d.detail.length).toBeGreaterThan(5);
      expect(d.detail.length).toBeLessThanOrEqual(64);
      expect(d.detail).not.toMatch(/omnivor|pescatar|plant-based/i);
    }
    expect(dietChoices().find((d) => d.id === "vegetarian").detail).toBe("No meat or fish");
  });

  test("take no age: under 18s get the same five, word for word", () => {
    expect(dietChoices.length).toBe(0);
  });

  test("words never claim food is safe or suitable, never praise a diet, and say nothing about weight", () => {
    expect(allWords).not.toMatch(/\bsafe|suitable|free from|allergen|healthy|healthier|ideal|best|better|clean eating/i);
    expect(allWords).not.toMatch(/weight|lose|loss|cut|cutting|restrict|deficit|calorie|slim|lean/i);
    expect(allWords).not.toMatch(/—|!/);
    expect(allWords).not.toMatch(/[A-Za-z]'[A-Za-z]/);
  });
});

describe("Not set", () => {
  test("a member who never chose sees Not set, not the default's name", () => {
    for (const raw of [null, undefined, "", "keto"]) {
      expect(savedDiet(raw)).toBeNull();
      expect(dietRowValue(raw)).toBe("Not set");
      expect(effectiveDiet(raw)).toBe("omnivore");
      expect(dietFooter(raw)).toMatch(/meat and fish/);
    }
  });

  test("once chosen, the row shows the choice and the footer goes", () => {
    for (const id of DIET_IDS) {
      expect(dietRowValue(id)).toBe(DIETS.find((d) => d.id === id).label);
      expect(effectiveDiet(id)).toBe(id);
      expect(dietFooter(id)).toBeNull();
    }
  });

  test("“Not set” behaves as omnivore everywhere the diet is read, so the default is honest", () => {
    expect(userProfileFromRow({ diet: null }).diet).toBe(effectiveDiet(null));
    expect(mealIdeas(null, effectiveDiet(null), 99).foods).toEqual(mealIdeas(null, "omnivore", 99).foods);
  });

  test("a tap saves only a change; choosing omnivore from Not set does save", () => {
    expect(shouldSaveDiet(null, "omnivore")).toBe(true);
    expect(shouldSaveDiet("vegan", "vegan")).toBe(false);
    expect(shouldSaveDiet("vegan", "halal")).toBe(true);
  });
});

describe("meal ideas, for every diet", () => {
  test("never an idea outside the diet, by the rule and by the food's name", () => {
    for (const diet of DIET_IDS) {
      for (const r of RESPONSES) {
        const foods = mealIdeas(r, diet, 99).foods;
        const has = (f) => IDEAS.find(([id]) => id === f.id)[1];
        for (const f of foods) expect(DIET_TAKES[diet]).toContain(has(f));
        const names = foods.map((f) => f.name).join(" | ");
        if (diet !== "omnivore") expect(names).not.toMatch(MEAT);
        if (diet === "vegetarian" || diet === "vegan") expect(names).not.toMatch(FISH);
        if (diet === "vegan") expect(names).not.toMatch(ANIMAL);
      }
    }
  });

  test("every idea is filed under what it has: meat names are meat, fish names are fish", () => {
    for (const [id, has] of IDEAS) {
      const name = mealIdeas(null, "omnivore", 99).foods.find((f) => f.id === id)?.name ?? "";
      if (MEAT.test(name)) expect(has).toBe("meat");
      if (FISH.test(name)) expect(["meat", "fish"]).toContain(has);
      if (has === "plants") expect(name).not.toMatch(ANIMAL);
    }
  });

  test("halal shows fish but never meat, as we cannot check how meat was prepared", () => {
    expect(DIET_TAKES.halal).not.toContain("meat");
    expect(mealIdeas(null, "halal", 99).foods.map((f) => f.name).join()).toMatch(FISH);
  });

  test("never an empty list without a line that says what to do", () => {
    for (const diet of DIET_IDS) {
      for (const r of RESPONSES) {
        const ideas = mealIdeas(r, diet);
        expect(ideas.foods.length).toBeGreaterThanOrEqual(4);
        expect(ideas.empty).toBeUndefined();
      }
    }
    // A diet no idea fits (a value from the future) gets the line, never a blank section.
    const saved = DIET_TAKES.vegan;
    DIET_TAKES.vegan = [];
    try {
      const none = mealIdeas(null, "vegan");
      expect(none.foods).toEqual([]);
      expect(none.empty).toMatch(/Search for any food/);
    } finally {
      DIET_TAKES.vegan = saved;
    }
  });
});

describe("readers that ignore the diet today", () => {
  test("targets are the same for every diet", () => {
    const base = computeTargets(JAKE_PROFILE, 30, true);
    for (const diet of DIET_IDS) {
      expect(computeTargets({ ...JAKE_PROFILE, diet }, 30, true)).toEqual(base);
      expect(computeTargets({ ...JAKE_PROFILE, diet }, 16, false)).toEqual(computeTargets(JAKE_PROFILE, 16, false));
    }
  });

  test("the replay carries the diet but scores nothing from it", () => {
    const rows = (diet) => ({
      profile: { sex: "male", height_cm: 180, weight_kg: 80, diet, goal: "build", training_days: 3, date_of_birth: "1994-01-01" },
      foods: [
        { id: "a", logged_on: "2026-12-18", meal: "lunch", kind: "food", protein: "70", qty: "1", kcal: 900, created_at: "2026-12-18T12:00:00Z" },
        { id: "b", logged_on: "2026-12-19", meal: "dinner", kind: "food", protein: "150", qty: "1", kcal: 2400, created_at: "2026-12-19T19:00:00Z" },
      ],
      water: [{ id: "w", logged_on: "2026-12-19", amount_ml: 3000, created_at: "2026-12-19T10:00:00Z" }],
      workouts: [{ id: "k", performed_on: "2026-12-19", prs: ["x"], volume_kg: "5000", created_at: "2026-12-19T08:00:00Z" }],
    });
    const now = Date.UTC(2026, 11, 20, 10);
    const base = replayGame(replayInputFromRows(rows(null), now));
    for (const diet of DIET_IDS) {
      expect(replayInputFromRows(rows(diet), now).profile.diet).toBe(diet);
      expect(replayGame(replayInputFromRows(rows(diet), now))).toEqual(base);
    }
  });

  test("the coach is never told the diet", () => {
    const text = coachContext({ age: 30, goal: "build", experience: null, equipment: null, trainingDays: 3, targets: null, plan: null, days: [], body: null, hideNumbers: false, diet: "vegan" }, { nutrition: true, training: true });
    expect(text).not.toMatch(/vegan|diet/i);
  });
});
