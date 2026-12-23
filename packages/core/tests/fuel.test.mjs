import { describe, expect, it } from "bun:test";
import { BURN_BACK_CAP_KCAL, JAKE_PROFILE } from "../src/goals.ts";
import { UK_FOODS, ukFoodById } from "../src/foods.ts";
import {
  BARCODE_LOOKUP_ORDER,
  foodOrigin,
  foodSourceLabel,
  dayLabel,
  draftEdited,
  draftErrors,
  draftFoodChanged,
  draftFromEntry,
  draftFromFood,
  draftNutrients,
  draftToEntry,
  fuelDay,
  isValidBarcode,
  liveCores,
  waterTargetLine,
  logSheetSearch,
  logSheetStart,
  manualFood,
  ownVersionOf,
  pastMeals,
  previousDay,
  progress,
  quickAddDraft,
  quickAddErrors,
  recentEntries,
  savedMealFrom,
  setAmount,
  setMacro,
  setName,
  setUnit,
  slotForHour,
  slotOf,
  suggestMealName,
  unitsFor,
  draftTotal,
  entryPortion,
  waterAmountError,
  waterFlOzRange,
  yesterdaySlots,
} from "../src/fuel.ts";
import { liquidToMl } from "../src/units.ts";
import { parseOffProduct, parseOffProductResponse, parseOffSearchResponse, offProductUrl, tidyServingLabel } from "../src/open-food-facts.ts";

const n = (kcal, protein = 0, carbs = 0, fat = 0) => ({ kcal, protein, carbs, sugar: 0, fat, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 });
let seq = 0;
const entry = (over = {}) => ({ id: `e${++seq}`, date: "2026-12-10", time: "08:00", meal: "breakfast", kind: "food", name: "Porridge", servingLabel: "1 bowl", qty: 1, nutrients: n(300, 10), source: "search", pts: 0, ...over });
const at = { id: "new-1", date: "2026-12-10", time: "12:30", meal: "lunch" };
const oats = ukFoodById("uk-porridge-oats");

describe("slots and days", () => {
  it("puts training snacks in Snacks and guesses the slot from the hour", () => {
    expect(slotOf("before-training")).toBe("snacks");
    expect(slotOf("dinner")).toBe("dinner");
    expect([7, 12, 16, 19, 23].map(slotForHour)).toEqual(["breakfast", "lunch", "snacks", "dinner", "snacks"]);
  });

  it("steps back across months and years", () => {
    expect(previousDay("2026-12-10")).toBe("2026-12-09");
    expect(previousDay("2026-03-01")).toBe("2026-02-28");
    expect(previousDay("2027-01-01")).toBe("2026-12-31");
    expect(previousDay("2026-12-10", 7)).toBe("2026-12-03");
  });

  it("totals calories and protein per slot and for the day", () => {
    const log = [entry({ nutrients: n(300, 10) }), entry({ meal: "lunch", nutrients: n(600, 40.5) }), entry({ meal: "after-training", nutrients: n(150, 25) }), entry({ date: "2026-12-09", nutrients: n(999, 99) })];
    const day = fuelDay(log, "2026-12-10");
    expect(day.slots.map((s) => [s.slot, s.kcal, s.protein])).toEqual([["breakfast", 300, 10], ["lunch", 600, 40.5], ["dinner", 0, 0], ["snacks", 150, 25]]);
    expect(day.total.kcal).toBe(1050);
    expect(day.total.protein).toBe(75.5);
    expect(day.count).toBe(3);
  });

  it("caps progress for bars but reports what is left", () => {
    expect(progress(1500, 2000)).toEqual({ value: 1500, target: 2000, pct: 75, left: 500, over: false });
    expect(progress(2300, 2000)).toMatchObject({ pct: 100, left: 0, over: true });
    expect(progress(10, 0).pct).toBe(0);
  });
});

