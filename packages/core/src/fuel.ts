// Fuel: the rules behind the + Log sheet and the Fuel tab. Slots, day totals, food drafts that can be edited before
// saving, copying meals, recent foods, unified search, quick add, water amounts and barcodes. Pure: no React, no I/O.
import { FALLBACK_LANGUAGE, t as tx, locale, translate } from "./i18n.ts";
import { buildCores, CAN_FLUID_ML, hydrationTotalMl, type CoreId } from "./cores.ts";
import { waterPercent } from "./water-units.ts";
import { EXERCISES } from "./exercises.ts";
import { importedKcalAdded, type DailyTargets, type UserProfile } from "./goals.ts";
import { profileDayTargets } from "./plan-nutrition.ts";
import { UK_FOODS, emptyNutrients, nutrientsForItem, scaleNutrients, sumNutrients, type FoodItem, type Nutrients } from "./foods.ts";
import type { LogEntry, LogSource, MealType, PortionUnit, SavedMeal, SavedMealItem } from "./log.ts";
import { fmtPortion, massUnitOf, parseServingLabel, servingsCount, servingsText, spaceUnits } from "./portion.ts";
import { mlToFlOz, type LiquidUnit } from "./units.ts";
import { spokenLine } from "./spoken-text.ts";

// ---------------------------------------------------------------- Slots and days

export type Slot = "breakfast" | "lunch" | "dinner" | "snacks";
export const SLOTS: Array<{ id: Slot; label: string }> = [
  { id: "breakfast", get label() { return tx("fuel:fuel.breakfast"); } },
  { id: "lunch", get label() { return tx("fuel:fuel.lunch"); } },
  { id: "dinner", get label() { return tx("fuel:fuel.dinner"); } },
  { id: "snacks", get label() { return tx("fuel:fuel.snacks"); } },
];

export const slotLabel = (slot: Slot) => SLOTS.find((s) => s.id === slot)?.label ?? tx("fuel:fuel.snacks");

/** Fuel shows four slots. Food logged before or after training is a snack. */
export function slotOf(meal: MealType): Slot {
  return meal === "breakfast" || meal === "lunch" || meal === "dinner" ? meal : "snacks";
}

/** The slot a member is most likely logging at this hour. */
export function slotForHour(hour: number): Slot {
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 17 && hour < 22) return "dinner";
  return "snacks";
}

/** YYYY-MM-DD for the day before. Calendar maths only, so it is the same in every time zone. */
export function previousDay(date: string, days = 1): string {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - days));
  return t.toISOString().slice(0, 10);
}

