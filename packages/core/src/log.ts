import { t } from "./i18n.ts";
import type { Nutrients } from "./foods.ts";

export type MealType = "breakfast" | "lunch" | "dinner" | "snacks" | "before-training" | "after-training";
export const MEALS: Array<{ id: MealType; label: string }> = [
  { id: "breakfast", get label() { return t("fuel:log.breakfast"); } },
  { id: "lunch", get label() { return t("fuel:log.lunch"); } },
  { id: "dinner", get label() { return t("fuel:log.dinner"); } },
  { id: "snacks", get label() { return t("fuel:log.snacks"); } },
  { id: "before-training", get label() { return t("fuel:log.beforeTraining"); } },
  { id: "after-training", get label() { return t("fuel:log.afterTraining"); } },
];

export function normalizeMealType(raw: unknown): MealType {
  if (typeof raw !== "string") return "snacks";
  const key = raw.trim().toLowerCase().replace(/\s+/g, "-");
  if (key === "pre-workout" || key === "preworkout" || key === "before-training") return "before-training";
  if (key === "post-workout" || key === "postworkout" || key === "after-training") return "after-training";
  if (key === "breakfast" || key === "lunch" || key === "dinner" || key === "snacks") return key;
  if (key === "snack") return "snacks";
  return "snacks";
}

export type LogSource = "scan" | "scan · no pts" | "manual" | "barcode" | "search" | "quick-add" | "recipe" | "queued" | "photo" | "describe" | "copy" | "saved-meal";

/** How a portion was entered: servings of the food's serving, or grams or millilitres. */
export type PortionUnit = "serving" | "g" | "ml";

export type LogEntry = {
  id: string;
  date: string;
  time: string;
  meal: MealType;
  kind: "4core" | "food";
  sku?: string;
  name: string;
  brand?: string;
  servingLabel: string;
  qty: number;
  nutrients: Nutrients;
  source: LogSource;
  pts: number;
  /** Changed in the confirm sheet before saving. */
  edited?: boolean;
  /** What was logged: a catalogue id, "saved:<uuid>" or "off:<barcode>". */
  foodId?: string;
  /** The portion as entered. Servings match qty; grams and millilitres log qty 1. */
  unit?: PortionUnit;
  amount?: number;
  /** Grams or millilitres in one serving, when known. Older entries only have it in the label, if at all. */
  servingGrams?: number;
  /** When it was saved (the row's created_at), read only: never written back. Fuel past day shows no clock time for
   *  something added after its day ended (addedLater in fuel-past-day.ts). */
  addedAt?: string;
};

export type SavedMealItem = {
  kind: "4core" | "food";
  sku?: string;
  name: string;
  brand?: string;
  servingLabel: string;
  qty: number;
  nutrients: Nutrients;
};

export type SavedMeal = {
  id: string;
  name: string;
  meal?: MealType;
  items: SavedMealItem[];
};

export type DaySummary = {
  daysAgo: number;
  kcal: number;
  protein: number;
  caffeine: number;
};