describe("drafts", () => {
  it("portions a food in servings, grams and millilitres with live nutrients", () => {
    const d = draftFromFood(oats, "search");
    expect(d.shared).toBe(true);
    expect(unitsFor(d)).toEqual(["serving", "g"]);
    expect(draftTotal(d)).toBe("= 80 g");
    expect(draftNutrients(d).kcal).toBe(300); // 80 g of 375 kcal per 100 g
    const grams = setUnit(setAmount(d, 1.5), "g");
    expect(grams.amount).toBe(120);
    expect(draftNutrients(grams).kcal).toBe(450);
    expect(draftTotal(grams)).toBe("= 1.5 bowls");
    expect(setUnit(grams, "serving").amount).toBe(1.5);
    expect(draftTotal(setAmount(d, 1.5))).toBe("= 120 g");
    // Food is weighed in grams, so millilitres are not offered.
    expect(setUnit(d, "ml")).toBe(d);
  });

  it("turns a draft into a log entry with its portion, source and edited flag", () => {
    const d = setAmount(setUnit(draftFromFood(oats, "barcode"), "g"), 60);
    const e = draftToEntry(d, at);
    expect(e).toMatchObject({ id: "new-1", meal: "lunch", name: "Porridge Oats, dry", servingLabel: "1 bowl (80g)", servingGrams: 80, qty: 1, unit: "g", amount: 60, source: "barcode", edited: true, foodId: "uk-porridge-oats" });
    expect(e.nutrients.kcal).toBe(225);
    const plain = draftToEntry(draftFromFood(oats, "search"), at);
    expect(plain.edited).toBeUndefined();
    expect(plain).toMatchObject({ qty: 1, unit: "serving", servingLabel: "1 bowl (80g)" });
  });

  it("lets every macro be changed, and keeps scaling when the portion changes after", () => {
    let d = draftFromFood(oats, "search");
    d = setMacro(d, "protein", 20);
    expect(draftNutrients(d).protein).toBe(20);
    d = setAmount(d, 2);
    expect(draftNutrients(d).protein).toBe(40);
    d = setMacro(setUnit(d, "g"), "kcal", 500);
    expect(draftNutrients(d).kcal).toBe(500);
    expect(draftFoodChanged(d)).toBe(true);
  });

  it("tells a portion change apart from a change to the food", () => {
    const d = draftFromFood(oats, "search");
    expect(draftEdited(d)).toBe(false);
    const portion = setAmount(d, 2);
    expect(draftEdited(portion)).toBe(true);
    expect(draftFoodChanged(portion)).toBe(false);
    expect(ownVersionOf(portion)).toBeNull();
    const renamed = setName(d, "Oats, my scoop");
    expect(draftFoodChanged(renamed)).toBe(true);
  });

  it("saves edits to a shared food as the member's own version, leaving the shared item alone", () => {
    const before = JSON.stringify(oats);
    const own = ownVersionOf(setMacro(setName(draftFromFood(oats, "search"), "Oats, my scoop"), "protein", 14));
    expect(own).toMatchObject({ name: "Oats, my scoop", basedOn: "uk-porridge-oats", servingGrams: 80 });
    expect(own.perServing.protein).toBe(14);
    expect(own.per100g.protein).toBe(17.5);
    expect(JSON.stringify(oats)).toBe(before);
    // The member's own foods are not shared, so edits log without another copy.
    const mine = draftFromFood({ ...oats, id: "saved:abc" }, "search");
    expect(mine.shared).toBe(false);
    expect(ownVersionOf(setName(mine, "Renamed"))).toBeNull();
  });

  it("checks names and amounts", () => {
    const d = draftFromFood(oats, "search");
    expect(draftErrors(setName(d, "  ")).name).toBe("Add a name");
    expect(draftErrors({ ...d, amount: 0 }).amount).toBe("Enter 0.1 to 50 servings");
    expect(draftErrors({ ...setUnit(d, "g"), amount: 6000 }).amount).toBe("Enter 1 to 5000 g");
  });

  it("says what a logged food came to, and offers millilitres for drinks", () => {
    expect(entryPortion({ servingLabel: "1 bowl (80g)", qty: 1.5, unit: "serving", amount: 1.5 })).toBe("1.5 bowls (120 g)");
    expect(entryPortion({ servingLabel: "1 bowl (80g)", qty: 1 })).toBe("1 bowl (80 g)");
    expect(entryPortion({ servingLabel: "60 g", qty: 1, unit: "g", amount: 60 })).toBe("60 g");
    expect(entryPortion({ servingLabel: "250 ml", qty: 1, unit: "ml", amount: 250 })).toBe("250 ml");
    const juice = draftFromFood({ ...oats, id: "juice", name: "Orange juice", servingLabel: "1 glass (250ml)", servingGrams: 250 }, "search");
    expect(unitsFor(juice)).toEqual(["serving", "ml"]);
    expect(draftTotal(setAmount(juice, 2))).toBe("= 500 ml");
    expect(setUnit(juice, "ml").amount).toBe(250);
  });

  it("logs an earlier entry again in the same portion", () => {
    const servings = draftFromEntry(entry({ qty: 2, nutrients: n(600, 20), unit: "serving", amount: 2 }), "copy");
    expect(servings).toMatchObject({ amount: 2, source: "copy", shared: false });
    expect(draftNutrients(servings).kcal).toBe(600);
    expect(draftNutrients(setAmount(servings, 1)).kcal).toBe(300);
    const grams = draftFromEntry(entry({ servingLabel: "150 g", nutrients: n(300, 30), unit: "g", amount: 150 }), "copy");
    expect(unitsFor(grams)).toEqual(["serving", "g"]);
    expect(draftNutrients(setAmount(grams, 300)).kcal).toBe(600);
    const bowls = draftFromEntry(entry({ servingLabel: "1 bowl (80g)", qty: 1.5, nutrients: n(450), unit: "serving", amount: 1.5 }), "copy");
    expect(bowls.servingGrams).toBe(80);
    expect(unitsFor(bowls)).toEqual(["serving", "g"]);
    expect(draftTotal(bowls)).toBe("= 120 g");
    expect(draftNutrients(setUnit(bowls, "g")).kcal).toBe(450);
    const old = draftFromEntry(entry({ qty: 1.5, nutrients: n(450) }), "copy"); // logged before units were stored
    expect(draftNutrients(old).kcal).toBe(450);
  });

  it("uses the saved serving weight, and reads the label only for older entries", () => {
    // "1 can" says nothing about weight: the saved 330 ml lets it be shown and re-portioned in ml.
    const can = entry({ servingLabel: "1 can", servingGrams: 330, qty: 2, nutrients: n(280), unit: "serving", amount: 2 });
    expect(entryPortion(can)).toBe("2 cans (660 g)");
    expect(entryPortion({ ...can, servingLabel: "1 can (330ml)" })).toBe("2 cans (660 ml)");
    const d = draftFromEntry(can, "copy");
    expect(d.servingGrams).toBe(330);
    expect(unitsFor(d)).toEqual(["serving", "g"]);
    expect(draftTotal(d)).toBe("= 660 g");
    // The saved weight wins over a label that rounds it.
    expect(draftFromEntry(entry({ servingLabel: "1 bowl (80g)", servingGrams: 82.5, unit: "serving", amount: 1 }), "copy").servingGrams).toBe(82.5);
    // Logged in grams: the food's serving comes back, so Servings still works.
    const grams = draftFromEntry(entry({ servingLabel: "1 bowl (80g)", servingGrams: 80, nutrients: n(450), unit: "g", amount: 120 }), "copy");
    expect(grams).toMatchObject({ servingLabel: "1 bowl (80g)", servingGrams: 80, unit: "g", amount: 120 });
    expect(draftNutrients(setUnit(grams, "serving"))).toMatchObject({ kcal: 450 });
    expect(setUnit(grams, "serving").amount).toBe(1.5);
    // A full round trip keeps the weight.
    const oatsDraft = setUnit(draftFromFood(oats, "search"), "g");
    const saved = draftToEntry(setAmount(oatsDraft, 120), { id: "x", date: "2026-12-10", time: "08:00", meal: "breakfast" });
    expect(entryPortion(saved)).toBe("120 g");
    expect(draftFromEntry(saved, "copy")).toMatchObject({ servingGrams: 80, unit: "g", amount: 120 });
  });

  it("says Quick add for quick adds, old and new", () => {
    expect(entryPortion(entry({ source: "quick-add", servingLabel: "1 entry" }))).toBe("Quick add");
    const d = quickAddDraft({ kcal: "300" });
    expect(d.servingLabel).toBe("Quick add");
    expect(entryPortion(draftToEntry(d, { id: "q", date: "2026-12-10", time: "12:00", meal: "lunch" }))).toBe("Quick add");
  });
});

