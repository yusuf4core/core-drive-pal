// Wider nutrient tracking (4Core Plus, the owner's request of 26 December 2026): vitamins, minerals, salt, sugars,
// saturated fat and fibre for the day, each against the reference intake on UK food labels, and creatine as an amount
// only. Pure, with explicit .ts imports for Deno. Stage 1 of 3: nothing reads this yet, no screen shows it.
//
// The rules, each held by packages/core/tests/nutrients.test.mjs:
// - Missing is not zero. A food that does not list a nutrient leaves it out (undefined); a listed 0 is a real 0. A day
//   is "complete" only when every food logged lists it; when some do, the total is shown as "at least" that much and
//   the day is "partly tracked"; when none do, there is no number at all. A partly tracked day is never complete.
// - Never rounded up (beyond floating-point drift, see settle): amounts and percentages are shown rounded down at the
//   precision shown, at most 3 decimal places, so an "at least" figure is a true floor, and 100% shows only when the
//   reference is really reached.
// - Broken figures are not figures: negative, not a number, text that is not plain decimal, over 100 g per 100 g of
//   food, or more than the logged food itself weighs, are read as not listed, and the count of foods that list it
//   drops with them, so the words stay true. There is no other ceiling: a large true total is shown as it is.
// - Reference intakes are the label set (Regulation (EU) No 1169/2011, Annex XIII, as it applies in the UK): one adult
//   figure each, the same one a food packet's "% RI" uses. A figure not certain from that table stays null, and the
//   row shows the amount alone until a reviewer has checked it (NUTRIENT_REFERENCES_TO_CONFIRM lists them).
// - Plain words only: an amount, the reference and a share. Never good, low, high, deficient, or what a nutrient does.
//   Going over 100% is shown as the number it is, with no colour, warning or advice.
// - Caffeine is not here: it keeps its own free line on Fuel (400 mg, data.ts caffeineState), so it is never counted
//   twice or said two ways.
// - Creatine is an amount only: no reference, no target, no share, no claim. It comes from the supplement log, and from
//   4Core cans only once the owner supplies approved can data (canCreatineGrams, null until then).
// - The card is Plus, for adults: under 18s get nothing (nutrientsCardMode), free adults a preview.
import { formatNumber, t } from "./i18n.ts";
import type { LogEntry } from "./log.ts";
import { PLUS_MIN_AGE } from "./plus.ts";

export type NutrientUnit = "g" | "mg" | "µg";

/** Every nutrient the card can show, in the order it shows them. Sodium is kept in mg and shown as salt in g. */
export const NUTRIENT_IDS = [
  "sodium", "sugars", "satFat", "fibre",
  "potassium", "calcium", "iron", "magnesium", "zinc", "phosphorus", "iodine", "selenium",
  "vitaminA", "vitaminD", "vitaminE", "vitaminK", "vitaminC", "thiamin", "riboflavin", "niacin", "vitaminB6", "folicAcid", "vitaminB12",
] as const;
export type NutrientId = (typeof NUTRIENT_IDS)[number];

/**
 * Where a food's figures for a nutrient can come from today (26 December 2026), before any new data work:
 * - "both": our UK list holds it for every food and UK labels must list it, so Open Food Facts mostly has it too;
 * - "some": our UK list holds it, but labels need not list it, so Open Food Facts often lacks it;
 * - "fortified": only foods whose label lists it (fortified cereals, plant drinks, supplements) on Open Food Facts;
 *   our UK list has none.
 */
export type NutrientData = "both" | "some" | "fortified";

/** Where a reference figure comes from: the label set's Part B or Part A, or (fibre, which labels have no figure for) SACN. */
export type ReferenceSource = "label-ri" | "label-nrv" | "sacn";

