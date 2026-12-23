// The diet setting (X10 stage 1): the five choices, what the row shows, and what the diet changes. Pure.
//
// What reads the diet today (December 2026):
// - Meal ideas in Log food (mealIdeas in meal-ideas.ts): the only place the diet changes anything a member sees.
// - Targets (computeTargets in goals.ts): read with the profile, ignored. Calories and macros are the same for every diet.
// - game-sync and the replay (userProfileFromRow): carried in the profile, never used for XP, badges or leagues.
// - The AI coach: the coach function selects the column but never sends it to the model (coachContext has no diet).
// - Plans, onboarding and AI logging: never read it.
// A member who never chose has no value saved (profiles.diet is null). The app then behaves as omnivore.
import { t } from "./i18n.ts";
import { FRESH_PROFILE, dietLabel, type DietType } from "./goals.ts";

export type DietChoice = { id: DietType; label: string; detail: string };

export const DIET_IDS: readonly DietType[] = ["omnivore", "pescatarian", "vegetarian", "vegan", "halal"];

/**
 * The five choices, each with one plain line a first-timer understands. The same for every age: nothing here is about
 * weight, and no choice is put above another.
 */
export function dietChoices(): DietChoice[] {
  return DIET_IDS.map((id) => ({ id, label: dietLabel(id), detail: t(`diet:choices.${id}`) }));
}

/** A saved value as the app sees it: null when the member never chose (or the value is not one of ours). */
export function savedDiet(raw: string | null | undefined): DietType | null {
  return raw && (DIET_IDS as readonly string[]).includes(raw) ? (raw as DietType) : null;
}

/** The diet the app uses: the saved one, otherwise the default every reader already falls back to. */
export function effectiveDiet(raw: string | null | undefined): DietType {
  return savedDiet(raw) ?? FRESH_PROFILE.diet;
}

/**
 * What the Diet row shows. “Not set” until the member chooses, never the default's name: they did not pick it, and
 * showing it would read as if they had.
 */
export function dietRowValue(raw: string | null | undefined): string {
  const d = savedDiet(raw);
  return d ? dietLabel(d) : t("diet:notSet");
}

/** The line under the choices: what happens until they choose, then nothing (their choice says it). */
export function dietFooter(raw: string | null | undefined): string | null {
  return savedDiet(raw) ? null : t("diet:notSetLine");
}

/** Whether a tap should save: never the value already saved. Choosing omnivore from “Not set” does save. */
export function shouldSaveDiet(current: string | null | undefined, next: DietType): boolean {
  return savedDiet(current) !== next;
}
