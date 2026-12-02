import { exerciseById } from "./exercises";
import type { ProgrammeDay } from "./programmes";

export function isCardioDay(day: ProgrammeDay): boolean {
  return day.exercises.length > 0 && day.exercises.every((template) => {
    const exercise = exerciseById(template.id);
    return exercise?.type === "cardio" || exercise?.trackingType === "cardio" || exercise?.trackingType === "intervals" || exercise?.trackingType === "time";
  });
}

export function workoutRouteForDay(day: ProgrammeDay): "/workout/$dayId" | "/cardio/$dayId" {
  return isCardioDay(day) ? "/cardio/$dayId" : "/workout/$dayId";
}