export type NutrientDef = {
  id: NutrientId;
  /** The unit the figure is kept and added up in. */
  unit: NutrientUnit;
  /** The adult reference intake in `unit`, or null while it waits for a reviewer to check it against its source. */
  reference: number | null;
  source: ReferenceSource;
  data: NutrientData;
  /** The Open Food Facts nutriment name, read as `<name>_100g` (grams per 100 g). See OFF_FIELDS_TO_CONFIRM. */
  off: string;
};

/**
 * The definitions. Reference figures are the UK label set (Annex XIII): Part B for salt, sugars and saturates (the
 * "reference intakes for energy and selected nutrients", an adult's), Part A for vitamins and minerals (the "nutrient
 * reference values"). Salt's 6 g is kept as sodium: 6 g salt is 2,400 mg sodium (salt = sodium x 2.5, Annex I).
 * Fibre has no label figure; its reference is null until the owner picks one (see NUTRIENT_REFERENCES_TO_CONFIRM).
 */
export const NUTRIENTS: readonly NutrientDef[] = [
  { id: "sodium", unit: "mg", reference: 2400, source: "label-ri", data: "both", off: "sodium" },
  { id: "sugars", unit: "g", reference: 90, source: "label-ri", data: "both", off: "sugars" },
  { id: "satFat", unit: "g", reference: 20, source: "label-ri", data: "both", off: "saturated-fat" },
  { id: "fibre", unit: "g", reference: null, source: "sacn", data: "some", off: "fiber" },
  { id: "potassium", unit: "mg", reference: 2000, source: "label-nrv", data: "some", off: "potassium" },
  { id: "calcium", unit: "mg", reference: 800, source: "label-nrv", data: "fortified", off: "calcium" },
  { id: "iron", unit: "mg", reference: 14, source: "label-nrv", data: "fortified", off: "iron" },
  { id: "magnesium", unit: "mg", reference: 375, source: "label-nrv", data: "fortified", off: "magnesium" },
  { id: "zinc", unit: "mg", reference: 10, source: "label-nrv", data: "fortified", off: "zinc" },
  { id: "phosphorus", unit: "mg", reference: 700, source: "label-nrv", data: "fortified", off: "phosphorus" },
  { id: "iodine", unit: "µg", reference: 150, source: "label-nrv", data: "fortified", off: "iodine" },
  { id: "selenium", unit: "µg", reference: 55, source: "label-nrv", data: "fortified", off: "selenium" },
  { id: "vitaminA", unit: "µg", reference: 800, source: "label-nrv", data: "fortified", off: "vitamin-a" },
  { id: "vitaminD", unit: "µg", reference: 5, source: "label-nrv", data: "fortified", off: "vitamin-d" },
  { id: "vitaminE", unit: "mg", reference: 12, source: "label-nrv", data: "fortified", off: "vitamin-e" },
  { id: "vitaminK", unit: "µg", reference: 75, source: "label-nrv", data: "fortified", off: "vitamin-k" },
  { id: "vitaminC", unit: "mg", reference: 80, source: "label-nrv", data: "fortified", off: "vitamin-c" },
  { id: "thiamin", unit: "mg", reference: 1.1, source: "label-nrv", data: "fortified", off: "vitamin-b1" },
  { id: "riboflavin", unit: "mg", reference: 1.4, source: "label-nrv", data: "fortified", off: "vitamin-b2" },
  { id: "niacin", unit: "mg", reference: 16, source: "label-nrv", data: "fortified", off: "vitamin-pp" },
  { id: "vitaminB6", unit: "mg", reference: 1.4, source: "label-nrv", data: "fortified", off: "vitamin-b6" },
  // The table names this row folic acid, and Open Food Facts keeps folic acid as vitamin-b9. Total folates are a
  // separate field there (folates), not read here: a question for stage 2.
  { id: "folicAcid", unit: "µg", reference: 200, source: "label-nrv", data: "fortified", off: "vitamin-b9" },
  { id: "vitaminB12", unit: "µg", reference: 2.5, source: "label-nrv", data: "fortified", off: "vitamin-b12" },
];

