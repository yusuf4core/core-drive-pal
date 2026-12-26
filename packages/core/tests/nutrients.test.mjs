import { describe, expect, it } from "bun:test";
import en from "../languages/en-GB/nutrients.json" with { type: "json" };
import {
  NUTRIENTS, NUTRIENT_IDS, NUTRIENT_REFERENCES_TO_CONFIRM, OFF_FIELDS_TO_CONFIRM,
  MAX_GRAMS_PER_100G, convertUnit, creatineDay, creatineText, floorTo, isCreatine, launchNutrients, legacyEntryValues,
  nutrientAmountText, nutrientDay, nutrientDef, nutrientRowText, nutrientsCard, nutrientsCardMode, offNutrientValues,
  parseDecimal, saltGramsFromSodiumMg, scaleNutrientValues, shownAmount, shownPercent, sodiumMgFromSaltGrams, supplementErrors,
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
  // The owner’s kind of words and the reviewer’s list (review of 83c4937).
  /\benough\b/i, /\bstrong/i, /recommend/i, /excess/i, /\blimit/i, /essential/i, /\bbody\b/i, /daily value/i, /\bsafe/i,
  /\bvital/i, /\bnourish/i, /wellbeing/i, /well-being/i, /\bdeficit/i, /\bfuel(s|led)? your/i, /\bkeeps? you\b/i,
  /\bover the\b/i, /\bunder the\b/i, /\bgoal/i,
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
    // Up to a 25th of the sanity ceiling per food (twice the reference; fibre 12 g), so a day of 13 foods stays under it.
    const scale = nutrientDef(id).ceiling / 25;
    values[id] = roll < 0.4 ? 0 : r() * scale;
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

  it("pins every reference figure to the published table", () => {
    // Source: Regulation (EU) No 1169/2011 on the provision of food information to consumers, Annex XIII, as it applies
    // in the UK (legislation.gov.uk, “Latest available (Revised)”). Part A: reference intakes for vitamins and minerals
    // (adults). Part B: reference intakes for energy and selected nutrients other than vitamins and minerals (adults).
    // Salt is kept as sodium: Part B’s 6 g salt is 2,400 mg sodium (salt = sodium x 2.5, Annex I point 11).
    // Fibre has no row in Annex XIII: null until the owner decides. Changing any figure here needs the table read again.
    expect(NUTRIENTS.map((d) => [d.id, d.reference, d.unit, d.source])).toEqual([
      ["sodium", 2400, "mg", "label-ri"], // Part B: salt 6 g
      ["sugars", 90, "g", "label-ri"], // Part B: sugars 90 g
      ["satFat", 20, "g", "label-ri"], // Part B: saturates 20 g
      ["fibre", null, "g", "sacn"], // not in Annex XIII
      ["potassium", 2000, "mg", "label-nrv"], // Part A: potassium 2 000 mg
      ["calcium", 800, "mg", "label-nrv"], // Part A: calcium 800 mg
      ["iron", 14, "mg", "label-nrv"], // Part A: iron 14 mg
      ["magnesium", 375, "mg", "label-nrv"], // Part A: magnesium 375 mg
      ["zinc", 10, "mg", "label-nrv"], // Part A: zinc 10 mg
      ["phosphorus", 700, "mg", "label-nrv"], // Part A: phosphorus 700 mg
      ["iodine", 150, "µg", "label-nrv"], // Part A: iodine 150 µg
      ["selenium", 55, "µg", "label-nrv"], // Part A: selenium 55 µg
      ["vitaminA", 800, "µg", "label-nrv"], // Part A: vitamin A 800 µg
      ["vitaminD", 5, "µg", "label-nrv"], // Part A: vitamin D 5 µg
      ["vitaminE", 12, "mg", "label-nrv"], // Part A: vitamin E 12 mg
      ["vitaminK", 75, "µg", "label-nrv"], // Part A: vitamin K 75 µg
      ["vitaminC", 80, "mg", "label-nrv"], // Part A: vitamin C 80 mg
      ["thiamin", 1.1, "mg", "label-nrv"], // Part A: thiamin 1,1 mg
      ["riboflavin", 1.4, "mg", "label-nrv"], // Part A: riboflavin 1,4 mg
      ["niacin", 16, "mg", "label-nrv"], // Part A: niacin 16 mg
      ["vitaminB6", 1.4, "mg", "label-nrv"], // Part A: vitamin B6 1,4 mg
      ["folicAcid", 200, "µg", "label-nrv"], // Part A: folic acid 200 µg
      ["vitaminB12", 2.5, "µg", "label-nrv"], // Part A: vitamin B12 2,5 µg
    ]);
    expect(nutrientAmountText("sodium", 2400)).toBe("6 g");
    expect(en.names.folicAcid).toBe("Folic acid");
  });

  it("sets each sanity ceiling at 50 times the reference, and 300 g for fibre", () => {
    for (const d of NUTRIENTS) expect(d.ceiling).toBe(d.reference === null ? 300 : d.reference * 50);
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

/** The number in a shown amount or percentage: "1,999 mg" is 1999, "At least 99%" is 99. */
const numberIn = (text) => Number(text.match(/[\d,]*\.?\d+/)[0].replace(/,/g, ""));
/** The true figure as shown in its unit: sodium is shown as salt in grams. */
const trueShown = (id, amount) => (id === "sodium" ? saltGramsFromSodiumMg(amount) : amount);

describe("nutrients: never rounded up", () => {
  it("2,399 mg of sodium is under 6 g salt, and reads so", () => {
    const text = nutrientRowText(row(nutrientDay([food(500, { sodium: 2399 })]), "sodium"));
    expect(text).toMatchObject({ amount: "5.9 g of 6 g", detail: "99% of the reference intake" });
  });

  it("1,995 mg of potassium is 99%, not 100%", () => {
    expect(nutrientRowText(row(nutrientDay([food(500, { potassium: 1995 })]), "potassium")).detail).toBe("99% of the reference intake");
  });

  it("13.96 mg of iron reads 13.9 mg and 99%", () => {
    expect(nutrientRowText(row(nutrientDay([food(500, { iron: 13.96 })]), "iron"))).toMatchObject({ amount: "13.9 mg of 14 mg", detail: "99% of the reference intake" });
  });

  it("a partly tracked 1,999.6 mg is at least 1,999 mg, never 2,000", () => {
    const text = nutrientRowText(row(nutrientDay([food(500, { potassium: 1999.6 }), food(100, {})]), "potassium"));
    expect(text.amount).toBe("At least 1,999 mg of 2,000 mg");
    expect(text.detail).toBe("At least 99% of the reference intake. Partly tracked: 1 of 2 foods list this");
  });

  it("100% shows when the reference is reached exactly", () => {
    expect(nutrientRowText(row(nutrientDay([food(500, { potassium: 2000 })]), "potassium")).detail).toBe("100% of the reference intake");
    expect(nutrientRowText(row(nutrientDay([food(500, { sodium: 2400 })]), "sodium")).amount).toBe("6 g of 6 g");
  });

  it("takes off floating-point drift before rounding down: ten 0.1 µg read 1 µg", () => {
    const foods = Array.from({ length: 10 }, () => food(10, { vitaminB12: 0.1 }));
    const r = row(nutrientDay(foods), "vitaminB12");
    expect(r.amount).not.toBe(1); // 0.9999999999999999
    expect(nutrientAmountText("vitaminB12", r.amount)).toBe("1 µg");
    expect(floorTo(0.57, 2)).toBe(0.57);
    expect(floorTo(0.1 + 0.2, 1)).toBe(0.3);
    expect(shownPercent(0.29 + 0.0)).toBe(29);
  });

  it("rounds down at every precision shown", () => {
    expect(shownAmount(1999.6)).toBe(1999);
    expect(shownAmount(5.99)).toBe(5.9);
    expect(shownAmount(0.129)).toBe(0.12);
    expect(shownAmount(0.0459)).toBe(0.045);
    expect(shownAmount(0)).toBe(0);
    expect(shownPercent(0.999)).toBe(99);
    expect(shownPercent(1)).toBe(100);
  });

  it("the shown amount and percentage never exceed the true ones, and a day under the reference never shows 100% (property)", () => {
    const r = rng(2024);
    for (let run = 0; run < 400; run++) {
      const foods = Array.from({ length: 1 + Math.floor(r() * 8) }, () => randomFood(r));
      for (const x of nutrientDay(foods)) {
        if (x.amount === null) continue;
        const text = nutrientRowText(x);
        const shown = numberIn(text.amount.replace(/^At least /, ""));
        expect(shown).toBeLessThanOrEqual(trueShown(x.id, x.amount) + 1e-9);
        if (x.share !== null) {
          const percent = numberIn(text.detail);
          expect(percent).toBeLessThanOrEqual(x.share * 100 + 1e-9);
          if (x.amount < nutrientDef(x.id).reference) expect(percent).toBeLessThan(100);
        }
      }
    }
  });

  it("the edges just under the reference never read as reached (property)", () => {
    for (const d of NUTRIENTS.filter((n) => n.reference !== null)) {
      for (const gap of [1e-6, 1e-3, 0.01, 0.4, 0.5, 0.6]) {
        const amount = d.reference * (1 - gap / 100);
        const text = nutrientRowText(row(nutrientDay([food(100, { [d.id]: amount })]), d.id));
        expect(numberIn(text.detail)).toBeLessThan(100);
      }
    }
  });
});

describe("nutrients: broken figures are not figures", () => {
  it("reads decimal text only", () => {
    expect(parseDecimal("12")).toBe(12);
    expect(parseDecimal(" 0.5 ")).toBe(0.5);
    expect(parseDecimal("1,5")).toBe(1.5);
    expect(parseDecimal(".5")).toBe(0.5);
    for (const bad of ["0x10", "1e2", "12 mg", "", " ", "-1", "Infinity", "NaN", "1.2.3", "0b11"]) expect(parseDecimal(bad)).toBeNaN();
  });

  it("Open Food Facts: hex, exponent text, negative, NaN, infinite and over 100 g per 100 g are not listed", () => {
    const v = offNutrientValues({
      sodium_100g: "0x10", sugars_100g: "1e2", "saturated-fat_100g": -0.5, fiber_100g: Number.NaN, potassium_100g: Number.POSITIVE_INFINITY,
      "vitamin-d_100g": 1e9, calcium_100g: 100.01, iron_100g: 100,
    });
    expect(Object.keys(v)).toEqual(["iron"]);
    expect(v.iron).toBe(100000);
    expect(MAX_GRAMS_PER_100G).toBe(100);
  });

  it("Open Food Facts: a salt figure over 100 g per 100 g gives no sodium", () => {
    expect("sodium" in offNutrientValues({ salt_100g: 400 })).toBe(false);
    expect("sodium" in offNutrientValues({ salt_100g: "0x10" })).toBe(false);
  });

  it("one food above the ceiling is read as not listed, so the day is partly tracked by the rest", () => {
    const r = row(nutrientDay([food(100, { sugars: 1e12 }), food(100, { sugars: 10 })]), "sugars");
    expect(r).toMatchObject({ state: "partly", amount: 10, known: 1, count: 2 });
    expect(row(nutrientDay([food(100, { sugars: 1e12 })]), "sugars")).toMatchObject({ state: "noData", amount: null });
  });

  it("a day whose figures add up past the ceiling is partly tracked, with no number", () => {
    const each = nutrientDef("vitaminD").ceiling * 0.6;
    const r = row(nutrientDay([food(100, { vitaminD: each }), food(100, { vitaminD: each })]), "vitaminD");
    expect(r).toMatchObject({ state: "partly", amount: null, share: null, known: 2, count: 2 });
    expect(nutrientRowText(r)).toMatchObject({ amount: "Not tracked", detail: "Partly tracked: 2 of 2 foods list this" });
  });

  it("a figure exactly at the ceiling still counts", () => {
    const at = nutrientDef("iron").ceiling;
    expect(row(nutrientDay([food(100, { iron: at })]), "iron")).toMatchObject({ state: "complete", amount: at });
  });

  it("the supplement check refuses hex and exponent text", () => {
    expect(supplementErrors({ name: "Creatine", amount: "0x10", unit: "g" }).amount).toBe("Enter more than 0 and up to 100 g");
    expect(supplementErrors({ name: "Creatine", amount: "1e2", unit: "mg" }).amount).toBe("Enter more than 0 and up to 100 g");
  });

  it("creatine leaves out entries over 100 g and broken amounts", () => {
    const day = creatineDay({ supplements: [{ name: "Creatine", amount: 5000, unit: "g" }, { name: "Creatine", amount: Number.NaN, unit: "g" }, { name: "Creatine", amount: 5, unit: "g" }], cans: 0, canCreatineGrams: null });
    expect(day.grams).toBe(5);
  });

  it("cans with an approved figure of 0 read as none logged, not 0 g", () => {
    const day = creatineDay({ supplements: [], cans: 2, canCreatineGrams: 0 });
    expect(day.grams).toBeNull();
    expect(creatineText(day).amount).toBe("No creatine logged today");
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
    // 3.75 g reads 3.7 g: never rounded up.
    expect(creatineText(day)).toEqual({ amount: "3.7 g logged today", cans: null });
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
    const creatineLines = [
      creatineText(creatineDay({ supplements: [], cans: 0, canCreatineGrams: null })),
      creatineText(creatineDay({ supplements: [{ name: "Creatine", amount: 5, unit: "g" }], cans: 1, canCreatineGrams: null })),
      creatineText(creatineDay({ supplements: [], cans: 3, canCreatineGrams: null })),
    ].flatMap((x) => [x.amount, x.cans]).filter(Boolean);
    const errorLines = [supplementErrors({ name: "", amount: "", unit: "g" }), supplementErrors({ name: "x".repeat(61), amount: "0x10", unit: "g" })].flatMap(Object.values).filter(Boolean);
    for (const line of [...creatineLines, ...errorLines]) expect({ line, hits: claimsIn(line) }).toEqual({ line, hits: [] });
  });

  it("uses no em dashes, no straight quotes and no emoji", () => {
    for (const line of leaves(en)) {
      expect(line).not.toMatch(/—/);
      expect(line).not.toMatch(/['"]/);
      expect(line).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it("the banned list catches the claims it is for", () => {
    for (const claim of [
      "Boosts your immune system", "You are deficient in iron", "Good for healthy bones", "Low in vitamin D", "Aim for 30 g", "Supports energy", "Helps muscle recovery",
      "Get enough", "Keeps you strong", "Recommended daily amount", "Excess salt", "Stay under the limit", "Essential for your body",
      "Your body uses it", "Daily value", "Safe amount", "Vital for you", "Nourishes you", "For your wellbeing", "A deficit today",
    ]) {
      expect(claimsIn(claim).length).toBeGreaterThan(0);
    }
  });
});
