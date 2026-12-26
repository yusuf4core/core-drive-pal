// Where a food message (“... logged to Breakfast”) sits on Fuel: by the water messages' rule (toastBottomAmongRows in
// core), with the meal the food went to as the tap. Fuel says how while it is open; a log made anywhere asks it.
import { FOOD_DRAWN_WAIT_FRAMES, mealRowsGrew } from "@4core/core/display";
import type { ToastMeasure } from "@/ui/Toast";

/**
 * Given the meal and the days written, what to do with the message: null to show it as before, else a function that
 * waits for the food to be drawn in that meal (FOOD_DRAWN_WAIT_FRAMES at most) and then shows it, placed when it was.
 */
export type FoodPlacement = (meal: string, dates: readonly string[]) => ((show: (clearOf?: ToastMeasure) => void) => void) | null;

let current: FoodPlacement | null = null;

/** Fuel's placement while it is open. Returns the function that takes it away again. */
export function setFoodPlacement(p: FoodPlacement): () => void {
  current = p;
  return () => {
    if (current === p) current = null;
  };
}

/** Shows a food message by Fuel's placement when there is one for this meal and day, else at once as before. */
export function showFoodLogged(meal: string | undefined, dates: readonly string[], show: (clearOf?: ToastMeasure) => void): void {
  const placed = meal ? current?.(meal, dates) : null;
  if (placed) placed(show);
  else show();
}

/**
 * Waits until the meal's rows (`rows`, measured now and each frame) show the new food, then shows the message with
 * `measure`; after FOOD_DRAWN_WAIT_FRAMES it shows it unplaced, as before.
 */
export function afterFoodDrawn(rows: () => { top: number; bottom: number } | undefined, measure: ToastMeasure) {
  const before = rows();
  return (show: (clearOf?: ToastMeasure) => void) => {
    let frames = 0;
    const step = () => {
      frames += 1;
      if (mealRowsGrew(before, rows())) return show(measure);
      if (frames >= FOOD_DRAWN_WAIT_FRAMES) return show();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
}

type Nav = { getParent?: () => Nav | undefined; getState?: () => { index: number; routeNames?: string[]; routes: Array<{ name: string }> } | undefined };

/** Whether Fuel is the selected tab, from Fuel's own navigation: true with a sheet over it, false on another tab. */
export function fuelTabInFront(navigation: Nav): boolean {
  for (let nav = navigation.getParent?.(); nav; nav = nav.getParent?.()) {
    const state = nav.getState?.();
    if (state?.routeNames?.includes("fuel")) return state.routes[state.index]?.name === "fuel";
  }
  return false;
}