const DEF = new Map(NUTRIENTS.map((d) => [d.id, d]));
export const nutrientDef = (id: NutrientId): NutrientDef => DEF.get(id)!;

/**
 * Reference figures left out of the code (null above) until a reviewer checks them against the named table.
 * Fibre: labels have no figure; the table is SACN, Carbohydrates and Health (2015), its adult recommendation.
 */
export const NUTRIENT_REFERENCES_TO_CONFIRM: ReadonlyArray<{ id: NutrientId; table: string }> = [
  { id: "fibre", table: "sacn-carbohydrates-and-health-2015" },
];

/** Open Food Facts nutriment names the repository had no record of before this file: check against its documentation. */
export const OFF_FIELDS_TO_CONFIRM: readonly string[] = NUTRIENTS.map((d) => d.off).filter((f) => !["sodium", "sugars", "saturated-fat", "fiber", "potassium"].includes(f));

// ---------------------------------------------------------------- A food's figures

/** One food's figures for the portion logged. A nutrient left out is not known; 0 is a real 0. */
export type NutrientValues = Partial<Record<NutrientId, number>>;

/**
 * A food as the day total reads it: its calories (to weigh how much of the day is covered), how much was logged in
 * grams (millilitres counted as grams; null when not known) and its figures for that amount.
 */
export type NutrientFood = { kcal: number; grams: number | null; values: NutrientValues };

/** A figure that can be added: a finite number, 0 or more. Anything else is read as not known, never as 0. */
const known = (v: number | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/**
 * The most one logged food can weigh, in grams: the app's own bound on a logged amount. A portion is at most 50
 * servings, or 5,000 g or ml (draftErrors in fuel.ts), and a serving at most 5,000 g (manualFood in fuel.ts), so
 * 50 x 5,000 g. A weight that is missing, broken or above this is read as this bound.
 */
export const ENTRY_MAX_GRAMS = 50 * 5000;

/** The weight a figure is checked against: the food's own, within the app's bound. */
export function entryWeightGrams(grams: number | null | undefined): number {
  return typeof grams === "number" && Number.isFinite(grams) && grams > 0 && grams <= ENTRY_MAX_GRAMS ? grams : ENTRY_MAX_GRAMS;
}

/**
 * A figure that can be real for this food: known, and no heavier than the food it is in. That is the one limit that is
 * physically true; there is no ceiling on what a real food may hold (liver, seaweed and Brazil nuts pass 100% easily).
 */
const possible = (id: NutrientId, v: number | undefined, grams: number | null): v is number =>
  known(v) && convertUnit(v, nutrientDef(id).unit, "g") <= entryWeightGrams(grams);

/**
 * A logged food's weight in grams: the amount for grams and millilitres, servings times the serving's weight, or null
 * when the serving's weight is not known.
 */
export function logEntryGrams(entry: Pick<LogEntry, "qty" | "unit" | "amount" | "servingGrams">): number | null {
  if ((entry.unit === "g" || entry.unit === "ml") && typeof entry.amount === "number") return entry.amount;
  if (typeof entry.servingGrams === "number" && entry.servingGrams > 0) return entry.qty * entry.servingGrams;
  return null;
}

/**
 * A number typed as decimal text: "12", "0.5", "1,5" (a decimal comma), ".5". Anything else, such as "0x10", "1e2",
 * "12 mg" or "", is NaN, so it can never be read as a figure.
 */
export function parseDecimal(text: string): number {
  const s = text.trim().replace(",", ".");
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) ? Number(s) : Number.NaN;
}

/** The most of any nutrient 100 g of food can hold: 100 g. A larger `_100g` figure is a broken one. */
export const MAX_GRAMS_PER_100G = 100;

const MG_PER: Record<NutrientUnit, number> = { g: 1000, mg: 1, "µg": 0.001 };

