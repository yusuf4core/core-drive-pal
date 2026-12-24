// The app's own height and weight units for the onboarding body step (Profile > Units and formats). Kept apart from
// the steps so the development preview, which draws them with units of its own, reaches no setting.
import { setPrefs, useUnits } from "@/lib/prefs";
import type { LocalUnits } from "./question-steps";

/** The app's units, and a switch that changes them for the whole app. */
export function useAppUnits(): LocalUnits {
  const units = useUnits();
  return { value: units, set: (change) => setPrefs({ units: change }) };
}
