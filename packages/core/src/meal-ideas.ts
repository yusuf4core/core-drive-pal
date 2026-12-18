// Meal ideas from our own UK foods, leaning the way the member says their body responds. Pure.
import { t } from "./i18n.ts";
import type { BodyResponse } from "./body-response.ts";
import { nutrientsForItem, ukFoodById, type FoodItem } from "./foods.ts";
import type { DietType } from "./goals.ts";

// Who each idea suits. Halal leaves out meat, as we cannot say how it was prepared.
const ALL: DietType[] = ["omnivore", "pescatarian", "vegetarian", "vegan", "halal"];
const NOT_VEGAN = ALL.filter((d) => d !== "vegan");
const FISH: DietType[] = ["omnivore", "pescatarian", "halal"];
const MEAT: DietType[] = ["omnivore"];

const IDEAS: ReadonlyArray<[id: string, diets: DietType[]]> = [
  ["uk-chicken-rice-bowl", MEAT], ["uk-beef-mince", MEAT], ["uk-sirloin", MEAT], ["uk-tesco-chick-bacon", MEAT], ["uk-pret-baguette", MEAT],
  ["uk-salmon", FISH], ["uk-tuna", FISH], ["uk-pret-salmon-bowl", FISH],
  ["uk-eggs", NOT_VEGAN], ["uk-greek-yogurt", NOT_VEGAN], ["uk-cottage-cheese", NOT_VEGAN], ["uk-pret-egg-pot", NOT_VEGAN], ["uk-pret-porridge", NOT_VEGAN],
  ["uk-white-potato", ALL], ["uk-sweet-potato", ALL], ["uk-pasta", ALL], ["uk-sourdough", ALL], ["uk-almonds", ALL], ["uk-quinoa", ALL],
  ["uk-lentils", ALL], ["uk-tofu", ALL], ["uk-heinz-beans", ALL], ["uk-huel-rtd", ALL],
];

export type MealIdeas = { title: string; foods: FoodItem[] };

const per = (f: FoodItem) => nutrientsForItem(f, "serving", 1);
/** Protein and fibre for the calories: what keeps you full. */
const filling = (f: FoodItem) => {
  const n = per(f);
  return (n.protein + n.fibre * 2) / Math.max(50, n.kcal);
};

/** Four to eight ideas. Higher in calories if gaining is hard, high in protein and filling if it comes easily. */
export function mealIdeas(response: BodyResponse | null | undefined, diet: DietType, count = 6): MealIdeas {
  const foods = IDEAS.flatMap(([id, diets]) => {
    const f = diets.includes(diet) ? ukFoodById(id) : undefined;
    return f ? [f] : [];
  });
  if (response === "hard-gain") return { title: t("fuel:mealIdeas.ideasHigherInCalories"), foods: foods.sort((a, b) => per(b).kcal - per(a).kcal).slice(0, count) };
  if (response === "easy-gain") return { title: t("fuel:mealIdeas.ideasHighInProteinAnd"), foods: foods.sort((a, b) => filling(b) - filling(a)).slice(0, count) };
  return { title: t("fuel:mealIdeas.ideas"), foods: foods.slice(0, count) };
}