/** A figure from one unit in another: 1.2 g is 1200 mg. */
export function convertUnit(value: number, from: NutrientUnit, to: NutrientUnit): number {
  return (value * MG_PER[from]) / MG_PER[to];
}

/** Salt from sodium, as UK labels count it: salt = sodium x 2.5 (Regulation 1169/2011, Annex I). */
export const saltGramsFromSodiumMg = (mg: number): number => (mg * 2.5) / 1000;
export const sodiumMgFromSaltGrams = (g: number): number => (g / 2.5) * 1000;

/**
 * A food's figures per 100 g from an Open Food Facts `nutriments` object, in our units. A field that is missing, empty
 * not decimal text, negative, or over 100 g per 100 g (which no food can hold) is left out (not known), unlike the
 * older parser in open-food-facts.ts, which reads it as 0. Open Food Facts keeps `_100g` figures in grams; sodium
 * falls back to salt / 2.5 when only salt is given.
 */
export function offNutrientValues(nutriments: Record<string, unknown>): NutrientValues {
  const read = (field: string): number | undefined => {
    const raw = nutriments[`${field}_100g`];
    const n = typeof raw === "number" ? raw : typeof raw === "string" ? parseDecimal(raw) : Number.NaN;
    return Number.isFinite(n) && n >= 0 && n <= MAX_GRAMS_PER_100G ? n : undefined;
  };
  const out: NutrientValues = {};
  for (const d of NUTRIENTS) {
    let grams = read(d.off);
    if (grams === undefined && d.id === "sodium") {
      const salt = read("salt");
      if (salt !== undefined) grams = salt / 2.5;
    }
    if (grams !== undefined) out[d.id] = convertUnit(grams, "g", d.unit);
  }
  return out;
}

/** Figures per 100 g for the amount eaten: 250 g of a food is 2.5 times its per-100 g figures. */
export function scaleNutrientValues(per100g: NutrientValues, grams: number): NutrientValues {
  const out: NutrientValues = {};
  if (!(Number.isFinite(grams) && grams >= 0)) return out;
  for (const id of NUTRIENT_IDS) {
    const v = per100g[id];
    if (known(v)) out[id] = (v * grams) / 100;
  }
  return out;
}

/** The ids of our own UK foods list (foods.ts UK_FOODS and the shared foods catalogue): "uk-chicken-breast". */
const UK_LIST_ID = /^uk-/;

/**
 * What a food logged before this work can be trusted for. Food logs keep sugars, saturated fat, fibre, sodium and
 * potassium as columns that default to 0, so a 0 may mean "not listed" (quick add, a food typed in by hand, Open Food
 * Facts with the field missing, a 4Core can). Only foods from our UK list are known to carry all five; every other
 * logged food counts as not listing them, so an older day is never read as complete when it is not.
 */
export function legacyEntryValues(entry: Pick<LogEntry, "kind" | "foodId" | "source" | "nutrients">): NutrientValues {
  if (entry.kind !== "food" || entry.source === "quick-add" || !entry.foodId || !UK_LIST_ID.test(entry.foodId)) return {};
  const n = entry.nutrients;
  const out: NutrientValues = {};
  const put = (id: NutrientId, v: number) => { if (known(v)) out[id] = v; };
  put("sugars", n.sugar);
  put("satFat", n.satFat);
  put("fibre", n.fibre);
  put("sodium", n.sodium);
  put("potassium", n.potassium);
  return out;
}

// ---------------------------------------------------------------- The day

/**
 * - empty: nothing logged, so nothing to say;
 * - complete: every food lists it, so the total is the day's;
 * - partly: some do, so the total is at least this much;
 * - noData: none do, so there is no number.
 */
export type NutrientState = "empty" | "complete" | "partly" | "noData";