describe("copying meals", () => {
  const log = [
    entry({ date: "2026-12-09", meal: "breakfast", name: "Eggs", time: "07:30" }),
    entry({ date: "2026-12-09", meal: "breakfast", name: "Toast", time: "07:31" }),
    entry({ date: "2026-12-09", meal: "dinner", name: "Salmon" }),
    entry({ date: "2026-12-07", meal: "lunch", name: "Wrap" }),
    entry({ date: "2026-12-10", meal: "breakfast", name: "Porridge" }),
  ];

  it("offers yesterday's slots that have food", () => {
    expect(yesterdaySlots(log, "2026-12-10").map((s) => [s.slot, s.entries.map((e) => e.name)])).toEqual([["breakfast", ["Eggs", "Toast"]], ["dinner", ["Salmon"]]]);
  });

  it("lists meals newest first, today's included, so a day with food never reads “Nothing logged”", () => {
    expect(pastMeals(log, "2026-12-10").map((m) => `${m.date} ${m.slot}`)).toEqual(["2026-12-10 breakfast", "2026-12-09 breakfast", "2026-12-09 dinner", "2026-12-07 lunch"]);
    expect(dayLabel("2026-12-09", "2026-12-10")).toBe("Yesterday");
    expect(dayLabel("2026-12-07", "2026-12-10")).toBe("Monday 7 Dec");
  });

  it("copies as drafts that keep each portion", () => {
    const drafts = yesterdaySlots(log, "2026-12-10")[0].entries.map((e) => draftFromEntry(e, "copy"));
    expect(drafts.map((d) => [d.name, d.source, d.amount])).toEqual([["Eggs", "copy", 1], ["Toast", "copy", 1]]);
  });
});

