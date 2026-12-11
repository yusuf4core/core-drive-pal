import { useAdaptiveCalories } from "@/data/weight";

/** Keeps calorie targets in step with weigh-ins while the app is open. */
export function CalorieSync() {
  useAdaptiveCalories();
  return null;
}
