import { describe, expect, it } from "bun:test";
import en from "../languages/en-GB/nutrients.json" with { type: "json" };
import {
  NUTRIENTS, NUTRIENT_IDS, NUTRIENT_REFERENCES_TO_CONFIRM, OFF_FIELDS_TO_CONFIRM,
  convertUnit, creatineDay, creatineText, isCreatine, launchNutrients, legacyEntryValues, nutrientAmountText, nutrientDay,
  nutrientDef, nutrientRowText, nutrientsCard, nutrientsCardMode, offNutrientValues, saltGramsFromSodiumMg,
  scaleNutrientValues, sodiumMgFromSaltGrams, supplementErrors,
} from "../src/nutrients.ts";
import { UK_FOODS } from "../src/foods.ts";

const row = (rows, id) => rows.find((r) => r.id === id);
const food = (kcal, values) => ({ kcal, values });

/** Every string in the language file, however deep. */
const leaves = (o) => Object.values(o).flatMap((v) => (typeof v === "string" ? [v] : leaves(v)));

/**
 * Words that would make a claim, judge an amount or give advice. The card states amounts, references and shares only.
 * The same approach as FUEL_CARD_BANNED (fuel-waitlist.ts) and the coach's CLAIMS (coach.ts).
 */
const BANNED = [
  /boost/i, /deficien/i, /\bhealth(y|ier)?\b/i, /immun/i, /\benerg/i, /support/i, /improv/i, /enhanc/i, /protect/i,
  /strength/i, /muscle/i, /perform/i, /recover/i, /\bbones?\b/i, /\bbrain\b/i, /\bheart\b/i, /\btired/i, /fatigue/i,
  /\bgood\b/i, /\bbad\b/i, /\blow\b/i, /\bhigh\b/i, /too much/i, /too little/i, /\bdanger/i, /warning/i, /\brisk/i,
  /\bideal\b/i, /optimal/i, /\bshould\b/i, /\bneed/i, /\bmust\b/i, /\baim\b/i, /\btarget/i, /great/i, /well done/i,
  /\bboosts?\b/i, /\bburn/i, /\bdetox/i, /\bcure/i, /\btreat/i, /\bprevent/i, /\bhelps?\b/i,
];
const claimsIn = (line) => BANNED.filter((b) => b.test(line)).map(String);

// A small seeded random, so the property tests are the same on every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
function randomFood(r) {
  const values = {};
  for (const id of NUTRIENT_IDS) {
    const roll = r();
    if (roll < 0.3) continue; // not listed
    values[id] = roll < 0.4 ? 0 : Math.round(r() * 500 * 10) / 10;
  }
  return food(Math.round(r() * 800), values);
}

describe("nutrients: the list", () => {
  it("has a definition for every id, in order, and leaves caffeine and creatine out of the food list", () => {
    expect(NUTRIENTS.map((d) => d.id)).toEqual([...NUTRIENT_IDS]);
    expect(NUTRIENT_IDS).not.toContain("caffeine");
    expect(NUTRIENT_IDS).not.toContain("creatine");
  });

  it("gives every nutrient a name in the language file", () => {
    for (const id of [...NUTRIENT_IDS, "creatine"]) expect(typeof en.names[id]).toBe("string");
  });

  it("uses the UK label figures (Annex XIII) for references, kept in the nutrient's own unit", () => {
    const refs = Object.fromEntries(NUTRIENTS.map((d) => [d.id, [d.reference, d.unit, d.source]]));
    // Part B: an adult's reference intakes. Salt 6 g is kept as sodium.
    expect(refs.sodium).toEqual([2400, "mg", "label-ri"]);
    expect(refs.sugars).toEqual([90, "g", "label-ri"]);
    expect(refs.satFat).toEqual([20, "g", "label-ri"]);
    // Part A: nutrient reference values.
    expect(refs.potassium).toEqual([2000, "mg", "label-nrv"]);
    expect(refs.calcium).toEqual([800, "mg", "label-nrv"]);
    expect(refs.iron).toEqual([14, "mg", "label-nrv"]);
    expect(refs.vitaminD).toEqual([5, "µg", "label-nrv"]);
    expect(refs.vitaminB12).toEqual([2.5, "µg", "label-nrv"]);
  });

  it("keeps a figure out of the code while it waits to be checked, and lists it", () => {
    for (const { id } of NUTRIENT_REFERENCES_TO_CONFIRM) expect(nutrientDef(id).reference).toBeNull();
    expect(NUTRIENT_REFERENCES_TO_CONFIRM.map((x) => x.id)).toEqual(NUTRIENTS.filter((d) => d.reference === null).map((d) => d.id));
  });

  it("launches with the nutrients our own list or every UK label carries", () => {
    expect(launchNutrients()).toEqual(["sodium", "sugars", "satFat", "fibre", "potassium"]);
  });

  it("names the Open Food Facts fields the repository had no record of, for a documentation check", () => {
    expect(OFF_FIELDS_TO_CONFIRM).toContain("vitamin-d");
    expect(OFF_FIELDS_TO_CONFIRM).not.toContain("sodium");
    expect(OFF_FIELDS_TO_CONFIRM).not.toContain("fiber");
  });
});