describe("recents, saved meals and search", () => {
  const log = [
    entry({ name: "Banana", time: "09:00", foodId: "uk-banana" }),
    entry({ name: "Banana", time: "15:00", foodId: "uk-banana" }),
    entry({ name: "Greek Yogurt", time: "10:00" }),
    entry({ name: "Quick add", source: "quick-add", time: "16:00" }),
    entry({ kind: "4core", name: "Citrus High", sku: "citrus-high", time: "17:00" }),
  ];

  it("lists recent foods once each, newest first, without cans or nameless quick adds", () => {
    expect(recentEntries(log).map((e) => [e.name, e.time])).toEqual([["Banana", "15:00"], ["Greek Yogurt", "10:00"]]);
  });

  it("puts recents and saved meals at the top before any search", () => {
    const meal = { id: "m1", name: "Post-gym bowl", meal: "lunch", items: [{ kind: "food", name: "Rice", servingLabel: "1 bowl", qty: 1, nutrients: n(260, 5) }] };
    const start = logSheetStart({ log, savedMeals: [meal] });
    expect(start.recents.map((r) => r.title)).toEqual(["Banana", "Greek Yogurt"]);
    expect(start.saved[0]).toMatchObject({ kind: "saved-meal", title: "Post-gym bowl", detail: "1 item · 260 kcal · 5 g protein" });
  });

  it("searches recents, saved meals, saved foods, our foods and exercises, in that order", () => {
    const meal = { id: "m1", name: "Banana pancakes", items: [] };
    const mine = { ...ukFoodById("uk-banana"), id: "saved:1", name: "Banana bread, homemade" };
    const results = logSheetSearch("banana", { log, savedMeals: [meal], savedFoods: [mine] });
    expect(results.map((r) => `${r.kind}:${r.title}`)).toEqual(["recent:Banana", "saved-meal:Banana pancakes", "food:Banana bread, homemade", "food:Banana, medium"]);
    const bench = logSheetSearch("bench", { log, savedMeals: [], savedFoods: [] });
    expect(bench.length).toBeGreaterThan(0);
    expect(bench.every((r) => r.kind === "exercise")).toBe(true);
    expect(logSheetSearch("chicken", { log: [], savedMeals: [], savedFoods: [] })[0]).toMatchObject({ kind: "food", shared: true });
    expect(logSheetSearch("   ", { log, savedMeals: [], savedFoods: [] })).toEqual([]);
    expect(results.find((r) => r.title === "Banana bread, homemade").detail).toMatch(/ · Your food$/);
    expect(results.find((r) => r.title === "Banana, medium").detail).toMatch(/ · 4Core$/);
  });

  it("names where a food came from in plain words", () => {
    expect(foodOrigin("saved:6f1c")).toBe("own");
    expect(foodOrigin("off-5000159484695")).toBe("off");
    expect(foodOrigin("off:5000159484695")).toBe("off");
    expect(foodOrigin("uk-banana")).toBe("4core");
    expect(foodSourceLabel("saved:6f1c")).toBe("Your food");
    expect(foodSourceLabel("off-5000159484695")).toBe("Open Food Facts");
    expect(foodSourceLabel("uk-banana")).toBe("4Core");
    expect(foodSourceLabel(undefined)).toBeNull();
    expect(foodSourceLabel(undefined, "4core")).toBe("4Core");
    expect(foodSourceLabel(undefined, "food")).toBeNull();
  });

  it("looks barcodes up in the member’s foods, then ours, then Open Food Facts", () => {
    expect(BARCODE_LOOKUP_ORDER).toEqual(["own", "4core", "off"]);
  });

  it("saves a slot as a meal and suggests a name", () => {
    const entries = [entry({ name: "Eggs, scrambled", unit: "serving", amount: 2, qty: 2 }), entry({ name: "Toast" })];
    expect(suggestMealName("breakfast", entries)).toBe("Breakfast: Eggs");
    const meal = savedMealFrom("Usual breakfast", entries, "breakfast");
    expect(meal).toMatchObject({ name: "Usual breakfast", meal: "breakfast" });
    expect(meal.items[0]).toMatchObject({ name: "Eggs, scrambled", qty: 2, unit: "serving", amount: 2 });
    expect(savedMealFrom(" ", entries, "breakfast")).toBeNull();
    expect(savedMealFrom("Empty", [], "lunch")).toBeNull();
  });
});

