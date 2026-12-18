import { describe, expect, it } from "bun:test";
import { bestFood, cleanFoodItems, cleanWorkoutItems, confidenceOf, describedStrengthEntry, draftFromMatch, MATCH_MIN, matchFoods, matchWorkout, nameScore, nameWords } from "../src/ai-logging.ts";
import { UK_FOODS } from "../src/foods.ts";
import { draftNutrients } from "../src/fuel.ts";

const food = (id) => UK_FOODS.find((f) => f.id === id);

describe("matching to our food database", () => {
  it("reads names the way people say them", () => {
    expect(nameWords("2 Slices of Wholemeal Toast")).toEqual(["wholemeal", "bread"]);
    expect(nameWords("Blueberries")).toEqual(["blueberry"]);
    expect(nameWords("oat milk")).toEqual(["oat", "drink"]);
  });

  it("finds the obvious foods", () => {
    const cases = [["chicken breast", "uk-chicken-breast"], ["banana", "uk-banana"], ["eggs", "uk-eggs"], ["basmati rice", "uk-basmati-rice"], ["white rice", "uk-basmati-rice"], ["porridge", "uk-porridge-oats"], ["greek yoghurt", "uk-greek-yogurt"], ["oat milk", "uk-oatly"], ["Greggs sausage roll", "uk-greggs-sausage"], ["baked beans", "uk-heinz-beans"], ["salmon fillet", "uk-salmon"]];
    for (const [said, id] of cases) expect([said, bestFood(said, UK_FOODS).food?.id]).toEqual([said, id]);
  });

  it("leaves what it cannot match for manual search", () => {
    for (const said of ["zorblax stew", "lasagne", "coffee cake"]) {
      const m = bestFood(said, UK_FOODS);
      expect(m.food).toBeNull();
      expect(m.score).toBeLessThan(MATCH_MIN);
    }
  });

  it("the member’s own food wins a tie", () => {
    const own = { ...food("uk-banana"), id: "saved:abc" };
    expect(bestFood("banana", [food("uk-banana"), own]).food.id).toBe("saved:abc");
  });

  it("the head word counts most", () => {
    expect(nameScore("chicken sandwich", food("uk-tesco-chick-bacon"))).toBeGreaterThan(nameScore("chicken sandwich", food("uk-chicken-breast")));
  });

  it("labels confidence from the model and the match together", () => {
    expect(confidenceOf(0.9, 0.95)).toBe("high");
    expect(confidenceOf(0.9, 0.7)).toBe("medium");
    expect(confidenceOf(0.5, 0.95)).toBe("medium");
    expect(confidenceOf(0.2, 0.95)).toBe("low");
    expect(confidenceOf(Number.NaN, 0.95)).toBe("low");
  });
});

describe("macros always come from the database", () => {
  it("ignores any nutrition the model sends", () => {
    const items = cleanFoodItems({ items: [{ name: "chicken breast", grams: 180, count: null, drink: false, confidence: 0.9, kcal: 5, protein: 999 }] });
    expect(Object.keys(items[0]).sort()).toEqual(["confidence", "count", "drink", "grams", "name"]);
    const [m] = matchFoods(items, UK_FOODS);
    const d = draftFromMatch(m, "describe");
    expect(d.unit).toBe("g");
    expect(d.amount).toBe(180);
    // 165 kcal and 31 g protein per 100 g, from the database.
    expect(draftNutrients(d).kcal).toBe(297);
    expect(draftNutrients(d).protein).toBe(55.8);
    expect(d.source).toBe("describe");
    expect(d.foodId).toBe("uk-chicken-breast");
  });

  it("uses a count against the food’s own serving: 3 eggs of 2 a serving is 1.5", () => {
    const [m] = matchFoods([{ name: "eggs", grams: null, count: 3, drink: false, confidence: 0.9 }], UK_FOODS);
    const d = draftFromMatch(m, "photo");
    expect(d.unit).toBe("serving");
    expect(d.amount).toBe(1.5);
  });

  it("drinks are measured in millilitres", () => {
    const [m] = matchFoods([{ name: "semi skimmed milk", grams: 300, count: null, drink: true, confidence: 0.8 }], UK_FOODS);
    const d = draftFromMatch(m, "describe");
    expect(d.unit).toBe("ml");
    expect(d.amount).toBe(300);
  });

  it("no match, no draft", () => {
    const [m] = matchFoods([{ name: "zorblax stew", grams: 300, count: null, drink: false, confidence: 0.9 }], UK_FOODS);
    expect(m.food).toBeNull();
    expect(m.confidence).toBe("low");
    expect(draftFromMatch(m, "describe")).toBeNull();
  });

  it("drops nonsense from the model", () => {
    expect(cleanFoodItems(null)).toEqual([]);
    expect(cleanFoodItems({ items: [{ name: "" }, { name: "rice", grams: -5, count: 9999 }] })).toEqual([{ name: "rice", grams: null, count: null, drink: false, confidence: 0 }]);
    expect(cleanFoodItems({ items: Array.from({ length: 30 }, () => ({ name: "x" })) })).toHaveLength(12);
  });
});