export type NutrientDayRow = {
  id: NutrientId;
  unit: NutrientUnit;
  state: NutrientState;
  /**
   * The sum of the figures that are known, in `unit`, with no ceiling: a large true total is the total. Null exactly
   * when there are none (empty or noData).
   */
  amount: number | null;
  /** Foods that list it, and foods logged. */
  known: number;
  count: number;
  /** The share of the day's calories from foods that list it, 0 to 1 (by count when the day has no calories). */
  coveredShare: number;
  /** amount / reference: exact when complete, a floor when partly, null otherwise or with no reference. Not capped at 1. */
  share: number | null;
};

/** Each nutrient for a day of logged foods, in NUTRIENT_IDS order. */
export function nutrientDay(foods: readonly NutrientFood[]): NutrientDayRow[] {
  const count = foods.length;
  const kcalOf = (f: NutrientFood) => (Number.isFinite(f.kcal) && f.kcal > 0 ? f.kcal : 0);
  const totalKcal = foods.reduce((s, f) => s + kcalOf(f), 0);
  return NUTRIENTS.map((d) => {
    let amount = 0;
    let knownCount = 0;
    let knownKcal = 0;
    for (const f of foods) {
      const v = f.values[d.id];
      // A broken figure (negative, not a number, or heavier than the food it is in) is read as not listed, and the
      // food is not counted as listing it, so "1 of 2 foods list this" stays true.
      if (!possible(d.id, v, f.grams)) continue;
      amount += v;
      knownCount += 1;
      knownKcal += kcalOf(f);
    }
    const state: NutrientState = count === 0 ? "empty" : knownCount === 0 ? "noData" : knownCount === count ? "complete" : "partly";
    const has = state === "complete" || state === "partly";
    const coveredShare = count === 0 ? 0 : totalKcal > 0 ? knownKcal / totalKcal : knownCount / count;
    return {
      id: d.id,
      unit: d.unit,
      state,
      amount: has ? amount : null,
      known: knownCount,
      count,
      coveredShare,
      share: has && d.reference ? amount / d.reference : null,
    };
  });
}

/** The nutrients worth a row at launch: those with figures in our own list or on every UK label. */
export const launchNutrients = (): NutrientId[] => NUTRIENTS.filter((d) => d.data !== "fortified").map((d) => d.id);

// ---------------------------------------------------------------- Words

/**
 * A number with the last few binary digits of drift taken off: ten 0.1 µg add up to 0.9999999999999999, which is 1.
 * It rounds to the nearest value at twelve significant figures, so it can lift a value by at most half a unit in the
 * twelfth significant figure, and no further. So "never rounded up" means never beyond that drift, and 100% can show
 * only for an amount within that distance of the reference. Stored figures have one or two decimal places, far
 * coarser, so only arithmetic drift is ever lifted.
 */
const settle = (n: number): number => Number(n.toPrecision(12));

/**
 * The most decimal places any amount is shown with. Within every Intl limit (ECMA-402 allowed 0 to 20 fraction
 * digits before 2023 and 0 to 100 since; Hermes formats through the platform's own formatter), so formatNumber cannot
 * throw. A real amount smaller than this shows as 0 of its unit, which is a true floor.
 */
export const MAX_SHOWN_DECIMALS = 3;

/** The figure rounded DOWN to `decimals` places, so what is shown is never more than what the foods hold. */
export function floorTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.floor(settle(settle(value) * f)) / f;
}

/**
 * How many decimal places an amount is shown with: none from 100, one from 1, two significant figures below that, and
 * never more than MAX_SHOWN_DECIMALS.
 */
function amountDecimals(value: number): number {
  if (value >= 100) return 0;
  if (value >= 1) return 1;
  return Math.min(MAX_SHOWN_DECIMALS, 1 - Math.floor(Math.log10(value)));
}

/** An amount as shown, rounded down: 1,999.6 is 1,999, 5.99 is 5.9, 0.129 is 0.12. Never more than the true figure. */
export function shownAmount(value: number): number {
  const v = settle(value);
  if (!(v > 0)) return 0;
  return floorTo(v, amountDecimals(v));
}

