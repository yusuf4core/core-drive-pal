import { useEnginePlanSync, useGoalPlanSync } from "@/data/goal-plan";

/** Keeps an event plan's sessions, and a plan the engine made, on the right week. Draws nothing. */
export function GoalPlanSync() {
  useGoalPlanSync();
  useEnginePlanSync();
  return null;
}