describe("quick add, water and barcodes", () => {
  it("needs calories; protein, carbs, fat and name are optional", () => {
    expect(quickAddErrors({ kcal: "" }).kcal).toBe("Enter calories");
    expect(quickAddErrors({ kcal: "abc" }).kcal).toBe("Enter 1 to 5000 kcal");
    expect(quickAddErrors({ kcal: "400", protein: "-1" }).macros).toBe("Macros must be 0 to 500 g");
    expect(quickAddDraft({ kcal: "" })).toBeNull();
    const d = quickAddDraft({ kcal: "420", protein: "30", carbs: "12,5" });
    expect(d).toMatchObject({ name: "Quick add", source: "quick-add", shared: false });
    expect(draftNutrients(d)).toMatchObject({ kcal: 420, protein: 30, carbs: 12.5, fat: 0 });
    expect(quickAddDraft({ name: " Post-run shake ", kcal: "250" }).name).toBe("Post-run shake");
  });

  it("accepts 50 to 2000 ml of water", () => {
    expect(waterAmountError(250)).toBeNull();
    expect(waterAmountError(40)).toBe("Enter 50 to 2000 ml");
    expect(waterAmountError(2500)).toBe("Enter 50 to 2000 ml");
    expect(waterAmountError(2500, "ml")).toBe("Enter 50 to 2000 ml");
  });

  it("says the water limits in fl oz to a member who types fl oz, and every whole fl oz inside them is allowed", () => {
    expect(waterFlOzRange()).toEqual({ min: 2, max: 67 });
    expect(waterAmountError(liquidToMl(1, "fl-oz"), "fl-oz")).toBe("Enter 2 to 67 fl oz");
    expect(waterAmountError(liquidToMl(68, "fl-oz"), "fl-oz")).toBe("Enter 2 to 67 fl oz");
    for (let oz = 2; oz <= 67; oz++) expect(waterAmountError(liquidToMl(oz, "fl-oz"), "fl-oz")).toBeNull();
  });

  it("checks EAN-13, EAN-8 and UPC-A check digits", () => {
    expect(isValidBarcode("5000159484695")).toBe(true);
    expect(isValidBarcode("5000159484694")).toBe(false);
    expect(isValidBarcode("036000291452")).toBe(true); // UPC-A
    expect(isValidBarcode("96385074")).toBe(true); // EAN-8
    expect(isValidBarcode("12345")).toBe(false);
    expect(UK_FOODS.filter((f) => f.barcode).every((f) => isValidBarcode(f.barcode))).toBe(true);
  });

  it("makes a member's own food from a manual entry", () => {
    const food = manualFood({ barcode: "5 012345 678900", name: "Protein flapjack", servingGrams: "60", kcal: "240", protein: "18" });
    expect(food).toMatchObject({ barcode: "5012345678900", name: "Protein flapjack", servingLabel: "60 g", servingGrams: 60 });
    expect(food.per100g.kcal).toBe(400);
    expect(manualFood({ barcode: "1", name: "", kcal: "100" })).toBeNull();
  });
});

