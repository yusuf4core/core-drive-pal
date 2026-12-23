// The exercise library: what an exercise works, how to do it, and the member's own history with it. Pure.
import { t, locale, monthName } from "./i18n.ts";
import { isYouth } from "./body-metrics.ts";
import { cuesFor } from "./custom-exercises.ts";
import { canonicalExerciseId, MUSCLE_LABELS, type Exercise } from "./exercises.ts";
import { PRIMARY_WEIGHT, REGION_LABELS } from "./muscle-regions.ts";
import { est1RM, MAX_REPS_FOR_1RM, type LoggedSet, type WorkoutEntry } from "./programmes.ts";
import { formatTrackedWeight, isAssistedExercise, showsWeightInput, unitAmount } from "./tracking.ts";

export type ExerciseStats = {
  /** "100 kg × 5", "15 reps", "90 sec", "2,000 m". */
  bestSet: string;
  /** Estimated one-rep max in kg, for loaded lifts. */
  est1RM: number | null;
  lastDone: string;
  sessions: number;
};

/**
 * Whether a member sees a one-rep max (estimated or typed in) as a figure. Never under 18, and not while the age is
 * unknown: under 18s get no max lifts. Their best sets and levels still show.
 */
export const showsOneRepMax = (age: number): boolean => !isYouth(age);

/**
 * The member's history with an exercise, from finished workouts. Warm-ups never count. Null when never done.
 * No estimated 1RM under 18 (showsOneRepMax).
 */
export function exerciseStats(ex: Exercise, history: WorkoutEntry[], age: number): ExerciseStats | null {
  const done: Array<{ date: string; set: LoggedSet }> = [];
  const dates = new Set<string>();
  for (const w of history) {
    let used = false;
    for (const e of w.exercises) {
      if (canonicalExerciseId(e.exerciseId, e.name) !== ex.id) continue;
      for (const s of e.sets) {
        if (!s.done || s.setType === "warmup") continue;
        done.push({ date: w.date, set: s });
        used = true;
      }
    }
    if (used) dates.add(w.date);
  }
  if (!done.length) return null;
  const lastDone = [...dates].sort().at(-1)!;
  const type = ex.trackingType;
  const loaded = showsWeightInput(type) && !isAssistedExercise(ex);
  if (ex.unit) {
    const most = done.reduce((a, b) => (b.set.weightKg > a.set.weightKg || (b.set.weightKg === a.set.weightKg && b.set.reps > a.set.reps) ? b : a)).set;
    return { bestSet: `${unitAmount(most.reps, ex.unit)}${loaded && most.weightKg > 0 ? ` · ${most.weightKg} kg` : ""}`, est1RM: null, lastDone, sessions: dates.size };
  }
  if (loaded) {
    const top = done.reduce((a, b) => (est1RM(b.set.weightKg, b.set.reps) > est1RM(a.set.weightKg, a.set.reps) ? b : a)).set;
    const e1 = Math.max(0, ...done.filter((x) => x.set.reps <= MAX_REPS_FOR_1RM).map((x) => est1RM(x.set.weightKg, x.set.reps)));
    return { bestSet: `${formatTrackedWeight(top.weightKg, type)} × ${top.reps}`, est1RM: e1 > 0 && showsOneRepMax(age) ? e1 : null, lastDone, sessions: dates.size };
  }
  if (isAssistedExercise(ex)) {
    // Less help is better; then more reps.
    const top = done.reduce((a, b) => (b.set.weightKg < a.set.weightKg || (b.set.weightKg === a.set.weightKg && b.set.reps > a.set.reps) ? b : a)).set;
    return { bestSet: t("train:exerciseLibrary.repsKgHelp", { reps: top.reps, weightKg: top.weightKg }), est1RM: null, lastDone, sessions: dates.size };
  }
  const most = Math.max(...done.map((d) => d.set.reps));
  const unit = type === "time" || type === "cardio" || type === "intervals" ? " sec" : " reps";
  return { bestSet: `${most.toLocaleString(locale())}${unit}`, est1RM: null, lastDone, sessions: dates.size };
}

/** "Chest, Triceps" and "Front shoulders": the muscles an exercise works. */
export function musclesWorked(ex: Exercise): { primary: string[]; secondary: string[] } {
  // A custom exercise names body regions; built-in ones name the library's finer muscles.
  if (ex.regions) {
    return {
      primary: ex.regions.filter((r) => r.weight >= PRIMARY_WEIGHT).map((r) => REGION_LABELS[r.region]),
      secondary: ex.regions.filter((r) => r.weight < PRIMARY_WEIGHT).map((r) => REGION_LABELS[r.region]),
    };
  }
  return { primary: ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]), secondary: ex.secondaryMuscles.map((m) => MUSCLE_LABELS[m]) };
}

/** How to do it: the exercise's own cues, or general cues for its movement for a custom one. */
export function howTo(ex: Exercise): { cues: string[]; mistakes: string[]; general: boolean; own: boolean } {
  return cuesFor(ex);
}

/** "Last done today", "Last done 3 Dec". */
export function lastDoneText(date: string, today: string): string {
  if (date === today) return t("train:exerciseLibrary.lastDoneToday");
  const [y = 2000, m = 1, d = 1] = date.split("-").map(Number);
  const month = monthName(m, "short");
  const sameYear = today.slice(0, 4) === String(y);
  return t("train:exerciseLibrary.lastDone", { d, month, value: sameYear ? "" : ` ${y}` });
}
