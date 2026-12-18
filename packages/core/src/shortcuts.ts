import { t, locale } from "./i18n.ts";
import { UK_FOODS, nutrientsForItem, type FoodItem } from "./foods";
import { EXERCISES } from "./exercises";
import type { LogEntry } from "./log";
import type { WorkoutEntry } from "./programmes";

export type QuickResult = { id: string; kind: "food" | "exercise" | "cardio" | "action"; title: string; detail: string; food?: FoodItem; exerciseId?: string; cardioId?: string; action?: "water" | "rest" | "coach" | "scan" };
export function unifiedSearch(raw: string): QuickResult[] {
  const q = raw.trim().toLowerCase();
  if (!q) return [];
  const results: QuickResult[] = [];
  for (const food of UK_FOODS.filter(f => f.name.toLowerCase().includes(q)).slice(0, 5)) results.push({ id: food.id, kind: "food", title: food.name, detail: t("common:shortcuts.foodKcal", { servingLabel: food.servingLabel, kcal: nutrientsForItem(food, "serving", 1).kcal }), food });
  for (const ex of EXERCISES.filter(e => e.name.toLowerCase().includes(q)).slice(0, 5)) results.push({ id: ex.id, kind: "exercise", title: ex.name, detail: t("common:shortcuts.exercise", { equipment: ex.equipment }), exerciseId: ex.id });
  for (const [name, pattern] of [["Run", /run|\d+\s*k\b/], ["Walk", /walk/], ["Cycle", /cycl|bike/], ["Row", /row/], ["Intervals", /interval/]] as const) if (pattern.test(q)) results.unshift({ id: `cardio-${name}`, kind: "cardio", title: /\d/.test(q) ? t("common:shortcuts.km", { value: q.match(/\d+(?:\.\d+)?/)?.[0], name: name.toLowerCase() }) : name, detail: t("common:shortcuts.cardioTimerAndDistance"), cardioId: `quick-${name.toLowerCase()}-outdoor` });
  for (const [title, action] of [[t("common:shortcuts.logAGlassOfWater"), "water"], [t("common:shortcuts.logRestDay"), "rest"], [t("common:shortcuts.askCoach"), "coach"], [t("common:shortcuts.scanACan"), "scan"]] as const) if (title.toLowerCase().includes(q) || q.includes(action)) results.unshift({ id: action, kind: "action", title, detail: action === "water" ? t("common:shortcuts.n250Ml") : t("common:shortcuts.quickAction"), action });
  return results.slice(0, 12);
}

export type ContextSuggestion = { id: string; title: string; kind: "breakfast" | "workout" | "water"; foods?: LogEntry[]; workout?: WorkoutEntry };
export function contextSuggestion(input: { now: Date; log: LogEntry[]; workouts: WorkoutEntry[]; trainingDay: boolean; waterMl: number; waterTargetMl: number; dismissed: string[] }): ContextSuggestion | null {
  const today = `${input.now.getFullYear()}-${String(input.now.getMonth()+1).padStart(2,"0")}-${String(input.now.getDate()).padStart(2,"0")}`, hour = input.now.getHours();
  const yesterday = new Date(input.now); yesterday.setDate(yesterday.getDate()-1);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth()+1).padStart(2,"0")}-${String(yesterday.getDate()).padStart(2,"0")}`;
  const breakfast = input.log.filter(l => l.date === yesterdayKey && l.meal === "breakfast" && l.kind === "food");
  const id = (kind: string) => `shortcut-${kind}-${today}`;
  if (hour >= 6 && hour < 11 && breakfast.length && !input.log.some(l => l.date === today && l.meal === "breakfast") && !input.dismissed.includes(id("breakfast"))) return { id: id("breakfast"), title: t("common:shortcuts.sameBreakfastAsYesterday"), kind: "breakfast", foods: breakfast };
  const last = [...input.workouts].reverse().find(w => w.date < today && new Date(`${w.date}T12:00:00`).getDay() === input.now.getDay());
  if (input.trainingDay && last && !input.workouts.some(w => w.date === today) && !input.dismissed.includes(id("workout"))) return { id: id("workout"), title: t("common:shortcuts.repeatLastSSession", { localeDateString: input.now.toLocaleDateString(locale(), { weekday: "long" }) }), kind: "workout", workout: last };
  if (hour >= 14 && hour < 20 && input.waterMl < input.waterTargetMl * .6 && !input.dismissed.includes(id("water"))) return { id: id("water"), title: t("common:shortcuts.logAGlassOfWater"), kind: "water" };
  return null;
}

export function measurementErrors(height: string | number, weight: string | number) {
  const h = Number(height), w = Number(weight);
  return { height: !h || h < 120 || h > 240 ? t("common:shortcuts.enterAHeightBetween120") : null, weight: !w || w < 30 || w > 250 ? t("common:shortcuts.enterAWeightBetween") : null };
}