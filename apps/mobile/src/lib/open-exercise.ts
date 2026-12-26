// Opening an exercise from a workout or a planned session. Where it goes is decided in core (exerciseOpenTarget): with
// the exercise sheet off, today's exercise page, pushed exactly as before; with it on, the sheet.
import { exerciseOpenTarget } from "@4core/core/exercise-sheet-view";
import { router } from "expo-router";
import { FEATURES } from "./features";

/** Opens an exercise's sheet (or today's page). `workout`: its place in a workout under way, so the sheet can swap it. */
export function openExercise(exerciseId: string, name: string, workout?: { key: string }): void {
  const to = exerciseOpenTarget(exerciseId, name, FEATURES.exerciseSheet, workout);
  if (to) router.push(to as Parameters<typeof router.push>[0]);
}