describe("Open Food Facts", () => {
  const product = { code: "5000159484695", product_name: "Snickers", brands: "Mars, Mars Inc", serving_size: "48 g", serving_quantity: 48, nutriments: { "energy-kcal_100g": 481, proteins_100g: 8.6, carbohydrates_100g: 60.5, fat_100g: 22.5, salt_100g: 0.6, "energy-kcal_serving": 231, proteins_serving: 4.1 } };

  it("maps a product, with salt as sodium and the first brand", () => {
    const item = parseOffProduct(product);
    expect(item).toMatchObject({ id: "off-5000159484695", name: "Snickers", brand: "Mars", barcode: "5000159484695", servingLabel: "48 g", servingGrams: 48 });
    expect(item.per100g).toMatchObject({ kcal: 481, protein: 8.6, sodium: 240 });
    expect(item.perServing).toMatchObject({ kcal: 231, protein: 4.1 });
    expect(draftFromFood(item, "barcode").foodId).toBe("off:5000159484695");
  });

  it("ignores products without a name or nutrition, and reads responses", () => {
    expect(parseOffProduct({ product_name: "" })).toBeNull();
    expect(parseOffProduct({ product_name: "Water", nutriments: {} })).toBeNull();
    expect(parseOffProduct({ product_name: "Kj only", nutriments: { "energy-kj_100g": 418.4 } }).per100g.kcal).toBe(100);
    expect(parseOffProductResponse({ status: 0 }, "1")).toBeNull();
    expect(parseOffProductResponse({ status: 1, product: { ...product, code: "" } }, "123").barcode).toBe("123");
    expect(parseOffSearchResponse({ products: [product, { product_name: "" }] })).toHaveLength(1);
    expect(offProductUrl("5 000159 484695")).toContain("/product/5000159484695.json");
  });

  it("writes serving sizes in our units", () => {
    expect(parseOffProduct({ ...product, serving_size: "43.1 gram" }).servingLabel).toBe("43.1 g");
    expect(tidyServingLabel("2 biscuits (25grams)")).toBe("2 biscuits (25 g)");
    expect(tidyServingLabel("330 Millilitres")).toBe("330 ml");
    expect(tidyServingLabel("1 bar (48g)")).toBe("1 bar (48g)");
    expect(tidyServingLabel("1 portion")).toBe("1 portion");
  });
});

