// The exercise library: what an exercise works, how to do it, and the member's own history with it. Pure.
import { t, locale, monthName, formatNumber } from "./i18n.ts";
import { isYouth } from "./body-metrics.ts";
import { cuesFor } from "./custom-exercises.ts";
import { isMinutesCardio } from "./cardio-entry.ts";
import { canonicalExerciseId, exerciseById, findExerciseByName, MUSCLE_LABELS, type Exercise } from "./exercises.ts";
import { PRIMARY_WEIGHT, REGION_LABELS } from "./muscle-regions.ts";
import { est1RM, MAX_REPS_FOR_1RM, type LoggedSet, type WorkoutEntry } from "./programmes.ts";
import { formatTrackedWeight, isAssistedExercise, showsWeightInput, unitAmount } from "./tracking.ts";
import { liftFigure, weightWithUnit, type WeightUnit } from "./units.ts";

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
export function exerciseStats(ex: Exercise, history: WorkoutEntry[], age: number, unit: WeightUnit = "kg"): ExerciseStats | null {
  // Weights in the member's unit, at the lift rounding in pounds. Kilos show the stored figure, as they always have.
  // Figures read as the set rows write them (setText), through the app's number formatting: “1,102.3 lb × 1,200”.
  const weight = (kg: number) => weightWithUnit(unit === "kg" ? kg : liftFigure(kg, unit), unit);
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
    return { bestSet: `${unitAmount(most.reps, ex.unit)}${loaded && most.weightKg > 0 ? ` · ${weight(most.weightKg)}` : ""}`, est1RM: null, lastDone, sessions: dates.size };
  }
  if (type === "loaded-time") {
    // A carry: the longest time, then the heavier load. Its seconds are not reps, so no 1RM.
    const top = done.reduce((a, b) => (b.set.reps > a.set.reps || (b.set.reps === a.set.reps && b.set.weightKg > a.set.weightKg) ? b : a)).set;
    const sec = top.reps.toLocaleString(locale());
    const bestSet = top.weightKg > 0 ? t("train:exerciseLibrary.secondsWithLoad", { sec, load: formatTrackedWeight(top.weightKg, type, false, unit, true) }) : t("train:exerciseLibrary.seconds", { sec });
    return { bestSet, est1RM: null, lastDone, sessions: dates.size };
  }
  if (loaded) {
    const top = done.reduce((a, b) => (est1RM(b.set.weightKg, b.set.reps) > est1RM(a.set.weightKg, a.set.reps) ? b : a)).set;
    const e1 = Math.max(0, ...done.filter((x) => x.set.reps <= MAX_REPS_FOR_1RM).map((x) => est1RM(x.set.weightKg, x.set.reps)));
    return { bestSet: `${formatTrackedWeight(top.weightKg, type, false, unit, true)} × ${formatNumber(top.reps)}`, est1RM: e1 > 0 && showsOneRepMax(age) ? e1 : null, lastDone, sessions: dates.size };
  }
  if (isAssistedExercise(ex)) {
    // Less help is better; then more reps.
    const top = done.reduce((a, b) => (b.set.weightKg < a.set.weightKg || (b.set.weightKg === a.set.weightKg && b.set.reps > a.set.reps) ? b : a)).set;
    return { bestSet: t("train:exerciseLibrary.repsHelp", { reps: formatNumber(top.reps), weight: weight(top.weightKg) }), est1RM: null, lastDone, sessions: dates.size };
  }
  const most = Math.max(...done.map((d) => d.set.reps));
  const suffix = type === "time" || type === "cardio" || type === "intervals" ? " sec" : " reps";
  return { bestSet: `${most.toLocaleString(locale())}${suffix}`, est1RM: null, lastDone, sessions: dates.size };
}

/**
 * What kind of record an exercise keeps, for the words on its page. `lift`: weight and reps, the only kind with a 1RM.
 * `assisted`: reps with help taken off. `reps`: bodyweight or band reps. `time`: seconds or minutes, carries included.
 * `distance`: metres. `count`: rounds or calories. `stretch`: a stretch or mobility move, which has no best set.
 */
export type HistoryKind = "lift" | "assisted" | "reps" | "time" | "distance" | "count" | "stretch";

export function historyKind(ex: Exercise): HistoryKind {
  if (ex.type === "mobility" || ex.movementPattern === "mobility") return "stretch";
  if (ex.unit === "metres") return "distance";
  if (ex.unit === "minutes") return "time";
  if (ex.unit) return "count";
  if (isAssistedExercise(ex)) return "assisted";
  const type = ex.trackingType;
  if (type === "strength" || type === "weighted-bodyweight") return "lift";
  if (type === "bodyweight" || type === "band") return "reps";
  return "time";
}

/**
 * A move whose load is carried for time or distance (farmer’s carry, sled push), not lifted for reps. Its number is
 * seconds or metres, so it never reads as reps or "lift about 8 times".
 */
export function isCarried(ex: Exercise): boolean {
  const kind = historyKind(ex);
  return ex.trackingType === "loaded-time" && (kind === "time" || kind === "distance");
}