describe("nutrients: the day total and the partly tracked rule", () => {
  it("has nothing to say when nothing is logged", () => {
    for (const r of nutrientDay([])) {
      expect(r).toMatchObject({ state: "empty", amount: null, share: null, known: 0, count: 0 });
      expect(nutrientRowText(r)).toBeNull();
    }
  });

  it("adds up a day where every food lists it, and gives the exact share", () => {
    const rows = nutrientDay([food(200, { calcium: 300 }), food(100, { calcium: 100 })]);
    expect(row(rows, "calcium")).toMatchObject({ state: "complete", amount: 400, known: 2, count: 2, coveredShare: 1, share: 0.5 });
  });

  it("reads a listed 0 as a real 0, not as missing", () => {
    const rows = nutrientDay([food(100, { iron: 0 }), food(100, { iron: 0 })]);
    expect(row(rows, "iron")).toMatchObject({ state: "complete", amount: 0, known: 2, share: 0 });
  });

  it("is partly tracked, never complete, when one food in ten does not list it", () => {
    const foods = [...Array.from({ length: 9 }, () => food(100, { potassium: 100 })), food(100, {})];
    const r = row(nutrientDay(foods), "potassium");
    expect(r).toMatchObject({ state: "partly", amount: 900, known: 9, count: 10, coveredShare: 0.9 });
    expect(r.share).toBeCloseTo(0.45);
    expect(nutrientRowText(r)).toMatchObject({ amount: "At least 900 mg of 2,000 mg", detail: "At least 45% of the reference intake. Partly tracked: 9 of 10 foods list this" });
  });

  it("weighs the covered share by calories, and by count on a day with no calories", () => {
    expect(row(nutrientDay([food(900, { zinc: 2 }), food(100, {})]), "zinc").coveredShare).toBeCloseTo(0.9);
    expect(row(nutrientDay([food(0, { zinc: 2 }), food(0, {})]), "zinc").coveredShare).toBeCloseTo(0.5);
  });

  it("shows no number when no food lists it", () => {
    const r = row(nutrientDay([food(300, {}), food(200, { iron: 2 })]), "vitaminD");
    expect(r).toMatchObject({ state: "noData", amount: null, share: null, known: 0, count: 2 });
    expect(nutrientRowText(r)).toMatchObject({ amount: "Not tracked", detail: "None of today’s 2 foods list this" });
    expect(nutrientRowText(row(nutrientDay([food(300, {})]), "vitaminD")).detail).toBe("Today’s food doesn’t list this");
  });

  it("reads a broken figure (negative, NaN, infinite, text) as not listed, never as 0", () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, "12", null]) {
      expect(row(nutrientDay([food(100, { iron: 5 }), food(100, { iron: bad })]), "iron")).toMatchObject({ state: "partly", amount: 5, known: 1 });
    }
  });

  it("does not cap the share at 100%, and says it as a plain number", () => {
    const r = row(nutrientDay([food(500, { sodium: 3000 })]), "sodium");
    expect(r.share).toBeCloseTo(1.25);
    const text = nutrientRowText(r);
    expect(text.amount).toBe("7.5 g of 6 g");
    expect(text.detail).toBe("125% of the reference intake");
    expect(claimsIn(`${text.amount} ${text.detail}`)).toEqual([]);
  });

  it("shows the amount alone where the reference waits to be checked", () => {
    const text = nutrientRowText(row(nutrientDay([food(300, { fibre: 7.5 })]), "fibre"));
    expect(text).toMatchObject({ name: "Fibre", amount: "7.5 g", detail: null });
  });

  it("a total never falls when a food that lists it is added (property)", () => {
    const r = rng(42);
    for (let run = 0; run < 300; run++) {
      const foods = Array.from({ length: Math.floor(r() * 12) }, () => randomFood(r));
      const before = nutrientDay(foods);
      const extra = randomFood(r);
      const after = nutrientDay([...foods, extra]);
      for (const id of NUTRIENT_IDS) {
        if (extra.values[id] === undefined) continue;
        expect(row(after, id).amount).toBeGreaterThanOrEqual(row(before, id).amount ?? 0);
      }
    }
  });

  it("a day with any food missing a figure is never reported as complete (property)", () => {
    const r = rng(7);
    for (let run = 0; run < 300; run++) {
      const foods = Array.from({ length: 1 + Math.floor(r() * 12) }, () => randomFood(r));
      for (const x of nutrientDay(foods)) {
        const missing = foods.some((f) => f.values[x.id] === undefined);
        if (missing) expect(x.state).not.toBe("complete");
        else expect(x.state).toBe("complete");
        if (x.state === "partly") expect(nutrientRowText(x).amount.startsWith("At least")).toBe(true);
      }
    }
  });
});

