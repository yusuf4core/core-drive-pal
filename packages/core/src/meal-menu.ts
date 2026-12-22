// The menu on a meal in Fuel (Copy from yesterday, Copy a past meal, Save as a meal), and how a pick from the phone’s
// own menu maps back to an action. Picked by key and position, never by matching the words, so it works in every
// language (audit finding A-011). Pure: apps/mobile/src/app/(tabs)/fuel/index.tsx shows it.
import { t } from "./i18n.ts";

export type MealMenuKey = "copyYesterday" | "copyPast" | "saveMeal";
export type MenuPick<K extends string> = { key: K; label: string };

/** Android’s Alert shows at most this many buttons; any more are dropped without a word. */
export const ANDROID_ALERT_MAX_BUTTONS = 3;

/** The meal’s menu, in order. Save as a meal only when the meal has something in it. */
export function mealMenu(entries: number): Array<MenuPick<MealMenuKey>> {
  const picks: Array<MenuPick<MealMenuKey>> = [
    { key: "copyYesterday", label: t("screens:tabs.fuel.copyFromYesterday") },
    { key: "copyPast", label: t("screens:tabs.fuel.copyAPastMeal") },
  ];
  if (entries > 0) picks.push({ key: "saveMeal", label: t("screens:tabs.fuel.saveAsAMeal") });
  return picks;
}

/** The options for an iOS action sheet: the picks, then Cancel last. */
export function actionSheetOptions<K extends string>(picks: Array<MenuPick<K>>, cancel: string): { options: string[]; cancelButtonIndex: number } {
  return { options: [...picks.map((p) => p.label), cancel], cancelButtonIndex: picks.length };
}

/**
 * The buttons for an Android Alert: the picks only, never more than ANDROID_ALERT_MAX_BUTTONS. There is no Cancel
 * button: the alert is cancelable, so Back or a tap outside it closes it. That keeps three picks and nothing dropped.
 */
export function alertPicks<K extends string>(picks: Array<MenuPick<K>>): Array<MenuPick<K>> {
  return picks.slice(0, ANDROID_ALERT_MAX_BUTTONS);
}

/** The pick at `index` (the position in the options shown), or null for Cancel or anything past the end. */
export function pickedKey<K extends string>(picks: Array<MenuPick<K>>, index: number): K | null {
  return Number.isInteger(index) && index >= 0 ? (picks[index]?.key ?? null) : null;
}
