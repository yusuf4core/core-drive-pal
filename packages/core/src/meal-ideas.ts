// Meal ideas from our own UK foods, leaning the way the member says their body responds. Pure.
import { t } from "./i18n.ts";
import type { BodyResponse } from "./body-response.ts";
import { nutrientsForItem, ukFoodById, type FoodItem } from "./foods.ts";
import type { DietType } from "./goals.ts";

/** What an idea has in it from animals, as far as the diet goes. */
export type IdeaHas = "meat" | "fish" | "egg-or-dairy" | "plants";

/**
 * Which of those each diet takes. Halal leaves out meat, as we cannot say how it was prepared. This is about which
 * ideas to show, never a claim that a food is suitable: the food database has no ingredient or certification tags.
 */
export const DIET_TAKES: Record<DietType, readonly IdeaHas[]> = {
  omnivore: ["meat", "fish", "egg-or-dairy", "plants"],
  pescatarian: ["fish", "egg-or-dairy", "plants"],
  vegetarian: ["egg-or-dairy", "plants"],
  vegan: ["plants"],
  halal: ["fish", "egg-or-dairy", "plants"],
};

export const IDEAS: ReadonlyArray<readonly [id: string, has: IdeaHas]> = [
  ["uk-chicken-rice-bowl", "meat"], ["uk-beef-mince", "meat"], ["uk-sirloin", "meat"], ["uk-tesco-chick-bacon", "meat"], ["uk-pret-baguette", "meat"],
  ["uk-salmon", "fish"], ["uk-tuna", "fish"], ["uk-pret-salmon-bowl", "fish"],
  ["uk-eggs", "egg-or-dairy"], ["uk-greek-yogurt", "egg-or-dairy"], ["uk-cottage-cheese", "egg-or-dairy"], ["uk-pret-egg-pot", "egg-or-dairy"], ["uk-pret-porridge", "egg-or-dairy"],
  ["uk-white-potato", "plants"], ["uk-sweet-potato", "plants"], ["uk-pasta", "plants"], ["uk-sourdough", "plants"], ["uk-almonds", "plants"], ["uk-quinoa", "plants"],
  ["uk-lentils", "plants"], ["uk-tofu", "plants"], ["uk-heinz-beans", "plants"], ["uk-huel-rtd", "plants"],
];

/** `empty` is set only when no idea fits: a line that says so and what to do instead. */
export type MealIdeas = { title: string; foods: FoodItem[]; empty?: string };

const per = (f: FoodItem) => nutrientsForItem(f, "serving", 1);
/** Protein and fibre for the calories: what keeps you full. */
const filling = (f: FoodItem) => {
  const n = per(f);
  return (n.protein + n.fibre * 2) / Math.max(50, n.kcal);
};

/** Four to eight ideas. Higher in calories if gaining is hard, high in protein and filling if it comes easily. */
export function mealIdeas(response: BodyResponse | null | undefined, diet: DietType, count = 6): MealIdeas {
  const takes = DIET_TAKES[diet] ?? DIET_TAKES.omnivore;
  const foods = IDEAS.flatMap(([id, has]) => {
    const f = takes.includes(has) ? ukFoodById(id) : undefined;
    return f ? [f] : [];
  });
  if (foods.length === 0) return { title: t("fuel:mealIdeas.ideas"), foods, empty: t("diet:noIdeas") };
  if (response === "hard-gain") return { title: t("fuel:mealIdeas.ideasHigherInCalories"), foods: foods.sort((a, b) => per(b).kcal - per(a).kcal).slice(0, count) };
  if (response === "easy-gain") return { title: t("fuel:mealIdeas.ideasHighInProteinAnd"), foods: foods.sort((a, b) => filling(b) - filling(a)).slice(0, count) };
  return { title: t("fuel:mealIdeas.ideas"), foods: foods.slice(0, count) };
}