describe("nutrients: units and conversions", () => {
  it("converts between grams, milligrams and micrograms", () => {
    expect(convertUnit(1.2, "g", "mg")).toBeCloseTo(1200);
    expect(convertUnit(0.000005, "g", "µg")).toBeCloseTo(5);
    expect(convertUnit(2500, "µg", "mg")).toBeCloseTo(2.5);
    expect(convertUnit(500, "mg", "g")).toBeCloseTo(0.5);
  });

  it("counts salt as sodium x 2.5, as UK labels do", () => {
    expect(saltGramsFromSodiumMg(400)).toBeCloseTo(1);
    expect(sodiumMgFromSaltGrams(6)).toBeCloseTo(2400);
    expect(nutrientAmountText("sodium", 400)).toBe("1 g");
  });

  it("writes amounts with their unit and sensible decimals", () => {
    expect(nutrientAmountText("potassium", 1234.4)).toBe("1,234 mg");
    expect(nutrientAmountText("iron", 12.34)).toBe("12.3 mg");
    expect(nutrientAmountText("vitaminB12", 2.5)).toBe("2.5 µg");
    expect(nutrientAmountText("thiamin", 0.123)).toBe("0.12 mg");
    expect(nutrientAmountText("iron", 0)).toBe("0 mg");
  });

  it("reads Open Food Facts per 100 g in grams into our units, leaving missing fields out", () => {
    const v = offNutrientValues({ sodium_100g: 0.4, "vitamin-d_100g": 0.0000025, calcium_100g: "0.12", iron_100g: "", "saturated-fat_100g": 0, potassium_100g: -1 });
    expect(v.sodium).toBeCloseTo(400);
    expect(v.vitaminD).toBeCloseTo(2.5);
    expect(v.calcium).toBeCloseTo(120);
    expect(v.satFat).toBe(0);
    expect("iron" in v).toBe(false);
    expect("potassium" in v).toBe(false);
    expect("zinc" in v).toBe(false);
  });

  it("falls back to salt for sodium, as the older parser does", () => {
    expect(offNutrientValues({ salt_100g: 1 }).sodium).toBeCloseTo(400);
    expect(offNutrientValues({ salt_100g: 1, sodium_100g: 0.5 }).sodium).toBeCloseTo(500);
  });

  it("scales per 100 g figures to the amount eaten, keeping missing as missing", () => {
    expect(scaleNutrientValues({ iron: 2, calcium: 0 }, 250)).toEqual({ iron: 5, calcium: 0 });
    expect(scaleNutrientValues({ iron: 2 }, Number.NaN)).toEqual({});
  });
});