/** The kind under an exercise's name on its page: "Weight and reps", "Weight and time" for a carry, "Time", "Distance". */
export function exerciseKindLabel(ex: Exercise): string {
  if (ex.unit) return t(`screens:library.id.kinds.${ex.unit}`);
  if (ex.assisted) return t("screens:library.id.kinds.assisted");
  if (ex.trackingType === "bodyweight") return t("screens:library.id.kinds.bodyweight");
  if (ex.trackingType === "time") return t("screens:library.id.kinds.time");
  if (isCarried(ex)) return t("screens:library.id.kinds.weightAndTime");
  if (ex.type === "cardio") return t("screens:library.id.kinds.cardio");
  return t("screens:library.id.weightAndReps");
}

/**
 * The words on an exercise's history card: the line while it has never been logged, and the label for its best.
 * Only a loaded lift mentions a best set and, for adults, an estimated 1RM: those are the lines it always had.
 * A stretch or any move with no load never mentions either. Under 18s never see a 1RM (showsOneRepMax).
 */
export function historyLines(ex: Exercise, age: number): { empty: string; best: string } {
  const kind = historyKind(ex);
  if (kind === "lift") {
    return { empty: showsOneRepMax(age) ? t("screens:library.id.notDoneYetYourBest") : t("screens:library.id.notDoneYetYourBestSet"), best: t("screens:library.id.bestSet") };
  }
  if (kind === "assisted") return { empty: t("screens:library.id.notDoneYetYourBestSet"), best: t("screens:library.id.bestSet") };
  return { empty: t(`train:exerciseLibrary.empty.${kind}`), best: t(`train:exerciseLibrary.best.${kind}`) };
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

/**
 * How to do it: the exercise's own cues, or general cues for its movement for a custom one. `safety` is a library
 * exercise's safety note ("Only under a heavy, sturdy table..."), shown before the cues; absent when it has none.
 * A member's own exercise never has one.
 */
export function howTo(ex: Exercise): { cues: string[]; mistakes: string[]; general: boolean; own: boolean; safety?: string } {
  const how = cuesFor(ex);
  const safety = ex.custom ? undefined : ex.safety?.trim();
  return safety ? { ...how, safety } : how;
}

/**
 * The exercise page a planned exercise opens, and its "Before you start" note (howTo's, so a member's own exercise
 * never has one). Null when the exercise has no page.
 */
export function exercisePageFor(exerciseId: string, name: string): { id: string; safety: string | null } | null {
  const ex = exerciseById(canonicalExerciseId(exerciseId, name)) ?? findExerciseByName(name);
  if (!ex) return null;
  return { id: ex.id, safety: howTo(ex).safety ?? null };
}

export type LiveExerciseAction = "how-to" | "swap" | "add-set" | "add-warm-up" | "note" | "remove";

/**
 * The live logger's "..." menu for one exercise, in order. "How to do it" comes first, and only for a move with a
 * page: a member's own exercise has none, so it gets no dead link.
 */
export function liveExerciseMenu(exerciseId: string, name: string, hasNote: boolean): Array<{ action: LiveExerciseAction; label: string; pageId?: string }> {
  const page = exercisePageFor(exerciseId, name);
  // A block of minutes (a walk) is time, not a set: adding one gives another block, and it has no warm-up.
  const minutes = isMinutesCardio(exerciseId);
  return [
    ...(page ? [{ action: "how-to" as const, label: t("screens:logger.index.howToDoIt"), pageId: page.id }] : []),
    { action: "swap", label: t("screens:logger.index.swapExercise") },
    { action: "add-set", label: minutes ? t("screens:logger.index.addAnother") : t("screens:logger.index.addSet") },
    ...(minutes ? [] : [{ action: "add-warm-up" as const, label: t("screens:logger.index.addWarmUpSet") }]),
    { action: "note", label: hasNote ? t("screens:logger.index.editNote") : t("screens:logger.index.addNote") },
    { action: "remove", label: t("screens:logger.index.removeExercise") },
  ];
}

/** How the exercise page knows it was opened over a workout under way. */
export const PAGE_FROM_LOGGER = "logger";

/**
 * Over the live logger the exercise page opens as a sheet, with no back button: it gets one Close control, so there is
 * a way out that can be seen and read aloud. Pushed from the library or the session preview, it has Back instead.
 */
export function exercisePageCloses(from: string | string[] | null | undefined): boolean {
  return (Array.isArray(from) ? from[0] : from) === PAGE_FROM_LOGGER;
}

/** "Last done today", "Last done 3 Dec". */
export function lastDoneText(date: string, today: string): string {
  if (date === today) return t("train:exerciseLibrary.lastDoneToday");
  const [y = 2000, m = 1, d = 1] = date.split("-").map(Number);
  const month = monthName(m, "short");
  const sameYear = today.slice(0, 4) === String(y);
  return t("train:exerciseLibrary.lastDone", { d, month, value: sameYear ? "" : ` ${y}` });
}