describe("describe a workout", () => {
  it("matches exercises and activities", () => {
    const items = cleanWorkoutItems({ items: [
      { kind: "exercise", name: "bench press", sets: 3, reps: 8, weightKg: 60, minutes: null, distanceKm: null, effort: null, confidence: 0.9 },
      { kind: "activity", name: "5k run", sets: null, reps: null, weightKg: null, minutes: 28, distanceKm: 5, effort: "moderate", confidence: 0.9 },
      { kind: "activity", name: "swimming", sets: null, reps: null, weightKg: null, minutes: 40, distanceKm: null, effort: null, confidence: 0.8 },
      { kind: "exercise", name: "zorblax lift", sets: 3, reps: 8, weightKg: 10, minutes: null, distanceKm: null, effort: null, confidence: 0.9 },
    ] });
    const [bench, run, swim, unknown] = matchWorkout(items);
    expect(bench.exercise?.id).toBe("bench-press");
    expect([bench.sets, bench.reps, bench.weightKg]).toEqual([3, 8, 60]);
    expect(swim.activity?.id).toBe("swim");
    expect(swim.effort).toBe("moderate");
    expect(unknown.exercise).toBeNull();
    expect(run.kind).toBe("activity");
  });
});

describe("saving a described workout", () => {
  it("makes one finished strength workout from the matched exercises, every set done", () => {
    const items = matchWorkout(cleanWorkoutItems({ items: [
      { kind: "exercise", name: "bench press", sets: 3, reps: 8, weightKg: 60, minutes: null, distanceKm: null, effort: null, confidence: 0.9 },
      { kind: "exercise", name: "zorblax lift", sets: 3, reps: 8, weightKg: 10, minutes: null, distanceKm: null, effort: null, confidence: 0.9 },
      { kind: "activity", name: "swimming", sets: null, reps: null, weightKg: null, minutes: 40, distanceKm: null, effort: null, confidence: 0.8 },
    ] }));
    const entry = describedStrengthEntry(items, { id: "w1", date: "2026-12-18", now: 1_800_000_000_000, week: 2 });
    expect(entry.exercises).toHaveLength(1);
    expect(entry.exercises[0].exerciseId).toBe("bench-press");
    expect(entry.exercises[0].sets).toHaveLength(3);
    expect(entry.exercises[0].sets.every((s) => s.done && s.reps === 8 && s.weightKg === 60)).toBe(true);
    expect(entry.volumeKg).toBe(1440);
    expect(entry.durationMin).toBe(8);
    expect(entry.finishedAt).toBe(1_800_000_000_000);
    expect(entry.dayId).toBe("own-session");
  });

  it("is null when no exercise matched", () => {
    expect(describedStrengthEntry([], { id: "w", date: "2026-12-18", now: 0, week: 1 })).toBeNull();
  });
});