describe("nutrients: foods logged before this work", () => {
  const entry = (over) => ({ kind: "food", source: "search", foodId: "uk-banana", nutrients: { kcal: 107, protein: 1.3, carbs: 27, sugar: 14.6, fat: 0.4, satFat: 0.1, fibre: 3.1, sodium: 1, potassium: 430, caffeine: 0, creatine: 0 }, ...over });

  it("trusts the five old columns only for foods from our UK list", () => {
    expect(legacyEntryValues(entry({}))).toEqual({ sugars: 14.6, satFat: 0.1, fibre: 3.1, sodium: 1, potassium: 430 });
    expect(legacyEntryValues(entry({ nutrients: { ...entry({}).nutrients, fibre: 0 } })).fibre).toBe(0);
  });

  it("reads quick add, own foods, Open Food Facts and 4Core cans as not listing them", () => {
    expect(legacyEntryValues(entry({ source: "quick-add" }))).toEqual({});
    expect(legacyEntryValues(entry({ foodId: "saved:0b8f1d0e-1111-4222-8333-944455556666" }))).toEqual({});
    expect(legacyEntryValues(entry({ foodId: "off:5000159484695" }))).toEqual({});
    expect(legacyEntryValues(entry({ foodId: undefined }))).toEqual({});
    expect(legacyEntryValues(entry({ kind: "4core", foodId: undefined }))).toEqual({});
  });

  it("so an older day mixing a UK list food and a quick add is partly tracked", () => {
    const foods = [entry({}), entry({ source: "quick-add", foodId: undefined })].map((e) => food(e.nutrients.kcal, legacyEntryValues(e)));
    expect(row(nutrientDay(foods), "potassium").state).toBe("partly");
  });

  it("every UK list food has all five figures", () => {
    for (const f of UK_FOODS) {
      const values = legacyEntryValues({ kind: "food", source: "search", foodId: f.id, nutrients: f.per100g });
      expect(Object.keys(values).sort()).toEqual(["fibre", "potassium", "satFat", "sodium", "sugars"]);
    }
  });
});

describe("nutrients: creatine is an amount only", () => {
  it("adds up supplements named creatine, in grams", () => {
    const day = creatineDay({ supplements: [{ name: "Creatine monohydrate", amount: 3, unit: "g" }, { name: "creatine HCl", amount: 750, unit: "mg" }, { name: "Vitamin D", amount: 0.01, unit: "mg" }], cans: 0, canCreatineGrams: null });
    expect(day.grams).toBeCloseTo(3.75);
    expect(creatineText(day)).toEqual({ amount: "3.8 g logged today", cans: null });
  });

  it("has no reference, target or share anywhere", () => {
    expect(NUTRIENTS.some((d) => d.id === "creatine")).toBe(false);
    const day = creatineDay({ supplements: [{ name: "Creatine", amount: 5, unit: "g" }], cans: 0, canCreatineGrams: null });
    expect(Object.keys(day).sort()).toEqual(["cansNotCounted", "fromCans", "fromSupplements", "grams"]);
  });

  it("says nothing was logged rather than 0 g", () => {
    const day = creatineDay({ supplements: [], cans: 0, canCreatineGrams: null });
    expect(day.grams).toBeNull();
    expect(creatineText(day).amount).toBe("No creatine logged today");
  });

  it("counts 4Core cans only once there is an approved can figure, and says so until then", () => {
    const none = creatineDay({ supplements: [], cans: 2, canCreatineGrams: null });
    expect(none).toMatchObject({ grams: null, fromCans: 0, cansNotCounted: 2 });
    expect(creatineText(none).cans).toBe("2 4Core cans aren’t counted here yet");
    const approved = creatineDay({ supplements: [], cans: 2, canCreatineGrams: 1.5 });
    expect(approved).toMatchObject({ grams: 3, fromCans: 3, cansNotCounted: 0 });
  });

  it("knows creatine by its name only", () => {
    expect(isCreatine("Creatine monohydrate")).toBe(true);
    expect(isCreatine("Pre-workout")).toBe(false);
    expect(isCreatine("creatinea")).toBe(false);
  });

  it("checks a supplement entry: a name and an amount up to 100 g", () => {
    expect(supplementErrors({ name: "Creatine", amount: "5", unit: "g" })).toEqual({ name: null, amount: null });
    expect(supplementErrors({ name: "Creatine", amount: "5,5", unit: "g" })).toEqual({ name: null, amount: null });
    expect(supplementErrors({ name: " ", amount: "", unit: "g" })).toEqual({ name: "Add a name", amount: "Add an amount" });
    expect(supplementErrors({ name: "x".repeat(61), amount: "0", unit: "mg" })).toEqual({ name: "Use 60 characters or fewer", amount: "Enter more than 0 and up to 100 g" });
    expect(supplementErrors({ name: "Creatine", amount: "101", unit: "g" }).amount).not.toBeNull();
    expect(supplementErrors({ name: "Creatine", amount: "100000", unit: "mg" }).amount).toBeNull();
  });
});