function amountNumber(value: number): string {
  const v = settle(value);
  if (!(v > 0)) return formatNumber(0);
  const decimals = amountDecimals(v);
  return formatNumber(floorTo(v, decimals), { maximumFractionDigits: decimals, minimumFractionDigits: 0 });
}

/** A share as a whole per cent, rounded down: 99.9% is 99%, so 100% shows only when the reference is really reached. */
export const shownPercent = (share: number): number => Math.max(0, Math.floor(settle(settle(share) * 100)));

/** An amount with its unit: "450 mg", "2.5 µg". Sodium is shown as salt in grams: 400 mg sodium is "1 g". */
export function nutrientAmountText(id: NutrientId, amount: number): string {
  if (id === "sodium") return t("nutrients:units.g", { value: amountNumber(saltGramsFromSodiumMg(amount)) });
  const unit = nutrientDef(id).unit;
  return t(`nutrients:units.${unit}`, { value: amountNumber(amount) });
}

export const nutrientName = (id: NutrientId): string => t(`nutrients:names.${id}`);

const percentText = (share: number) => formatNumber(shownPercent(share) / 100, { style: "percent", maximumFractionDigits: 0 });

export type NutrientRowText = { name: string; amount: string; detail: string | null; spoken: string };

/** The words for one row, or null when nothing is logged. Never "good", "low", "high" or advice: amounts and shares. */
export function nutrientRowText(row: NutrientDayRow): NutrientRowText | null {
  if (row.state === "empty") return null;
  const name = nutrientName(row.id);
  const ref = nutrientDef(row.id).reference;
  const reference = ref !== null ? nutrientAmountText(row.id, ref) : null;
  let amount: string;
  let detail: string | null;
  if (row.state === "noData") {
    amount = t("nutrients:row.notTracked");
    detail = t("nutrients:row.noData", { count: row.count });
  } else {
    // Complete and partly always carry an amount (nutrientDay), so "Not tracked" only ever comes with "doesn’t list".
    const value = nutrientAmountText(row.id, row.amount ?? 0);
    const complete = row.state === "complete";
    amount = reference
      ? t(complete ? "nutrients:row.completeOf" : "nutrients:row.atLeastOf", { amount: value, reference })
      : t(complete ? "nutrients:row.complete" : "nutrients:row.atLeast", { amount: value });
    const share = row.share !== null ? t(complete ? "nutrients:row.share" : "nutrients:row.shareAtLeast", { percent: percentText(row.share) }) : null;
    const partly = complete ? null : t("nutrients:row.partly", { known: row.known, count: row.count });
    detail = [share, partly].filter(Boolean).join(". ") || null;
  }
  return { name, amount, detail, spoken: t("nutrients:row.spoken", { name, amount, detail: detail ?? "" }).trim() };
}

// ---------------------------------------------------------------- Creatine: an amount only

export type SupplementUnit = "g" | "mg";
/** One supplement logged: a name and an amount, nothing else. */
export type SupplementEntry = { name: string; amount: number; unit: SupplementUnit };

export const SUPPLEMENT_NAME_MAX = 60;
/** The most one entry may be, in grams. */
export const SUPPLEMENT_MAX_GRAMS = 100;

const CREATINE = /\bcreatine\b/i;
/** Whether a supplement counts as creatine: its name says so ("Creatine monohydrate", "creatine HCl"). */
export const isCreatine = (name: string): boolean => CREATINE.test(name);

