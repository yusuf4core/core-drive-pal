// Opening an exercise from a workout or a planned session, for a page the screen has already found (exercisePageFor).
// Where it goes is decided in core (pageOpenTarget): with the exercise sheet off, today's exercise page, pushed exactly
// as before; with it on, the sheet.
import { pageOpenTarget } from "@4core/core/exercise-sheet-view";
import { router } from "expo-router";
import { FEATURES } from "./features";

/** Opens an exercise's sheet (or today's page). `workout`: its place in a workout under way, so the sheet can swap it. */
export function openExercise(pageId: string, workout?: { key: string }): void {
  router.push(pageOpenTarget(pageId, FEATURES.exerciseSheet, workout) as Parameters<typeof router.push>[0]);
}
