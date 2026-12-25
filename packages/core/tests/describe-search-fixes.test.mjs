// Fixes from the end-of-day first-time-member run (25 December 2026): food search puts the food searched for first,
// Describe a meal speaks in its own voice when it cannot answer and counts AI uses in plain words, food search points
// a meal of several words to Describe a meal, and a body chart waits for a second reading.
import { describe, expect, it } from "bun:test";
import { foodNameRank, rankFoodsByName, sameWord, searchLocalFoods, searchWords, UK_FOODS } from "../src/foods.ts";
import { aiUsesLeftText, describeFromSearch, describeKeepsRefusal, describeUnavailableText } from "../src/ai-logging.ts";
import { TREND_CHART_MIN, trendChartView } from "../src/body-metrics.ts";
import { AI_DAILY_CAP, capReachedText, usesLeftText } from "../src/coach.ts";

const names = (items) => items.map((f) => f.name);
const food = (name, brand) => ({ name, ...(brand ? { brand } : {}) });

describe("food search ranks the food searched for first", () => {
  it("puts eggs above Greggs for “egg”", () => {
    // The catalogue's own order, A to Z, as the screen got it on main: Greggs items matched “egg” on the brand.
    const catalogue = [
      food("Bacon Breakfast Roll", "Greggs"),
      food("Chicken Bake", "Greggs"),
      food("Egg & Cress Sandwich", "Tesco"),
      food("Free Range Egg & Spinach Pot", "Pret A Manger"),
      food("Free Range Eggs, whole", "UK Staple"),
      food("Liquid Egg Whites", "Two Chicks"),
      food("Sausage Roll", "Greggs"),
      food("Steak Bake", "Greggs"),
    ];
    expect(names(rankFoodsByName("egg", catalogue))).toEqual([
      "Egg & Cress Sandwich",
      "Free Range Egg & Spinach Pot",
      "Free Range Eggs, whole",
      "Liquid Egg Whites",
      "Bacon Breakfast Roll",
      "Chicken Bake",
      "Sausage Roll",
      "Steak Bake",
    ]);
  });

  it("matches singular and plural both ways", () => {
    expect(sameWord("egg", "eggs")).toBe(true);
    expect(sameWord("eggs", "egg")).toBe(true);
    expect(sameWord("tomato", "tomatoes")).toBe(true);
    expect(sameWord("egg", "eggnog")).toBe(false);
    expect(foodNameRank("egg", "Free Range Eggs, whole")).toBe(1);
    expect(foodNameRank("eggs", "Egg & Cress Sandwich")).toBe(0);
    expect(foodNameRank("eggs", "Free Range Egg & Spinach Pot")).toBe(1);
  });

  it("ranks a name that starts with the word, then a whole word, then part of a word, then a brand alone", () => {
    expect(foodNameRank("chicken", "Chicken Breast")).toBe(0);
    expect(foodNameRank("chicken", "Roast Chicken Thighs")).toBe(1);
    expect(foodNameRank("egg", "Eggnog")).toBe(2);
    expect(foodNameRank("egg", "Bacon Breakfast Roll")).toBe(3);
    expect(names(rankFoodsByName("chicken", [food("Roast Chicken Thighs"), food("Chickpeas"), food("Chicken Breast")]))).toEqual(["Chicken Breast", "Roast Chicken Thighs", "Chickpeas"]);
  });

  it("needs every word searched for, in any order", () => {
    expect(foodNameRank("rice basmati", "Basmati Rice, cooked")).toBe(1);
    expect(foodNameRank("basmati rice", "Basmati Rice, cooked")).toBe(0);
    expect(foodNameRank("brown rice", "Basmati Rice, cooked")).toBe(3);
  });

  it("keeps the order it was given within a rank", () => {
    const given = [food("Scrambled Eggs"), food("Boiled Egg"), food("Poached Eggs")];
    expect(names(rankFoodsByName("egg", given))).toEqual(["Scrambled Eggs", "Boiled Egg", "Poached Eggs"]);
    expect(rankFoodsByName("egg", [])).toEqual([]);
  });

  it("reads names without accents, case or punctuation", () => {
    expect(searchWords("Crème Fraîche, half-fat")).toEqual(["creme", "fraiche", "half", "fat"]);
    expect(foodNameRank("CREME", "Crème Fraîche")).toBe(0);
    expect(foodNameRank("  ", "Anything")).toBe(3);
  });

  it("the offline list finds eggs first too", () => {
    const found = searchLocalFoods("egg");
    expect(found.length).toBeGreaterThan(1);
    // Every food with “egg” in its name comes before any that matched on the brand alone.
    const named = found.map((f) => /egg/i.test(f.name));
    expect(named).toEqual([...named].sort((a, b) => Number(b) - Number(a)));
    expect(named[0]).toBe(true);
    expect(found.some((f) => f.id === "uk-eggs")).toBe(true);
    expect(searchLocalFoods("").length).toBe(Math.min(16, UK_FOODS.length));
  });
});