describe("nutrients: who sees the card", () => {
  const base = { available: true, foods: [food(100, { iron: 2 })], supplements: [], cans: 0, canCreatineGrams: null };

  it("shows nothing to under 18s, whatever else is true", () => {
    for (const age of [13, 16, 17]) {
      for (const hasPlus of [true, false, null]) {
        expect(nutrientsCardMode({ available: true, age, hasPlus })).toBe("none");
        expect(nutrientsCard({ ...base, age, hasPlus })).toBeNull();
      }
    }
  });

  it("shows nothing when the age is unknown, the flag is off or Plus is not known yet", () => {
    expect(nutrientsCardMode({ available: true, age: Number.NaN, hasPlus: true })).toBe("none");
    expect(nutrientsCardMode({ available: false, age: 30, hasPlus: true })).toBe("none");
    expect(nutrientsCardMode({ available: true, age: 30, hasPlus: null })).toBe("none");
  });

  it("gives free adults a preview and Plus adults the card", () => {
    expect(nutrientsCardMode({ available: true, age: 18, hasPlus: false })).toBe("preview");
    expect(nutrientsCard({ ...base, age: 18, hasPlus: false })).toBeNull();
    expect(nutrientsCardMode({ available: true, age: 18, hasPlus: true })).toBe("full");
    const card = nutrientsCard({ ...base, age: 40, hasPlus: true });
    expect(row(card.rows, "iron")).toMatchObject({ state: "complete", amount: 2 });
    expect(card.creatine.grams).toBeNull();
  });
});

describe("nutrients: plain words, no claims", () => {
  it("the language file makes no claim, judges nothing and gives no advice", () => {
    for (const line of leaves(en)) expect({ line, hits: claimsIn(line) }).toEqual({ line, hits: [] });
  });

  it("every line the rules can produce is clear of claims too", () => {
    const r = rng(99);
    for (let run = 0; run < 50; run++) {
      const foods = Array.from({ length: Math.floor(r() * 6) }, () => randomFood(r));
      for (const x of nutrientDay(foods)) {
        const text = nutrientRowText(x);
        if (text) expect({ text, hits: claimsIn(Object.values(text).join(" ")) }).toEqual({ text, hits: [] });
      }
    }
  });

  it("uses no em dashes, no straight quotes and no emoji", () => {
    for (const line of leaves(en)) {
      expect(line).not.toMatch(/—/);
      expect(line).not.toMatch(/['"]/);
      expect(line).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it("the banned list catches the claims it is for", () => {
    for (const claim of ["Boosts your immune system", "You are deficient in iron", "Good for healthy bones", "Low in vitamin D", "Aim for 30 g", "Supports energy", "Helps muscle recovery"]) {
      expect(claimsIn(claim).length).toBeGreaterThan(0);
    }
  });
});
