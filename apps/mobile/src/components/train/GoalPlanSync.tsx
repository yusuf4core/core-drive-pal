import { useGoalPlanSync } from "@/data/goal-plan";

/** Keeps an event plan's sessions on the right week. Draws nothing. */
export function GoalPlanSync() {
  useGoalPlanSync();
  return null;
}