/** HH:MM in local time. */
export function clockTime(now: Date): string {
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export type SlotSummary = { slot: Slot; label: string; entries: LogEntry[]; kcal: number; protein: number };
export type FuelDay = { date: string; slots: SlotSummary[]; total: Nutrients; count: number };

const byTime = (a: LogEntry, b: LogEntry) => (a.date + a.time).localeCompare(b.date + b.time);

/** A day's food by slot, with calories and protein per slot and the day's totals. */
export function fuelDay(log: LogEntry[], date: string): FuelDay {
  const day = log.filter((e) => e.date === date).sort(byTime);
  const slots = SLOTS.map(({ id, label }) => {
    const entries = day.filter((e) => slotOf(e.meal) === id);
    const t = sumNutrients(entries.map((e) => e.nutrients));
    return { slot: id, label, entries, kcal: t.kcal, protein: t.protein };
  });
  return { date, slots, total: sumNutrients(day.map((e) => e.nutrients)), count: day.length };
}

export type Progress = { value: number; target: number; pct: number; left: number; over: boolean };

/** How far a total is towards a target. pct is capped at 100 for bars; left is never negative. */
export function progress(value: number, target: number): Progress {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return { value, target, pct, left: Math.max(0, Math.round(target - value)), over: target > 0 && value > target };
}

// ---------------------------------------------------------------- Drafts: what the confirm sheet edits

/** A food about to be logged. Every way of adding food makes drafts, and the confirm sheet edits them. */
export type FoodDraft = {
  key: string;
  name: string;
  brand?: string;
  kind: "food" | "4core";
  sku?: string;
  /** Catalogue id, "saved:<uuid>" or "off:<barcode>". */
  foodId?: string;
  barcode?: string;
  /** The label of one serving, such as "1 bowl (80 g)". */
  servingLabel: string;
  /** Grams (or millilitres) in one serving, when known. Needed for the g and ml units. */
  servingGrams?: number;
  /** Nutrients in one serving. */
  perServing: Nutrients;
  unit: PortionUnit;
  amount: number;
  source: LogSource;
  /** True when the food came from a shared database (our catalogue or Open Food Facts), not the member. */
  shared: boolean;
  /** The draft as it was opened, to tell whether anything was changed. */
  origin: { name: string; unit: PortionUnit; amount: number; perServing: Nutrients };
};

let draftCounter = 0;
const nextKey = () => `draft-${++draftCounter}`;

function finish(d: Omit<FoodDraft, "origin" | "key">, key?: string): FoodDraft {
  return { ...d, key: key ?? nextKey(), origin: { name: d.name, unit: d.unit, amount: d.amount, perServing: { ...d.perServing } } };
}

/** A draft for a food from search, the catalogue, Open Food Facts or the member's saved foods. */
export function draftFromFood(item: FoodItem, source: LogSource, opts: { shared?: boolean; foodId?: string } = {}): FoodDraft {
  return finish({
    name: item.name,
    ...(item.brand ? { brand: item.brand } : {}),
    kind: "food",
    foodId: opts.foodId ?? (item.id.startsWith("off-") ? `off:${item.barcode ?? item.id.slice(4)}` : item.id),
    ...(item.barcode ? { barcode: item.barcode } : {}),
    servingLabel: item.servingLabel,
    ...(item.servingGrams > 0 ? { servingGrams: item.servingGrams } : {}),
    perServing: nutrientsForItem(item, "serving", 1),
    unit: "serving",
    amount: 1,
    source,
    shared: opts.shared ?? !(opts.foodId ?? item.id).startsWith("saved:"),
  });
}

/** A draft that logs an earlier entry again, in the same portion. Used for recents and copied meals. */
export function draftFromEntry(entry: LogEntry | SavedMealItem & { unit?: PortionUnit; amount?: number; foodId?: string; servingGrams?: number }, source: LogSource): FoodDraft {
  const unit = entry.unit ?? "serving";
  const amount = entry.amount ?? (unit === "serving" ? entry.qty : 100);
  const common = {
    name: entry.name,
    ...(entry.brand ? { brand: entry.brand } : {}),
    kind: entry.kind,
    ...(entry.sku ? { sku: entry.sku } : {}),
    ...(entry.foodId ? { foodId: entry.foodId } : {}),
    source,
    shared: false,
  };
  const saved = entry.servingGrams && entry.servingGrams > 0 ? entry.servingGrams : null;
  if (unit === "serving") {
    const servings = amount > 0 ? amount : 1;
    // The serving weight is saved with the log. Older entries only have it in the label: "1 bowl (80g)".
    const mass = saved ?? parseServingLabel(entry.servingLabel).mass;
    return finish({ ...common, servingLabel: entry.servingLabel, ...(mass ? { servingGrams: mass } : {}), perServing: scaleNutrients(entry.nutrients, 1 / servings), unit, amount });
  }
  // Grams or millilitres with the serving weight saved: the food's own serving comes back, so Servings still works.
  if (saved && amount > 0) return finish({ ...common, servingLabel: entry.servingLabel, servingGrams: saved, perServing: scaleNutrients(entry.nutrients, saved / amount), unit, amount });
  // Older entries: the logged amount becomes the serving, so the portion can still be changed.
  return finish({ ...common, servingLabel: `${fmtAmount(amount)} ${unit}`, servingGrams: amount, perServing: { ...entry.nutrients }, unit, amount });
}

export function draftsFromEntries(entries: Array<LogEntry | SavedMealItem>, source: LogSource): FoodDraft[] {
  return entries.map((e) => draftFromEntry(e, source));
}

const fmtAmount = (n: number) => String(Math.round(n * 10) / 10);

/** The units a draft can be portioned in. Grams and millilitres need the serving weight. */
/** Grams for food, millilitres for drinks (a 4Core can, or a serving measured in ml). */
export function draftMassUnit(d: Pick<FoodDraft, "servingLabel" | "kind" | "unit">): "g" | "ml" {
  return d.unit === "g" || d.unit === "ml" ? d.unit : massUnitOf(d.servingLabel, d.kind === "4core");
}

/** The units a draft can be portioned in: servings, and grams or millilitres when the serving weight is known. */
export function unitsFor(d: Pick<FoodDraft, "servingGrams" | "servingLabel" | "kind" | "unit">): PortionUnit[] {
  return d.servingGrams ? ["serving", draftMassUnit(d)] : ["serving"];
}

/** The total under the portion: "= 120 g" for 1.5 bowls of 80 g, "= 1.5 bowls" for 120 g. Null when unknown. */
export function draftTotal(d: FoodDraft): string | null {
  if (!d.servingGrams) return null;
  if (d.unit === "serving") return `= ${fmtPortion(d.amount * d.servingGrams)} ${draftMassUnit(d)}`;
  return `= ${servingsCount(d.servingLabel, d.amount / d.servingGrams)}`;
}

/**
 * What was eaten, for a logged food: "1.5 bowls (120 g)", "250 ml". Never the serving definition alone.
 * Quick adds have no portion, so they say so.
 */
export function entryPortion(e: Pick<LogEntry, "servingLabel" | "qty" | "unit" | "amount"> & Partial<Pick<LogEntry, "servingGrams" | "source" | "kind" | "name">>): string {
  if (e.source === "quick-add") return tx("fuel:fuel.quickAdd");
  if (e.unit === "g" || e.unit === "ml") return `${fmtPortion(e.amount ?? e.qty)} ${e.unit}`;
  const unit = massUnitOf(e.servingLabel, e.kind === "4core");
  return servingsText(e.servingLabel, e.qty, e.servingGrams && e.servingGrams > 0 ? { mass: e.servingGrams, unit } : undefined);
}

/** Nutrients for the draft's portion. Millilitres count as grams. */
export function draftNutrients(d: FoodDraft): Nutrients {
  if (d.unit === "serving" || !d.servingGrams) return scaleNutrients(d.perServing, d.amount);
  return scaleNutrients(d.perServing, d.amount / d.servingGrams);
}

/** Switch unit and keep the same quantity: 1.5 servings of 80 g becomes 120 g. */
export function setUnit(d: FoodDraft, unit: PortionUnit): FoodDraft {
  if (unit === d.unit || !unitsFor(d).includes(unit)) return d;
  const grams = d.unit === "serving" ? d.amount * (d.servingGrams ?? 0) : d.amount;
  const amount = unit === "serving" ? Math.max(0.1, Math.round((grams / (d.servingGrams ?? 1)) * 10) / 10) : Math.max(1, Math.round(grams));
  return { ...d, unit, amount };
}

export function setAmount(d: FoodDraft, amount: number): FoodDraft {
  return Number.isFinite(amount) && amount > 0 ? { ...d, amount } : d;
}

export function setName(d: FoodDraft, name: string): FoodDraft {
  return { ...d, name };
}

export type MacroKey = "kcal" | "protein" | "carbs" | "fat";

/** Set a macro for the current portion. The food's base values change, so a later portion change still scales. */
export function setMacro(d: FoodDraft, key: MacroKey, total: number): FoodDraft {
  if (!Number.isFinite(total) || total < 0) return d;
  const servings = d.unit === "serving" || !d.servingGrams ? d.amount : d.amount / d.servingGrams;
  if (servings <= 0) return d;
  const per = key === "kcal" ? Math.round(total / servings) : Math.round((total / servings) * 10) / 10;
  return { ...d, perServing: { ...d.perServing, [key]: per } };
}

const sameNutrients = (a: Nutrients, b: Nutrients) => (Object.keys(a) as Array<keyof Nutrients>).every((k) => a[k] === b[k]);

/** Anything changed since the draft was opened: portion, unit, name or macros. */
export function draftEdited(d: FoodDraft): boolean {
  return d.name.trim() !== d.origin.name || d.unit !== d.origin.unit || d.amount !== d.origin.amount || !sameNutrients(d.perServing, d.origin.perServing);
}

/** The food itself was changed (name or macros), not only the portion. Shared foods then become the member's own version. */
export function draftFoodChanged(d: FoodDraft): boolean {
  return d.name.trim() !== d.origin.name || !sameNutrients(d.perServing, d.origin.perServing);
}

export function draftErrors(d: FoodDraft): { name: string | null; amount: string | null } {
  return {
    name: d.name.trim() ? null : tx("fuel:fuel.addAName"),
    amount: d.amount > 0 && d.amount <= (d.unit === "serving" ? 50 : 5000) ? null : d.unit === "serving" ? tx("fuel:fuel.enter01To50") : tx("fuel:fuel.enter1To5000", { unit: d.unit }),
  };
}

export function portionLabel(d: FoodDraft): string {
  if (d.unit === "serving") return d.servingLabel;
  return `${fmtAmount(d.amount)} ${d.unit}`;
}

/** The log entry for a draft. qty is servings, or 1 for grams and millilitres. */
export function draftToEntry(d: FoodDraft, at: { id: string; date: string; time: string; meal: MealType }): LogEntry {
  return {
    id: at.id,
    date: at.date,
    time: at.time,
    meal: at.meal,
    kind: d.kind,
    ...(d.sku ? { sku: d.sku } : {}),
    name: d.name.trim(),
    ...(d.brand ? { brand: d.brand } : {}),
    // The food's own serving, so it can be portioned in servings or grams again. The amount says what was eaten.
    servingLabel: d.servingLabel,
    ...(d.servingGrams ? { servingGrams: d.servingGrams } : {}),
    qty: d.unit === "serving" ? d.amount : 1,
    nutrients: draftNutrients(d),
    source: d.source,
    pts: 0,
    ...(draftEdited(d) ? { edited: true } : {}),
    ...(d.foodId ? { foodId: d.foodId } : {}),
    unit: d.unit,
    amount: d.amount,
  };
}

/**
 * The member's own version of an edited shared food, to save in saved_foods. The shared item never changes.
 * Null when nothing about the food itself changed, or it is already the member's own.
 */
export function ownVersionOf(d: FoodDraft): (FoodItem & { basedOn?: string }) | null {
  if (!d.shared || d.kind !== "food" || !draftFoodChanged(d)) return null;
  const grams = d.servingGrams ?? 100;
  return {
    id: "",
    name: d.name.trim(),
    ...(d.brand ? { brand: d.brand } : {}),
    ...(d.barcode ? { barcode: d.barcode } : {}),
    servingLabel: d.servingLabel,
    servingGrams: grams,
    per100g: scaleNutrients(d.perServing, 100 / grams),
    perServing: { ...d.perServing },
    ...(d.foodId ? { basedOn: d.foodId } : {}),
  };
}

// ---------------------------------------------------------------- Copying meals

/** Entries in one slot on one day. */
export function slotEntries(log: LogEntry[], date: string, slot: Slot): LogEntry[] {
  return log.filter((e) => e.date === date && slotOf(e.meal) === slot).sort(byTime);
}

/** Yesterday's slots that have food, in slot order. Powers the one-tap "Copy yesterday" shortcuts. */
export function yesterdaySlots(log: LogEntry[], today: string): SlotSummary[] {
  return fuelDay(log, previousDay(today)).slots.filter((s) => s.entries.length > 0);
}

export type PastMeal = { date: string; slot: Slot; label: string; entries: LogEntry[]; kcal: number; protein: number };

/**
 * Every meal logged today and in the two weeks before, newest first, for the "copy a meal" menu. Today is in it, so a
 * day that already has food never reads "Nothing logged", and today's breakfast can go to lunch. With `into`, the slot
 * being copied to, today's meal in that slot is left out: copying it onto itself would log it twice. `intoDay` is the
 * day it is copied to (today, unless Fuel past day copies to yesterday): that day's meal in `into` is the one left out.
 */
export function pastMeals(log: LogEntry[], today: string, days = 14, into?: Slot, intoDay = today): PastMeal[] {
  const out: PastMeal[] = [];
  for (let i = 0; i <= days; i++) {
    const date = previousDay(today, i);
    for (const s of fuelDay(log, date).slots) {
      if (!s.entries.length || (date === intoDay && s.slot === into)) continue;
      out.push({ date, slot: s.slot, label: s.label, entries: s.entries, kcal: s.kcal, protein: s.protein });
    }
  }
  return out;
}

/**
 * The copy a meal menu for one slot: the meals to pick from, and, when there are none, why. "only-this-meal" when
 * the one meal in two weeks is the meal it is copied into (so "Nothing logged" would be untrue). `intoDay` as in
 * pastMeals.
 */
export function copyMenu(log: LogEntry[], today: string, into: Slot, days = 14, intoDay = today): { meals: PastMeal[]; empty: null | "nothing" | "only-this-meal" } {
  const meals = pastMeals(log, today, days, into, intoDay);
  if (meals.length) return { meals, empty: null };
  return { meals, empty: pastMeals(log, today, days).length ? "only-this-meal" : "nothing" };
}

/** "Today", "Yesterday", "Monday 7 Dec" and so on, for past meal menus. */
export function dayLabel(date: string, today: string): string {
  if (date === today) return tx("fuel:pastMeals.today");
  if (date === previousDay(today)) return tx("fuel:pastMeals.yesterday");
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
}

// ---------------------------------------------------------------- Recents and saved meals

/** Foods logged most recently, one per food, newest first. Cans and nameless quick adds are left out. */
export function recentEntries(log: LogEntry[], limit = 8): LogEntry[] {
  const seen = new Set<string>();
  const out: LogEntry[] = [];
  for (const e of [...log].sort(byTime).reverse()) {
    if (e.kind !== "food" || (e.source === "quick-add" && (e.name === translate(FALLBACK_LANGUAGE, "fuel:fuel.quickAdd") || e.name === tx("fuel:fuel.quickAdd")))) continue;
    const key = e.foodId ?? `${e.name.toLowerCase()}|${(e.brand ?? "").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

export function savedMealItemFrom(e: LogEntry): SavedMealItem & { unit?: PortionUnit; amount?: number; foodId?: string; servingGrams?: number } {
  return {
    kind: e.kind,
    ...(e.sku ? { sku: e.sku } : {}),
    name: e.name,
    ...(e.brand ? { brand: e.brand } : {}),
    servingLabel: e.servingLabel,
    qty: e.qty,
    nutrients: e.nutrients,
    ...(e.unit ? { unit: e.unit } : {}),
    ...(e.amount ? { amount: e.amount } : {}),
    ...(e.foodId ? { foodId: e.foodId } : {}),
    ...(e.servingGrams ? { servingGrams: e.servingGrams } : {}),
  };
}

/** A saved meal made from a slot's entries. Null when the slot is empty or the name is blank. */
export function savedMealFrom(name: string, entries: LogEntry[], slot: Slot): Omit<SavedMeal, "id"> | null {
  if (!name.trim() || entries.length === 0) return null;
  return { name: name.trim(), meal: slot, items: entries.map(savedMealItemFrom) };
}

export function mealTotals(items: Array<{ nutrients: Nutrients }>): { kcal: number; protein: number } {
  const t = sumNutrients(items.map((i) => i.nutrients));
  return { kcal: t.kcal, protein: t.protein };
}

/** A name for a saved meal: the slot and its first item, such as "Breakfast: Porridge Oats". */
export function suggestMealName(slot: Slot, entries: LogEntry[]): string {
  const first = entries[0]?.name.split(",")[0];
  return first ? `${slotLabel(slot)}: ${first}` : slotLabel(slot);
}

// ---------------------------------------------------------------- Unified search on the + Log sheet

export type LogResult =
  | { kind: "recent"; id: string; title: string; detail: string; entry: LogEntry }
  | { kind: "saved-meal"; id: string; title: string; detail: string; meal: SavedMeal }
  | { kind: "food"; id: string; title: string; detail: string; food: FoodItem; shared: boolean }
  | { kind: "exercise"; id: string; title: string; detail: string; exerciseId: string };

/** The kind of a result in words: “Recent”, “Saved meal”, “Food”, “Exercise”. */
export function logResultKind(kind: LogResult["kind"]): string {
  return { recent: tx("screens:log.index.recent"), "saved-meal": tx("screens:log.index.savedMeal"), food: tx("screens:log.index.food"), exercise: tx("screens:log.index.exercise") }[kind];
}

/**
 * The line under a result’s name. A saved meal says what it is first; an exercise’s detail already does
 * (“Exercise · bodyweight”), so it is said once. Recent foods and foods show their detail alone.
 */
export function logResultLine(r: Pick<LogResult, "kind" | "detail">): string {
  return r.kind === "saved-meal" ? tx("fuel:fuel.savedMealLine", { detail: r.detail }) : r.detail;
}

/** What a screen reader says for a result: its name, its kind once, then its detail. */
export function logResultSpoken(r: Pick<LogResult, "kind" | "title" | "detail">): string {
  return r.kind === "exercise" ? spokenLine(r.title, r.detail) : spokenLine(r.title, logResultKind(r.kind), r.detail);
}

const matches = (hay: string, terms: string[]) => {
  const h = hay.toLowerCase();
  return terms.every((t) => h.includes(t));
};

const entryDetail = (e: LogEntry) => tx("fuel:fuel.kcal", { entryPortion: entryPortion(e), kcal: Math.round(e.nutrients.kcal) });
const mealDetail = (m: SavedMeal) => {
  const t = mealTotals(m.items);
  return tx("fuel:fuel.itemKcalGProtein", { count: m.items.length, kcal: t.kcal, protein: t.protein });
};

/** With no query: recent foods, then saved meals. */
export function logSheetStart(input: { log: LogEntry[]; savedMeals: SavedMeal[] }): { recents: LogResult[]; saved: LogResult[] } {
  return {
    recents: recentEntries(input.log, 6).map((entry) => ({ kind: "recent", id: entry.id, title: entry.name, detail: entryDetail(entry), entry })),
    saved: input.savedMeals.slice(0, 6).map((meal) => ({ kind: "saved-meal", id: meal.id, title: meal.name, detail: mealDetail(meal), meal })),
  };
}

/** Where a food came from: the member’s own foods, our 4Core foods, or Open Food Facts. */
export type FoodOrigin = "own" | "4core" | "off";

export const FOOD_ORIGIN_LABEL: Record<FoodOrigin, string> = { get own() { return tx("fuel:fuel.yourFood"); }, "4core": "4Core", get off() { return tx("fuel:fuel.openFoodFacts"); } };

/** The origin of a food from its id: "saved:<uuid>" is the member’s own, "off-<code>" or "off:<code>" Open Food Facts. */
export function foodOrigin(id: string): FoodOrigin {
  if (id.startsWith("saved:")) return "own";
  if (id.startsWith("off-") || id.startsWith("off:")) return "off";
  return "4core";
}

/** A food’s origin in words, or null for entries with no food behind them (quick add). A 4Core can is always ours. */
export function foodSourceLabel(id: string | undefined, kind?: string): string | null {
  if (id) return FOOD_ORIGIN_LABEL[foodOrigin(id)];
  return kind === "4core" ? FOOD_ORIGIN_LABEL["4core"] : null;
}

/**
 * Where a barcode is looked up, in order: the member’s own version wins, then our foods, then Open Food Facts.
 * Our foods come before Open Food Facts so a 4Core can scans as ours, with points, even when Open Food Facts lists it.
 */
export const BARCODE_LOOKUP_ORDER: readonly FoodOrigin[] = ["own", "4core", "off"];

/** Search across recent foods, saved meals, saved foods, our foods and exercises, in that order. */
export function logSheetSearch(query: string, input: { log: LogEntry[]; savedMeals: SavedMeal[]; savedFoods: FoodItem[]; catalogue?: FoodItem[] }): LogResult[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const out: LogResult[] = [];
  const names = new Set<string>();
  for (const entry of recentEntries(input.log, 50)) {
    if (!matches(`${entry.name} ${entry.brand ?? ""}`, terms)) continue;
    names.add(entry.name.toLowerCase());
    out.push({ kind: "recent", id: entry.id, title: entry.name, detail: entryDetail(entry), entry });
  }
  for (const meal of input.savedMeals) if (matches(`${meal.name} ${meal.items.map((i) => i.name).join(" ")}`, terms)) out.push({ kind: "saved-meal", id: meal.id, title: meal.name, detail: mealDetail(meal), meal });
  const foods = (list: FoodItem[], shared: boolean, limit: number) => {
    let n = 0;
    for (const food of list) {
      if (n >= limit || names.has(food.name.toLowerCase()) || !matches(`${food.name} ${food.brand ?? ""} ${food.barcode ?? ""}`, terms)) continue;
      names.add(food.name.toLowerCase());
      out.push({ kind: "food", id: food.id, title: food.name, detail: tx("fuel:fuel.kcal2", { value: food.brand ? `${food.brand} · ` : "", spaceUnits: spaceUnits(food.servingLabel), kcal: nutrientsForItem(food, "serving", 1).kcal, value2: FOOD_ORIGIN_LABEL[foodOrigin(food.id)] }), food, shared });
      n++;
    }
  };
  foods(input.savedFoods, false, 5);
  foods(input.catalogue ?? UK_FOODS, true, 8);
  let ex = 0;
  for (const e of EXERCISES) {
    if (ex >= 5 || !matches(e.name, terms)) continue;
    out.push({ kind: "exercise", id: e.id, title: e.name, detail: tx("fuel:fuel.exercise", { equipment: e.equipment }), exerciseId: e.id });
    ex++;
  }
  return out.slice(0, 24);
}

// ---------------------------------------------------------------- Quick add

export type QuickAddInput = { name?: string; kcal: string; protein?: string; carbs?: string; fat?: string };

const parse = (v: string | undefined) => {
  const s = (v ?? "").trim().replace(",", ".");
  if (!s) return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};

export function quickAddErrors(input: QuickAddInput): { kcal: string | null; macros: string | null } {
  const kcal = parse(input.kcal);
  const macros = [input.protein, input.carbs, input.fat].map(parse);
  return {
    kcal: !input.kcal.trim() ? tx("fuel:fuel.enterCalories") : !(kcal > 0 && kcal <= 5000) ? tx("fuel:fuel.enter1To5000Kcal") : null,
    macros: macros.some((m) => !(m >= 0 && m <= 500)) ? tx("fuel:fuel.macrosMustBe0To") : null,
  };
}

/** A draft for calories and optional macros, without choosing a food. Null when the input is not valid. */
export function quickAddDraft(input: QuickAddInput): FoodDraft | null {
  const errors = quickAddErrors(input);
  if (errors.kcal || errors.macros) return null;
  const perServing: Nutrients = { ...emptyNutrients(), kcal: Math.round(parse(input.kcal)), protein: parse(input.protein), carbs: parse(input.carbs), fat: parse(input.fat) };
  return finish({ name: input.name?.trim() || tx("fuel:fuel.quickAdd"), kind: "food", servingLabel: tx("fuel:fuel.quickAdd"), perServing, unit: "serving", amount: 1, source: "quick-add", shared: false });
}

// ---------------------------------------------------------------- Water

export const WATER_QUICK_ML = [250, 500] as const;

/** The two quick adds by what they are: a glass (250 ml) and a bottle (500 ml), the same in ml and fl oz. */
export const WATER_QUICK_ADDS = [
  { ml: WATER_QUICK_ML[0], kind: "glass" },
  { ml: WATER_QUICK_ML[1], kind: "bottle" },
] as const;
export type WaterQuickKind = (typeof WATER_QUICK_ADDS)[number]["kind"];

/**
 * A quick add button's words, so a newcomer knows which is a glass: “Glass” above “+250 ml” (or “+8 fl oz”), on two
 * lines so the button is no wider than the amount alone. `amount` is the amount as the member's unit shows it; `spoken` is the same amount in spoken words, for the screen reader's line.
 */
export function waterQuickLabel(kind: WaterQuickKind, amount: string, spoken: string): { label: string; spoken: string } {
  return kind === "glass"
    ? { label: tx("fuel:fuel.waterGlass", { amount }), spoken: tx("fuel:fuel.waterGlassSpoken", { amount: spoken }) }
    : { label: tx("fuel:fuel.waterBottle", { amount }), spoken: tx("fuel:fuel.waterBottleSpoken", { amount: spoken }) };
}

export const WATER_MIN_ML = 50;
export const WATER_MAX_ML = 2000;

/** The whole fluid ounces a member can type: every one of them, once in ml, is inside 50 to 2000 ml. */
export function waterFlOzRange(): { min: number; max: number } {
  return { min: Math.ceil(mlToFlOz(WATER_MIN_ML)), max: Math.floor(mlToFlOz(WATER_MAX_ML)) };
}

/** Checks the amount in ml, and says the limits in the unit the member types in. */
export function waterAmountError(ml: number, unit: LiquidUnit = "ml"): string | null {
  if (Number.isFinite(ml) && ml >= WATER_MIN_ML && ml <= WATER_MAX_ML) return null;
  return unit === "fl-oz" ? tx("fuel:fuel.enterFlOzRange", waterFlOzRange()) : tx("fuel:fuel.enter50To2000Ml");
}

/**
 * Whether the water sheet's Add button is off: while nothing is typed, and while the field shows its error (after a
 * try with an amount out of range), until the amount is one that can be added.
 */
export function waterAddDisabled(input: { typed: string; ml: number; unit?: LiquidUnit; tried: number }): boolean {
  if (!input.typed.trim()) return true;
  return input.tried > 0 && waterAmountError(input.ml, input.unit) !== null;
}

// ---------------------------------------------------------------- Barcodes

export function normaliseBarcode(raw: string): string {
  return raw.replace(/\D/g, "");
}

/** EAN-13, EAN-8 and UPC-A, with a valid check digit. UPC-E (8 digits) shares EAN-8's check. */
export function isValidBarcode(raw: string): boolean {
  const code = normaliseBarcode(raw);
  if (![8, 12, 13].includes(code.length)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  // Weights 3,1,3,1... from the digit next to the check digit.
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** A manually entered food for a barcode nothing knew. It is saved as the member's own food. */
export function manualFood(input: { barcode: string; name: string; brand?: string; servingLabel?: string; servingGrams?: string; kcal: string; protein?: string; carbs?: string; fat?: string }): FoodItem | null {
  const grams = parse(input.servingGrams) || 100;
  const errors = quickAddErrors(input);
  if (!input.name.trim() || errors.kcal || errors.macros || !(grams > 0 && grams <= 5000)) return null;
  const perServing: Nutrients = { ...emptyNutrients(), kcal: Math.round(parse(input.kcal)), protein: parse(input.protein), carbs: parse(input.carbs), fat: parse(input.fat) };
  return {
    id: "",
    name: input.name.trim(),
    ...(input.brand?.trim() ? { brand: input.brand.trim() } : {}),
    barcode: normaliseBarcode(input.barcode),
    servingLabel: input.servingLabel?.trim() || `${grams} g`,
    servingGrams: grams,
    per100g: scaleNutrients(perServing, 100 / grams),
    perServing,
  };
}

// ---------------------------------------------------------------- Today's 4 Cores from the logs

export type LiveCoresInput = {
  profile: UserProfile;
  age: number;
  /** Food logged on the day. */
  entries: LogEntry[];
  waterMl: number;
  trainingDay: boolean;
  workoutLoggedToday: boolean;
  /** The most of Performance a workout today earned without closing it, 0 to 1. */
  performanceShare?: number;
  /** The night's sleep, when logged. */
  sleep?: { hours: number; quality?: number | null } | null;
  /** Recovery from elsewhere (such as a saved daily row), used when no sleep is logged. */
  fallbackRecovery?: number;
  /** Calories from the day's extra sessions from connected apps and watches (dayImportedKcal), and the Nutrition switch. */
  importedKcal?: number;
  addImported?: boolean;
  /** Energy of the day's extra sessions logged in 4Core (dayActivityKcal), always added, as game-sync does. */
  activityKcal?: number;
  /** Readiness from a connected watch, 0 to 100, used when the member has not rated their sleep. */
  watchReadiness?: number | null;
  /** The member's Units setting for water: the Hydration line is written in it (water-units.ts). */
  liquidUnit?: LiquidUnit;
  /**
   * Each glass logged on the day, in ml, for the words only: in fl oz the Hydration line and hydrationShown use the sum
   * of the amounts as listed (hydrationPartsMl, flOzShownSum). The core itself is worked out from waterMl.
   */
  waterPartsMl?: ReadonlyArray<number>;
};

/** Readiness from how well the member slept, 1 to 5, and what it is when they do not say. */
export const READINESS_PER_QUALITY = 20;
export const READINESS_UNRATED = 60;

export type LiveCores = {
  energy: number;
  performance: number;
  hydration: number;
  /**
   * The Hydration percentage as written on screen (waterPercent): the same figure as Fuel's water card, from the same
   * water and target in the member's unit. Display only; `hydration` stays the core's progress.
   */
  hydrationShown: number;
  recovery: number;
  targets: DailyTargets;
  /** What was eaten today, for the Energy core's two parts. */
  eaten: { kcal: number; protein: number };
  /** One line per core on where it stands, such as “1,530 of 3,390 kcal”. */
  details: Record<CoreId, string>;
  /** The part of today’s water target added for training, in ml: 0 on a rest day. See waterTargetLine. */
  waterTrainingMl: number;
};

/**
 * Why today’s water target is what it is, when it differs from the rest-day base: the part added for training.
 * `amount` is that part already formatted in the member’s units. Null on a rest day.
 */
export function waterTargetLine(waterTrainingMl: number, amount: string): string | null {
  return waterTrainingMl > 0 ? tx("fuel:fuel.waterForTraining", { amount }) : null;
}

/**
 * Whether today's 4 Cores are still loading: until the profile, food and water are read, and the plan and this
 * week's workouts too. Those two decide whether today is a training day, which raises the water and calorie targets,
 * so a figure shown before them can jump once they arrive (Hydration 67%, then 70%). Each flag is that read's
 * “nothing yet” (a query's isPending).
 */
export function liveCoresLoading(pending: { profile: boolean; food: boolean; water: boolean; plan: boolean; workouts: boolean }): boolean {
  return pending.profile || pending.food || pending.water || pending.plan || pending.workouts;
}

/**
 * The day's 4 Cores worked out from what was logged, so Today moves the moment food or water is added.
 * Readiness comes from sleep quality (1 to 5) when given, else from a watch (resting heart rate and HRV, see
 * readinessFromVitals in activity-sources.ts), else a neutral 60.
 */
export function liveCores(input: LiveCoresInput): LiveCores {
  const base = profileDayTargets(input.profile, input.age, input.trainingDay);
  const restWaterMl = input.trainingDay ? profileDayTargets(input.profile, input.age, false).waterMl : base.waterMl;
  // Session calories put on the day go to carbs, the fuel for training. Protein and fat stay as set.
  const extra = importedKcalAdded({ enabled: input.addImported === true, age: input.age, importedKcal: input.importedKcal ?? 0 }) + Math.max(0, Math.round(input.activityKcal ?? 0));
  const targets = extra ? { ...base, kcal: base.kcal + extra, carbs: base.carbs + Math.round(extra / 4) } : base;
  const total = sumNutrients(input.entries.map((e) => e.nutrients));
  const canCount = input.entries.filter((e) => e.kind === "4core").reduce((n, e) => n + e.qty, 0);
  const quality = input.sleep?.quality;
  // The amounts a member sees listed: each glass, then the cans as one amount (hydrationPartsMl in cores.ts).
  const parts = input.waterPartsMl ? [...input.waterPartsMl, canCount * CAN_FLUID_ML] : undefined;
  const cores = buildCores({
    kcal: total.kcal,
    kcalTarget: targets.kcal,
    protein: total.protein,
    proteinTarget: targets.protein,
    waterMl: input.waterMl,
    waterTargetMl: targets.waterMl,
    canCount,
    trainingDay: input.trainingDay,
    workoutLoggedToday: input.workoutLoggedToday,
    ...(input.performanceShare !== undefined ? { performanceShare: input.performanceShare } : {}),
    restDayLogged: false,
    sessionTime: null,
    sleepHours: input.sleep?.hours ?? 0,
    readinessScore: quality ? Math.min(100, Math.max(0, quality * READINESS_PER_QUALITY)) : (input.watchReadiness ?? READINESS_UNRATED),
    ...(input.liquidUnit ? { liquidUnit: input.liquidUnit } : {}),
    ...(parts ? { hydrationPartsMl: parts } : {}),
  });
  const value = (id: string) => cores.find((c) => c.id === id)?.value ?? 0;
  const detail = (id: CoreId) => cores.find((c) => c.id === id)?.detail ?? "";
  return {
    energy: value("energy"),
    performance: value("performance"),
    hydration: value("hydration"),
    hydrationShown: waterPercent(hydrationTotalMl(input.waterMl, canCount), targets.waterMl, input.liquidUnit ?? "ml", parts),
    recovery: input.sleep ? value("recovery") : (input.fallbackRecovery ?? 0),
    targets,
    eaten: { kcal: total.kcal, protein: total.protein },
    details: {
      energy: detail("energy"),
      // Rest days are not logged in the app yet, so a rest day reads as a rest day.
      performance: input.workoutLoggedToday ? tx("fuel:fuel.sessionDone") : input.trainingDay ? tx("fuel:fuel.trainingDayLogYourWorkout") : tx("fuel:fuel.restDay"),
      hydration: detail("hydration"),
      recovery: input.sleep ? detail("recovery") : tx("fuel:fuel.logLastNightSSleep"),
    },
    waterTrainingMl: Math.max(0, targets.waterMl - restWaterMl),
  };
}