/** What is wrong with a supplement entry, if anything. */
export function supplementErrors(input: { name: string; amount: string; unit: SupplementUnit }): { name: string | null; amount: string | null } {
  const name = input.name.trim();
  const raw = input.amount.trim();
  const grams = convertUnit(parseDecimal(raw), input.unit, "g");
  return {
    name: !name ? t("nutrients:supplement.nameMissing") : name.length > SUPPLEMENT_NAME_MAX ? t("nutrients:supplement.nameTooLong") : null,
    amount: raw === "" ? t("nutrients:supplement.amountMissing") : !(Number.isFinite(grams) && grams > 0 && grams <= SUPPLEMENT_MAX_GRAMS) ? t("nutrients:supplement.amountRange") : null,
  };
}

export type CreatineDay = {
  /** Grams logged today, or null when nothing with creatine was logged. */
  grams: number | null;
  fromSupplements: number;
  fromCans: number;
  /** 4Core cans logged while there is no approved can figure: not counted, and said so. */
  cansNotCounted: number;
};

/**
 * Creatine for the day: an amount, never a target or a share. From supplements named creatine, and from 4Core cans
 * only when `canCreatineGrams` is an approved per-can figure (null until the owner supplies one).
 */
export function creatineDay(input: { supplements: readonly SupplementEntry[]; cans: number; canCreatineGrams: number | null }): CreatineDay {
  // An entry over 100 g, like any broken figure, is not counted (supplementErrors refuses it on the way in too).
  const counted = input.supplements.filter((s) => isCreatine(s.name) && known(s.amount) && s.amount > 0 && convertUnit(s.amount, s.unit, "g") <= SUPPLEMENT_MAX_GRAMS);
  const fromSupplements = counted.reduce((sum, s) => sum + convertUnit(s.amount, s.unit, "g"), 0);
  const cans = Number.isFinite(input.cans) && input.cans > 0 ? input.cans : 0;
  const perCan = input.canCreatineGrams !== null && known(input.canCreatineGrams) ? input.canCreatineGrams : null;
  const fromCans = perCan !== null ? cans * perCan : 0;
  // Cans with an approved figure of 0 hold no creatine: that is "none logged", not "0 g".
  const any = counted.length > 0 || fromCans > 0;
  return { grams: any ? fromSupplements + fromCans : null, fromSupplements, fromCans, cansNotCounted: perCan === null ? cans : 0 };
}

/** The creatine line: "5 g logged today", or "No creatine logged today". */
export function creatineText(day: CreatineDay): { amount: string; cans: string | null } {
  const amount = day.grams === null
    ? t("nutrients:creatine.none")
    : t("nutrients:creatine.amount", { amount: t("nutrients:units.g", { value: amountNumber(day.grams) }) });
  return { amount, cans: day.cansNotCounted > 0 ? t("nutrients:creatine.cansNotCounted", { count: day.cansNotCounted }) : null };
}

// ---------------------------------------------------------------- Who sees the card

/**
 * - none: under 18, age unknown, the flag off, or Plus not known yet: nothing at all, not even a preview;
 * - preview: an adult without Plus: one preview card, with made-up figures, that opens the paywall when tapped;
 * - full: an adult with Plus.
 */
export type NutrientsCardMode = "none" | "preview" | "full";

export function nutrientsCardMode(x: { available: boolean; age: number; hasPlus: boolean | null }): NutrientsCardMode {
  if (!x.available) return "none";
  if (!(Number.isFinite(x.age) && x.age >= PLUS_MIN_AGE)) return "none";
  if (x.hasPlus === null) return "none";
  return x.hasPlus ? "full" : "preview";
}

export type NutrientsCard = { rows: NutrientDayRow[]; creatine: CreatineDay };

/** The Plus card's content, or null for anyone who may not see it: under 18s get nothing, whatever else is true. */
export function nutrientsCard(x: {
  available: boolean;
  age: number;
  hasPlus: boolean | null;
  foods: readonly NutrientFood[];
  supplements: readonly SupplementEntry[];
  cans: number;
  canCreatineGrams: number | null;
}): NutrientsCard | null {
  if (nutrientsCardMode(x) !== "full") return null;
  return { rows: nutrientDay(x.foods), creatine: creatineDay(x) };
}
