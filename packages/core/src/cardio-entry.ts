import { t } from "./i18n.ts";
import { exerciseById } from "./exercises.ts";
import type { ProgrammeDay } from "./programmes.ts";
import { cardioPlanForDay, type CardioPlan } from "./tracking.ts";

export const CARDIO_ACTIVITIES = ["Run", "Walk", "Cycle", "Row", "Intervals", "Other"] as const;
export type CardioActivity = typeof CARDIO_ACTIVITIES[number];

export function cardioEntryId(activity: CardioActivity, outdoor: boolean): string {
  return `quick-${activity.toLowerCase()}-${outdoor ? "outdoor" : "indoor"}`;
}

export const DEMO_CARDIO_DAY: ProgrammeDay = {
  id: "demo-easy-run", get dayLabel() { return t("train:cardioEntry.dayLabel"); }, get title() { return t("train:cardioEntry.easyRun5Km"); }, estMinutes: 30, load: "low",
  exercises: [{ id: "run-z2", get name() { return t("train:cardioEntry.name"); }, sets: 1, get reps() { return t("train:cardioEntry.n30Min"); }, targetRpe: 5, restSec: 0, isLower: true, alternatives: [] }],
};

export function demoCardioForAccount(email: string): ProgrammeDay | null {
  return email === "jake.morgan@icloud.com" ? DEMO_CARDIO_DAY : null;
}

export function quickCardioPlan(id: string): CardioPlan | null {
  if (id === DEMO_CARDIO_DAY.id) return cardioPlanForDay(DEMO_CARDIO_DAY);
  const activity = CARDIO_ACTIVITIES.find((item) => id === cardioEntryId(item, true) || id === cardioEntryId(item, false));
  if (!activity) return null;
  return {
    title: activity, outdoor: id.endsWith("-outdoor"), trackingType: activity === "Intervals" ? "intervals" : "cardio",
    targetDistanceKm: activity === "Cycle" ? 20 : activity === "Walk" || activity === "Row" ? 3 : 5,
    workSec: activity === "Intervals" ? 60 : 0, restSec: activity === "Intervals" ? 30 : 0, rounds: activity === "Intervals" ? 8 : 1,
  };
}

export function isCardioDay(day: ProgrammeDay): boolean {
  return day.exercises.length > 0 && day.exercises.every((template) => {
    const exercise = exerciseById(template.id);
    // Event work such as a sled push or a conditioning round is logged set by set, like strength.
    if (exercise?.event) return exercise.type === "cardio";
    return exercise?.type === "cardio" || exercise?.trackingType === "cardio" || exercise?.trackingType === "intervals" || exercise?.trackingType === "time";
  });
}

export function workoutRouteForDay(day: ProgrammeDay): "/workout/$dayId" | "/cardio/$dayId" {
  return isCardioDay(day) ? "/cardio/$dayId" : "/workout/$dayId";
}