describe("Describe a meal says what it is", () => {
  it("names the shared daily allowance as the coach's limit line does", () => {
    expect(aiUsesLeftText(9)).toBe("9 coach messages left today");
    expect(aiUsesLeftText(1)).toBe("1 coach message left today");
    expect(aiUsesLeftText(0)).toBe("0 coach messages left today");
    // One allowance across coach, describe and photo, under one name: the coach's own limit line says “coach messages”.
    expect(capReachedText("00:00")).toContain(`${AI_DAILY_CAP} coach messages`);
    expect(usesLeftText(9)).toBe("9 messages left today");
    for (const n of [0, 1, 9]) expect(aiUsesLeftText(n)).not.toMatch(/\bAI uses?\b|upgrade|plus/i);
  });

  it("says a meal could not be read, in the meal's voice, when the model cannot answer", () => {
    const line = describeUnavailableText("meal");
    expect(line).toBe("We couldn’t read that meal just now. Try again, or search for it instead.");
    expect(line).not.toMatch(/coach/i);
    expect(describeUnavailableText("photo")).toMatch(/photo/);
    expect(describeUnavailableText("workout")).toMatch(/workout.*log it yourself/);
    expect(describeKeepsRefusal("unavailable")).toBe(false);
    expect(describeKeepsRefusal(null)).toBe(false);
    expect(describeKeepsRefusal(undefined)).toBe(false);
  });

  it("never says “Write something first.” when words were sent", () => {
    // The screen only sends words it has, so an “empty” refusal means the server could not read them.
    expect(describeKeepsRefusal("empty")).toBe(false);
  });

  it("shows the coach function's own explanation for a refusal it chose", () => {
    for (const code of ["cap", "slow", "consent", "words", "too-long"]) expect([code, describeKeepsRefusal(code)]).toEqual([code, true]);
  });

  it("words carry no em dash, no straight quote and no upgrade", () => {
    for (const line of [aiUsesLeftText(3), describeUnavailableText("meal"), describeUnavailableText("photo"), describeUnavailableText("workout")]) {
      expect(line).not.toMatch(/[—'"]|upgrade|plus/i);
    }
  });
});

describe("food search points a meal to Describe a meal", () => {
  const base = { results: 0, searching: false, describeOn: true };
  it("only for several words that found nothing, once the search is done", () => {
    expect(describeFromSearch({ ...base, query: "Two eggs on toast" })).toBe(true);
    expect(describeFromSearch({ ...base, query: "  chicken   rice " })).toBe(true);
    expect(describeFromSearch({ ...base, query: "zorblax" })).toBe(false);
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", results: 1 })).toBe(false);
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", searching: true })).toBe(false);
  });

  it("never with Describe a meal switched off", () => {
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", describeOn: false })).toBe(false);
  });
});

describe("a body chart waits for a second reading", () => {
  it("shows nothing with no readings, a short line with one, and the chart from two", () => {
    expect(TREND_CHART_MIN).toBe(2);
    expect(trendChartView(0)).toEqual({ kind: "none" });
    expect(trendChartView(1)).toEqual({ kind: "wait", line: "Add one more reading to see your trend." });
    expect(trendChartView(2)).toEqual({ kind: "chart" });
    expect(trendChartView(40)).toEqual({ kind: "chart" });
  });
});
