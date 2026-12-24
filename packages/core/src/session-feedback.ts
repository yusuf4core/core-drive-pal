import { t } from "./i18n.ts";
import { canonicalExerciseId, exerciseById, smartSwapAlternatives, type EquipmentType } from "./exercises.ts";
import type { LoggedExercise, WorkoutEntry } from "./programmes.ts";

export type SessionFeeling = "easy" | "right" | "hard";
export type SessionFeedback = { id: string; workoutId: string; dayId: string; date: string; feeling: SessionFeeling; painExerciseId?: string };
export type FeedbackRecord = { id: string; kind: "recommendation" | "food"; date: string; day?: 7 | 30; score?: number; comment: string; correct?: boolean; foodName?: string };

export function feedbackAdjustment(exercise: LoggedExercise, feedback: SessionFeedback[], age: number, equipment: EquipmentType[]) {
  const id = canonicalExerciseId(exercise.exerciseId, exercise.name);
  const related = feedback.filter(f => f.painExerciseId === id);
  if (related.length >= 2) {
    const replacement = smartSwapAlternatives(id, equipment).find(ex => equipment.includes(ex.equipment) && ex.movementPattern === exerciseById(id)?.movementPattern && (age >= 18 || ex.difficulty !== "advanced"));
    if (replacement) return { weightDelta: 0, repDelta: 0, replacement, note: t("train:sessionFeedback.tryAfterRepeatedDiscomfortStop", { name: replacement.name }) };
  }
  const last = feedback.at(-1);
  if (!last || last.feeling === "right" || last.painExerciseId) return { weightDelta: 0, repDelta: 0, note: last?.painExerciseId ? t("train:sessionFeedback.keepItComfortableStopThe") : t("train:sessionFeedback.keepTheSameTargetsLast") };
  const canLoad = age >= 18 && ["strength", "weighted-bodyweight"].includes(exerciseById(id)?.trackingType ?? "strength");
  const delta = last.feeling === "easy" ? 1 : -1;
  return { weightDelta: canLoad ? delta * 2.5 : 0, repDelta: canLoad ? 0 : delta, note: canLoad ? (delta > 0 ? (last.feeling === "easy" ? t("train:sessionFeedback.n25KgAfterLastUpEasy") : t("train:sessionFeedback.n25KgAfterLastUpHard")) : (last.feeling === "easy" ? t("train:sessionFeedback.n25KgAfterLastDownEasy") : t("train:sessionFeedback.n25KgAfterLastDownHard"))) : (delta > 0 ? (last.feeling === "easy" ? t("train:sessionFeedback.n1RepAfterLastSessionAddEasy") : t("train:sessionFeedback.n1RepAfterLastSessionAddHard")) : (last.feeling === "easy" ? t("train:sessionFeedback.n1RepAfterLastSessionDropEasy") : t("train:sessionFeedback.n1RepAfterLastSessionDropHard"))) };
}

export function adjustedWorkoutExercise(exercise: LoggedExercise, feedback: SessionFeedback[], age: number, equipment: EquipmentType[]): LoggedExercise {
  const adjustment = feedbackAdjustment(exercise, feedback, age, equipment);
  return { ...exercise, ...(adjustment.replacement ? { exerciseId: adjustment.replacement.id, name: adjustment.replacement.name, isLower: adjustment.replacement.isLower } : {}), sets: exercise.sets.map(set => ({ ...set, weightKg: adjustment.replacement ? 0 : Math.max(0, set.weightKg + adjustment.weightDelta), reps: Math.max(1, set.reps + adjustment.repDelta), rpe: age < 18 ? Math.min(7, set.rpe) : set.rpe })) };
}

export function recommendationDay(startedDate: string, answered: number[], now = new Date()): 7 | 30 | null {
  const start = Date.parse(`${startedDate}T12:00:00`);
  if (!Number.isFinite(start)) return null;
  const days = Math.floor((Date.parse(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}T12:00:00`) - start) / 86400000) + 1;
  return days >= 30 && !answered.includes(30) ? 30 : days >= 7 && !answered.includes(7) ? 7 : null;
}

export function makeSessionFeedback(workout: WorkoutEntry, feeling: SessionFeeling, painExerciseId?: string): SessionFeedback {
  return { id: `feedback-${workout.id}`, workoutId: workout.id, dayId: workout.dayId, date: workout.date, feeling, ...(painExerciseId ? { painExerciseId } : {}) };
}
/**
 * The feedback read with a new answer shown at once: it replaces any earlier answer for the same workout. A read that
 * never loaded stays unloaded (undefined), so it still fetches the member's whole list rather than showing just this one.
 */
export function feedbackWithAnswer(list: ReadonlyArray<SessionFeedback> | undefined, answer: SessionFeedback): SessionFeedback[] | undefined {
  return list ? [...list.filter((f) => f.workoutId !== answer.workoutId), answer] : undefined;
}
