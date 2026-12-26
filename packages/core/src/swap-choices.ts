// What a member may swap an exercise for, in both places they swap: the logger's Swap screen and the exercise sheet
// (whose alternatives the website's exercise pages also read). Pure: no React, no app imports.
import { exerciseById, type EquipmentType, type Exercise } from "./exercises.ts";
import { swapAlternatives } from "./workout-session.ts";

/**
 * A strength or mobility exercise counted in sets of reps or a hold is never swapped for a measured test (metres,
 * calories, rounds or minutes: the exercise's `unit`). A machine hack squat once offered "Benchmark: ten-minute row".
 * Decided by the library's own fields: `type` ("cardio" keeps main's list unchanged, so a row or a run still offers
 * the row or run by distance, calories or minutes) and `unit` (a measured test keeps every option it had).
 * The order is kept.
 */
export function withoutUnitTests(exerciseId: string, alternatives: readonly Exercise[]): Exercise[] {
  const current = exerciseById(exerciseId);
  if (!current || current.type === "cardio" || current.unit) return [...alternatives];
  return alternatives.filter((e) => !e.unit);
}

/** The Swap list: `swapAlternatives` in its order, without the tests above, then cut to `limit` (8, as Swap shows). */
export function swapChoices(exerciseId: string, owned: readonly EquipmentType[] = [], limit = 8): Exercise[] {
  return withoutUnitTests(exerciseId, swapAlternatives(exerciseId, [...owned], Number.MAX_SAFE_INTEGER)).slice(0, limit);
}