describe("live 4 Cores", () => {
  const base = { profile: JAKE_PROFILE, age: 30, entries: [], waterMl: 0, trainingDay: false, workoutLoggedToday: false, fallbackRecovery: 64 };

  it("says why today’s water target is higher than the rest-day base, and only then", () => {
    const rest = liveCores(base);
    const training = liveCores({ ...base, trainingDay: true });
    expect(rest.waterTrainingMl).toBe(0);
    expect(training.waterTrainingMl).toBe(training.targets.waterMl - rest.targets.waterMl);
    expect(training.waterTrainingMl).toBeGreaterThan(0);
    expect(waterTargetLine(rest.waterTrainingMl, "0 ml")).toBeNull();
    expect(waterTargetLine(training.waterTrainingMl, "500 ml")).toBe("Includes 500 ml for today’s training.");
    // Under 18 the same: the line follows the target, whatever it is.
    const teen = liveCores({ ...base, age: 16, trainingDay: true });
    expect(teen.waterTrainingMl).toBe(teen.targets.waterMl - liveCores({ ...base, age: 16 }).targets.waterMl);
  });

  it("adds connected app and watch calories only with the switch on, capped, and never under 18", () => {
    const plain = liveCores(base).targets;
    expect(liveCores({ ...base, importedKcal: 600 }).targets.kcal).toBe(plain.kcal);
    const on = liveCores({ ...base, importedKcal: 600, addImported: true }).targets;
    expect(on.kcal).toBe(plain.kcal + 300);
    expect(on.carbs).toBe(plain.carbs + 75);
    expect(on.protein).toBe(plain.protein);
    expect(liveCores({ ...base, importedKcal: 3000, addImported: true }).targets.kcal).toBe(plain.kcal + BURN_BACK_CAP_KCAL);
    const teen = { ...base, age: 17 };
    expect(liveCores({ ...teen, importedKcal: 600, addImported: true }).targets.kcal).toBe(liveCores(teen).targets.kcal);
  });

  it("always adds extra sessions logged in 4Core, half for Lose fat, capped, at any age, and nothing from steps or watch days", async () => {
    const { activityEntry, dayActivityKcal, dayImportedKcal } = await import("../src/activities.ts");
    const { ACTIVITY_DAY_KCAL_CAP } = await import("../src/activities.ts");
    const plain = liveCores(base).targets;
    const swim = activityEntry({ id: "s", activityId: "swim", minutes: 45, effort: "moderate", kcal: 290, date: "2026-12-14", now: 0, programme: null, day: null, targetShare: null, week: 1 });
    // No switch: the swim counts with it off.
    expect(liveCores({ ...base, activityKcal: dayActivityKcal([swim]), addImported: false }).targets.kcal).toBe(plain.kcal + 290);
    // Under 18 too: logged sessions are not the switch.
    const teen = { ...base, age: 15 };
    expect(liveCores({ ...teen, activityKcal: dayActivityKcal([swim]) }).targets.kcal).toBe(liveCores(teen).targets.kcal + 290);
    // Lose fat adds back half, so the deficit holds.
    expect(dayActivityKcal([swim], "lose")).toBe(145);
    expect(dayActivityKcal([swim], "build")).toBe(290);
    // A 4Core GPS session extra to the plan counts the same way.
    const gps = { ...swim, dayId: "own-session", cardio: { ...swim.cardio, source: "GPS", activity: "run", calories: 500 } };
    expect(dayActivityKcal([gps])).toBe(500);
    expect(dayActivityKcal([gps], "lose")).toBe(250);
    // Capped at 1,000 kcal a day.
    expect(dayActivityKcal([gps, gps, gps])).toBe(ACTIVITY_DAY_KCAL_CAP);
    expect(ACTIVITY_DAY_KCAL_CAP).toBe(1000);
    // The plan's own session adds nothing: the training-day target holds it.
    expect(dayActivityKcal([{ ...gps, dayId: "day-1" }])).toBe(0);
    // Connected apps and watches never count as logged, and only through the switch.
    const strava = { ...gps, cardio: { ...gps.cardio, source: "Strava" } };
    expect(dayActivityKcal([strava])).toBe(0);
    expect(dayImportedKcal([strava, gps, swim])).toBe(500);
    expect(dayImportedKcal([{ ...strava, dayId: "day-1" }])).toBe(0);
    // liveCores takes no steps or watch calories at all.
    expect(Object.keys(liveCores({ ...base, steps: 20000, activeKcal: 900 }).targets)).toEqual(Object.keys(plain));
    expect(liveCores({ ...base, steps: 20000, activeKcal: 900 }).targets.kcal).toBe(plain.kcal);
  });

  it("takes readiness from a watch when sleep is not rated, and the member's own rating over it", () => {
    const night = { hours: 6, quality: null };
    const unrated = liveCores({ ...base, sleep: night });
    const rested = liveCores({ ...base, sleep: night, watchReadiness: 95 });
    const tired = liveCores({ ...base, sleep: night, watchReadiness: 20 });
    expect(rested.recovery).toBeGreaterThan(unrated.recovery);
    expect(tired.recovery).toBeLessThan(unrated.recovery);
    expect(liveCores({ ...base, sleep: { hours: 8, quality: 3 }, watchReadiness: 95 }).recovery).toBe(liveCores({ ...base, sleep: { hours: 8, quality: 3 } }).recovery);
  });

  it("moves Energy with food and Hydration with water and cans", () => {
    const empty = liveCores(base);
    expect(empty).toMatchObject({ energy: 0, hydration: 0, performance: 0, recovery: 64 });
    const fed = liveCores({ ...base, entries: [entry({ nutrients: n(empty.targets.kcal / 2, empty.targets.protein / 2) })], waterMl: empty.targets.waterMl / 2 });
    expect(fed.energy).toBe(50);
    expect(fed.hydration).toBe(50);
    const can = liveCores({ ...base, entries: [entry({ kind: "4core", nutrients: n(0) })] });
    expect(can.hydration).toBeGreaterThan(0);
    expect(liveCores({ ...base, workoutLoggedToday: true }).performance).toBe(100);
    expect(liveCores({ ...base, sleep: { hours: 8, quality: 4 } }).recovery).toBe(100);
  });

  it("says where each core stands in one line", () => {
    const empty = liveCores(base);
    expect(empty.details.energy).toBe(`0 of ${empty.targets.kcal.toLocaleString("en-GB")} kcal`);
    expect(empty.details.hydration).toMatch(/^0 ml of [\d.]+ L$/);
    expect(empty.details.recovery).toBe("Log last night’s sleep");
    expect(empty.details.performance).toMatch(/^(Rest day|Training day. Log your workout)$/);
    expect(liveCores({ ...base, trainingDay: true }).details.performance).toBe("Training day. Log your workout");
    expect(liveCores({ ...base, trainingDay: false }).details.performance).toBe("Rest day");
    expect(liveCores({ ...base, workoutLoggedToday: true }).details.performance).toBe("Session done");
    expect(liveCores({ ...base, sleep: { hours: 6.5, quality: 3 } }).details.recovery).toBe("6h 30m · 60 readiness");
  });
});
