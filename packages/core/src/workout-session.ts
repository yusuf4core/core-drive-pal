// The workout logger, as pure state and events. The app keeps a LiveWorkout, saves it on the phone after every
// change, and renders what these functions return. Times are passed in (ms), never read here.
//
// Timing rules:
// - Starting a workout starts no set: the first set also waits for Start set (or a tick).
// - Ticking a set ends it and starts the rest timer, with the exercise's planned rest. -15 s / +15 s change only the
//   rest that is running; the planned rest stays as it was.
// - Start set ends the rest and starts timing the set. Rest is recorded from the last tick to Start set; the set's
//   time from Start set to its tick.
// - A set ticked without Start set gets no duration, and the rest before it is not counted.
// - No set for 30 minutes: ask to finish, ending at the last set.
import { formatNumber, t as tx } from "./i18n.ts";
import { allExercises, canonicalExerciseId, exerciseById, findExerciseByName, smartSwapAlternatives, type EquipmentType, type Exercise, type MuscleZone } from "./exercises.ts";
import { canRecordLiftPr } from "./exercise-progress.ts";
import { est1RM, type ExerciseTemplate, type LoggedExercise, type LoggedSet, type Programme, type ProgrammeDay, type WorkoutEntry } from "./programmes.ts";
import { estimateFromRelated, firstTimeReps, firstTimeText } from "./lift-estimates.ts";
import { historyKind, isCarried } from "./exercise-library.ts";
import { isMinutesCardio, liveSetName } from "./cardio-entry.ts";
import { feedbackAdjustment, type SessionFeedback } from "./session-feedback.ts";
import { missedStreak, muscleMapTrim, REDUCE_AFTER_MISSES, REDUCE_SHARE, type Lighter } from "./adaptive-training.ts";
import { estimateSessionMinutes, doubleProgression, exerciseTier } from "./training-plan.ts";
import { workoutCredit, workingSetsDone, type WorkoutCredit } from "./workout-credit.ts";
import { liftFigure, liftWeightValue, type WeightUnit } from "./units.ts";
import { restLengthText } from "./preferences.ts";
import { formatTrackedWeight, isAssistedExercise, showsRepsInput, showsWeightInput, UNIT_LABELS, UNIT_WORDS, unitAmount, unitStep, type SetUnit, type TrackingType } from "./tracking.ts";

export const AUTO_FINISH_AFTER_MS = 30 * 60_000;
export const REST_STEP_SEC = 15;
export const MAX_REST_SEC = 600;
const DEFAULT_REST_SEC = 90;

export type SetType = "working" | "warmup";

export type LiveSet = LoggedSet & { id: string; setType: SetType };

export type LiveExercise = {
  key: string;
  /** Position in the planned session, when it came from the plan. */
  slotIndex?: number | undefined;
  exerciseId: string;
  name: string;
  isLower: boolean;
  /** Planned rest after each set, in seconds. -15 s / +15 s change the running timer, never this. */
  restSec: number;
  /** The planned rep range, such as "6-10". */
  targetReps: string;
  /** Reps to keep in reserve, from the plan's target RPE. */
  targetRir: number | null;
  note?: string | undefined;
  hasHistory: boolean;
  /** Why the weights and reps are what they are, in a few words. */
  suggestion?: string | undefined;
  /** No history and no sound estimate: the weight is left for the member to pick. */
  pickWeight?: boolean | undefined;
  sets: LiveSet[];
};

export type RestTimer = { afterSetId: string; startedAt: number; endsAt: number; totalSec: number };

export type LiveWorkout = {
  /** A UUID made on the phone, so a queued save can replay without doubling. */
  id: string;
  programmeId: string;
  planId: string | null;
  planSessionId: string | null;
  dayId: string;
  title: string;
  date: string;
  week: number;
  startedAt: number;
  exercises: LiveExercise[];
  focus: { exIdx: number; setIdx: number };
  view: "focus" | "list";
  /** The last tick. Rest is measured from here to Start set, or to Skip when rest was skipped. */
  restFrom: { setId: string; at: number; endedAt?: number | undefined } | null;
  /** The countdown after a tick. */
  rest: RestTimer | null;
  /** The set being timed after Start set. */
  activeSetId: string | null;
  /** For new set and exercise ids. */
  seq: number;
  /** Working sets in the plan or template when the workout started. Performance and XP are measured against it. */
  plannedSets?: number | undefined;
  /** Of plannedSets, the rounds of minutes (a walk). The finish screen's Sets figure leaves them out; credit does not. */
  plannedBlocks?: number | undefined;
  /**
   * What each set held before the member first typed or stepped its weight or reps (updateSet), by set id: so a set
   * they changed can be told from one only filled in (setsStartedNotTicked). Kept on the phone only: the saved workout
   * is built set by set (liveEntry) and never carries it.
   */
  filled?: Record<string, { weightKg: number; reps: number }> | undefined;
};

export type PrefillContext = {
  /** Finished workouts, any order. */
  history: WorkoutEntry[];
  /** Session feedback for this session, oldest first. */
  feedback: SessionFeedback[];
  age: number;
  equipment: EquipmentType[];
  week: number;
  deloadEvery: number;
  /** The member's own defaults from Settings > Training. */
  defaults?: TrainingDefaults | undefined;
  /** A lighter session from logged feelings, Recovery or a break (adaptive-training.ts). */
  lighter?: Lighter | null | undefined;
  /** Working sets per main muscle in the 2 days before today (adaptive-training.ts recentMuscleSets). */
  recentMuscles?: ReadonlyMap<MuscleZone, number> | undefined;
};
/** Settings > Training. Rest is for exercises added in a workout (a plan sets its own); warm-ups go before heavy lifts. */
export type TrainingDefaults = { restCompoundSec: number; restIsolationSec: number; warmupSets: boolean; autoStartRest: boolean };
/** The default rest for an exercise added in a workout: compound or isolation. */
export function defaultRestSec(exercise: Exercise, d: TrainingDefaults | undefined): number {
  if (!d) return DEFAULT_REST_SEC;
  // A stretch is never a compound lift: it takes the shorter rest.
  if (historyKind(exercise) === "stretch") return d.restIsolationSec;
  return exerciseTier(exercise) <= 2 ? d.restCompoundSec : d.restIsolationSec;
}

// ---------------------------------------------------------------- Exercise facts

export function exerciseMeta(exerciseId: string, name: string): Exercise | undefined {
  return exerciseById(canonicalExerciseId(exerciseId, name)) ?? findExerciseByName(name);
}

export function trackingFor(exerciseId: string, name: string): TrackingType {
  return exerciseMeta(exerciseId, name)?.trackingType ?? "strength";
}

/** What a set's second number counts: reps, seconds, or the exercise's own unit (metres, minutes, rounds, calories). */
export type SetCount = "reps" | "seconds" | SetUnit;

/** What a set's second number counts, as its label says (setInputLabels). */
export function setCountKind(exerciseId: string, name: string): SetCount {
  const meta = exerciseMeta(exerciseId, name);
  if (meta?.unit) return meta.unit;
  return showsRepsInput(meta?.trackingType ?? "strength") ? "reps" : "seconds";
}

/** Labels for a set's inputs: kg, +kg (weighted bodyweight) or Assist, and Reps or Seconds. Null when there is none. */
export function setInputLabels(exerciseId: string, name: string, unit: WeightUnit = "kg"): { weight: string | null; reps: string; bodyweight: string | null } {
  const meta = exerciseMeta(exerciseId, name);
  const type = meta?.trackingType ?? "strength";
  const weight = showsWeightInput(type) ? (isAssistedExercise(meta) ? tx("train:workoutSession.assist", { unit }) : type === "weighted-bodyweight" ? `+${unit}` : unit) : null;
  const bodyweight = weight || meta?.unit ? null : type === "band" ? tx("train:workoutSession.inputs.band") : type === "bodyweight" ? tx("train:workoutSession.inputs.bodyweight") : null;
  const count = setCountKind(exerciseId, name);
  return { weight, reps: count === "reps" ? tx("train:workoutSession.inputs.reps") : count === "seconds" ? tx("train:workoutSession.inputs.seconds") : UNIT_LABELS[count], bodyweight };
}

/** A set in words: "8 reps · 80 kg", "12 reps · bodyweight", "20 kg assistance", "45 sec". */
export function setText(set: Pick<LoggedSet, "weightKg" | "reps">, exerciseId: string, name: string, unit: WeightUnit = "kg"): string {
  const meta = exerciseMeta(exerciseId, name);
  const type = meta?.trackingType ?? "strength";
  // Every figure through the app's number formatting (“8,000 reps”, “1,102.3 lb”), as the logger's note writes it
  // (keptText in typed-field.ts): the row and the note read alike.
  const reps = formatNumber(set.reps);
  if (meta?.unit) return `${unitAmount(set.reps, meta.unit)}${showsWeightInput(type) && set.weightKg > 0 ? ` · ${liftFigure(set.weightKg, unit)} ${unit}` : ""}`;
  // Each sentence in its plural forms, by the count itself (“1 rep”, “8 reps”), as the note says it (keptText).
  const count = set.reps;
  if (type === "time" || type === "cardio" || type === "intervals") return tx("train:workoutSession.secCount", { count, reps });
  if (type === "bodyweight") return tx("train:workoutSession.repsBodyweight", { count, reps });
  if (type === "band") return tx("train:workoutSession.repsBand", { count, reps });
  const weight = formatTrackedWeight(set.weightKg, type, isAssistedExercise(meta), unit, true);
  return tx(type === "loaded-time" ? "train:workoutSession.secWeight" : "train:workoutSession.repsWeight", { count, reps, weight });
}

/** The amount in a plan: "8-12 reps", "800 m", "30 sec", "6 rounds". */
export function targetText(reps: string, exerciseId: string, name: string): string {
  const meta = exerciseMeta(exerciseId, name);
  if (meta?.unit) {
    // Plans write some amounts with their unit already ("40 min"): the unit is said once.
    const word = UNIT_WORDS[meta.unit];
    const own = reps.trim();
    const bare = own.endsWith(word) && /[\d\s]$/.test(own.slice(0, -word.length)) ? own.slice(0, -word.length).trim() : own;
    if (/^\d+$/.test(bare)) return unitAmount(Number(bare), meta.unit);
    return /\p{L}$/u.test(bare) ? bare : `${bare} ${word}`;
  }
  const own = reps.trim();
  // An amount the plan wrote with its unit (“30 min”, “45 sec”, “4 x 3 min”) or as a clock (“1:30”) is said as written.
  if (/\p{L}$/u.test(own) || /^\d+:\d{2}$/.test(own)) return own;
  if (!showsRepsInput(meta?.trackingType ?? "strength")) return tx("train:workoutSession.sec", { reps: own });
  return tx(own === "1" ? "train:workoutSession.targetRep" : "train:workoutSession.targetReps", { reps: own });
}

/** How much one step of the weight buttons adds: 2.5 kg, or 5 kg on heavy lower-body barbell work. */
export function weightStep(exerciseId: string, name: string): number {
  const meta = exerciseMeta(exerciseId, name);
  return meta?.equipment === "barbell" && meta.isLower ? 5 : 2.5;
}

/** The step for the reps buttons: 1 rep, or 5 seconds for timed work. */
export function repStep(exerciseId: string, name: string): number {
  const meta = exerciseMeta(exerciseId, name);
  if (meta?.unit) return unitStep(meta.unit, showsWeightInput(meta.trackingType));
  return showsRepsInput(trackingFor(exerciseId, name)) ? 1 : 5;
}

/**
 * The frozen web demo's bar-only first weight. The logger never uses it: first weights come from history, a related
 * lift, or the member (firstWeights).
 */
export function starterWeightKg(exercise: Pick<Exercise, "equipment" | "isLower" | "type"> | undefined, fallbackIsLower: boolean): number {
  if (!exercise) return fallbackIsLower ? 20 : 10;
  if (exercise.type === "cardio" || exercise.type === "mobility" || exercise.equipment === "bodyweight" || exercise.equipment === "band") return 0;
  if (exercise.equipment === "barbell") return 20;
  if (exercise.equipment === "dumbbell") return exercise.isLower ? 10 : 6;
  if (exercise.equipment === "kettlebell") return exercise.isLower ? 12 : 8;
  if (exercise.equipment === "cable") return 10;
  if (exercise.equipment === "machine") return exercise.isLower ? 25 : 15;
  return 0;
}

/** "6-10" is [6, 10]; "8" is [8, 8]. */
export function repRange(reps: string): [number, number] {
  const nums = (reps.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0);
  const lo = nums[0] ?? 8;
  return [lo, Math.max(lo, nums[1] ?? lo)];
}

/** Reps in reserve for a target RPE: RPE 8 leaves 2. */
export function rirFor(targetRpe: number): number | null {
  return targetRpe >= 1 && targetRpe <= 10 ? Math.max(0, Math.round(10 - targetRpe)) : null;
}

type Target = { id: string; name: string; targetRpe: number };

/** Whether an exercise is counted in reps. Distance, time, rounds and calories are not. */
export function countsReps(exerciseId: string, name: string): boolean {
  const meta = exerciseMeta(exerciseId, name);
  return !meta?.unit && showsRepsInput(meta?.trackingType ?? "strength");
}

/** Reps in reserve for a planned exercise. Distance, time, rounds and calories have none: they get an effort. */
export function targetRirOf(t: Target): number | null {
  return countsReps(t.id, t.name) ? rirFor(t.targetRpe) : null;
}

export const TARGET_EFFORTS = [
  { get label() { return tx("train:workoutSession.easy"); }, rpe: 5 },
  { get label() { return tx("train:workoutSession.steady"); }, rpe: 7 },
  { get label() { return tx("train:workoutSession.hard"); }, rpe: 8 },
] as const;
export type TargetEffort = (typeof TARGET_EFFORTS)[number]["label"];

/** The effort for a target RPE: Easy up to 5, Steady up to 7, then Hard. */
export function effortFor(targetRpe: number): TargetEffort {
  return TARGET_EFFORTS.find((e) => targetRpe <= e.rpe)?.label ?? tx("train:workoutSession.hard");
}

/** The effort for a planned exercise that is not counted in reps. Null for one that is. */
export function targetEffortOf(t: Target): TargetEffort | null {
  if (countsReps(t.id, t.name)) return null;
  // A stretch is held gently, so it gets no effort word: never "Hard".
  const meta = exerciseMeta(t.id, t.name);
  return meta && historyKind(meta) === "stretch" ? null : effortFor(t.targetRpe);
}

/**
 * How targets are worded. Plain (the default) says how many reps to leave in plain words. Advanced mode (Settings)
 * gives reps in reserve and RPE. PLAN_ENGINE.md, Advanced mode.
 */
export type TrainingView = "plain" | "advanced";

/** Reps in reserve in plain words: "Stop with 2 reps left". */
export function plainRir(rir: number): string {
  if (rir <= 0) return tx("train:workoutSession.allYouVeGotWith");
  if (rir >= 4) return tx("train:workoutSession.easyPlentyLeft");
  return tx("train:workoutSession.stopWithRepLeft", { count: rir });
}

/** How hard to go, whatever the exercise: "Stop with 2 reps left" (plain), "2 RIR · RPE 8" (advanced) or "Steady". */
export function targetHint(t: Target, view: TrainingView = "plain"): string | null {
  const rir = targetRirOf(t);
  if (rir === null) return targetEffortOf(t);
  return view === "advanced" ? tx("train:workoutSession.rirRpe", { rir, value: 10 - rir }) : plainRir(rir);
}

/** How hard to go, for a screen reader. */
export function targetHintSpoken(t: Target, view: TrainingView = "plain"): string {
  const rir = targetRirOf(t);
  if (rir !== null) return view === "advanced" ? tx("train:workoutSession.keepRepInReserveRpe", { count: rir, value: 10 - rir }) : `${plainRir(rir)}.`;
  const effort = targetEffortOf(t);
  return effort ? tx("train:workoutSession.effort", { effort }) : "";
}

/** The hint for an exercise in a workout under way. Its sets hold the plan's RPE, so a swap keeps the target. */
export function liveTargetHint(e: Pick<LiveExercise, "exerciseId" | "name" | "targetRir" | "sets"> & Partial<Pick<LiveExercise, "slotIndex">>, view: TrainingView = "plain"): string | null {
  // A walk or ride added during the workout has no plan behind it, so no effort word ("Hard" was only a default).
  if (e.slotIndex === undefined && isMinutesCardio(e.exerciseId)) return null;
  return targetHint({ id: e.exerciseId, name: e.name, targetRpe: liveRpe(e) }, view);
}

function liveRpe(e: Pick<LiveExercise, "targetRir" | "sets">): number {
  return e.targetRir !== null ? 10 - e.targetRir : (e.sets.find((s) => s.setType !== "warmup")?.rpe ?? 8);
}

/**
 * The line under an exercise in a workout under way: "6-10 reps · Stop with 2 reps left · 150 s rest". A single block
 * of minutes with no rest after it says nothing about rest (it would only say "No rest").
 */
export function liveExerciseLine(e: Pick<LiveExercise, "exerciseId" | "name" | "targetReps" | "targetRir" | "sets" | "restSec"> & Partial<Pick<LiveExercise, "slotIndex">>, view: TrainingView = "plain"): string {
  return liveExerciseParts(e, view).join(DOT_JOIN);
}

/**
 * liveExerciseLine's parts, for a screen that lays each one out as its own wrapping item with the dot in the gap
 * before it, so a dot never starts or ends a line.
 */
export function liveExerciseParts(e: Pick<LiveExercise, "exerciseId" | "name" | "targetReps" | "targetRir" | "sets" | "restSec"> & Partial<Pick<LiveExercise, "slotIndex">>, view: TrainingView = "plain"): string[] {
  const titled = exerciseTitle(e.exerciseId, e.name, e.targetReps) !== e.name;
  // A block of minutes with no rest between rounds says nothing about rest: "No rest" under a walk read as a warning.
  const rest = isMinutesCardio(e.exerciseId) && e.restSec <= 0 ? null : restText(e.restSec);
  return [titled ? null : targetWithAim(e.targetReps, e.exerciseId, e.name), liveTargetHint(e, view), rest].filter((p): p is string => Boolean(p));
}

/** The middle dot between the parts of a line, and the same with the spaces either side, as the parts are joined. */
export const DOT = "·";
const DOT_JOIN = ` ${DOT} `;

/**
 * A plan's amount in its short form, after a count of sets (“3 × 6 to 10”): a range of reps as “6 to 10”, the same
 * words as targetWithAim's “6 to 10 reps” without the unit; an amount with a unit as targetText says it (“800 m”);
 * anything else as the plan wrote it (“8”, “30”).
 */
export function compactAmount(reps: string, exerciseId: string, name: string): string {
  const meta = exerciseMeta(exerciseId, name);
  if (meta?.unit) return targetText(reps, exerciseId, name);
  if (showsRepsInput(meta?.trackingType ?? "strength") && /^\s*\d+\s*-\s*\d+\s*$/.test(reps)) {
    const [lo, hi] = repRange(reps);
    if (lo !== hi) return tx("train:workoutSession.rangeCompact", { lo, hi });
  }
  return reps.trim();
}

/** Sets and the amount in their short form, for a tight line: “3 × 6 to 10”, “4 × 800 m”. */
export function setsByAmount(sets: number, reps: string, exerciseId: string, name: string): string {
  return tx("train:workoutSession.setsTimes", { sets, amount: compactAmount(reps, exerciseId, name) });
}

/**
 * A planned exercise on one line, for a day with no logger (a cardio or circuit day's card, the timer): its name, the
 * amount in the coach's words (targetWithAim: “6 to 10 reps”, never “6-10”), how hard, and with `sets` the count of
 * sets before the amount (“3 × 6 to 10 reps”) and the rest between them.
 */
export function plannedExerciseLine(e: Pick<ExerciseTemplate, "id" | "name" | "sets" | "reps" | "restSec" | "targetRpe">, view: TrainingView = "plain", opts: { sets?: boolean } = {}): string {
  const amount = targetWithAim(e.reps, e.id, e.name);
  const several = opts.sets === true && e.sets > 1;
  return [e.name, several ? tx("train:workoutSession.setsTimes", { sets: e.sets, amount }) : amount, targetHint(e, view), several && e.restSec > 0 ? restText(e.restSec) : null].filter(Boolean).join(DOT_JOIN);
}

/**
 * The logger's heading for an exercise: exerciseTitle, except that two or more rounds of a block of minutes say so,
 * "Brisk walk · 2 rounds of 20 min", where one block reads "Brisk walk · 20 min".
 */
export function liveExerciseTitle(e: Pick<LiveExercise, "exerciseId" | "name" | "targetReps" | "sets">): string {
  const working = e.sets.filter((s) => s.setType !== "warmup").length;
  if (isMinutesCardio(e.exerciseId) && working >= 2) {
    return tx("train:workoutSession.roundsOf", { name: e.name, count: working, amount: keepNumberWithUnit(targetText(e.targetReps, e.exerciseId, e.name)) });
  }
  return keepNumberWithUnit(exerciseTitle(e.exerciseId, e.name, e.targetReps));
}

/**
 * A number and the word after it kept on one line with a no-break space: “20 min” never wraps to leave “min” alone on
 * the next line. Only the space between a digit and a letter changes.
 */
export function keepNumberWithUnit(text: string): string {
  return text.replace(/(\d) (?=\p{L})/gu, "$1 ");
}

/** An exercise with its amount beside it: "Run · 800 m", "Ski erg · 1,000 m". Lifts are just their name. */
export function exerciseTitle(exerciseId: string, name: string, reps: string): string {
  const meta = exerciseMeta(exerciseId, name);
  return meta?.unit && meta.type === "cardio" ? `${name} · ${targetText(reps, exerciseId, name)}` : name;
}

/**
 * A rep amount in the coach's words: a plan's range as “6 to 10 reps” (never “6-10”), with what today's sets aim for
 * when `aims` are given, so the range and today's targets never read as a contradiction (double progression starts at
 * the bottom of the range): “6 to 10 reps, aim for 6”; two neighbouring counts “aim for 10 or 11”; a wider spread “aim
 * for 8 to 10”. The plain amount (targetText) for one number, a range written another way, or anything not counted in
 * reps (timed, distance). The session preview, the logger's exercise line and Up next all use it, so they agree.
 */
export function targetWithAim(reps: string, exerciseId: string, name: string, aims: ReadonlyArray<number> = []): string {
  const plain = targetText(reps, exerciseId, name);
  const meta = exerciseMeta(exerciseId, name);
  if (meta?.unit || !showsRepsInput(meta?.trackingType ?? "strength") || !/^\s*\d+\s*-\s*\d+\s*$/.test(reps)) return plain;
  const [lo, hi] = repRange(reps);
  if (lo === hi) return plain;
  if (!aims.length) return tx("train:workoutSession.rangeReps", { lo, hi });
  const from = Math.min(...aims);
  const to = Math.max(...aims);
  if (from === to) return tx("train:workoutSession.rangeAimFor", { lo, hi, aim: from });
  return tx(to - from === 1 ? "train:workoutSession.rangeAimForEither" : "train:workoutSession.rangeAimForSpread", { lo, hi, from, to });
}

/** Up next's count for an exercise: its working sets and how many are done. A warm-up is not a set here, as on the preview. */
export function upNextCounts(e: { sets: ReadonlyArray<{ done?: boolean; setType?: string }> }): { done: number; total: number } {
  // With no working sets left (every one turned into a warm-up), every set counts, so it never reads “0 sets”, 0/0.
  const working = e.sets.filter((s) => s.setType !== "warmup");
  const counted = working.length > 0 ? working : e.sets;
  return { done: counted.filter((s) => s.done).length, total: counted.length };
}

/**
 * Whether Up next's row for an exercise shows a set under way there: the workout's running set (`activeSetId`) is one of
 * its sets, a warm-up included, started and then left for another exercise. Its count alone (“0/3”) gave no sign of it.
 */
export function upNextRunning(e: { sets: ReadonlyArray<{ id: string; done?: boolean }> }, activeSetId: string | null | undefined): boolean {
  return Boolean(activeSetId) && e.sets.some((s) => s.id === activeSetId && !s.done);
}

/**
 * What a screen reader hears after Up next's row (upNextSpoken) while a set is under way there: that a set is in
 * progress and for how long (`clock`, in words).
 */
export function upNextRunningSpoken(clock: string): string {
  return tx("train:workoutSession.upNextRunning", { clock });
}

/**
 * "4 sets · 800 m · 2 min rest · Hard". The amount is left out when exerciseTitle already shows it. `aims`, today's
 * reps for each set, words a range with what today aims for (targetWithAim).
 */
export function targetSummary(t: Target & { reps: string; sets?: number | undefined; restSec: number }, view: TrainingView = "plain", aims: ReadonlyArray<number> = []): string {
  return targetSummaryParts(t, view, aims).join(DOT_JOIN);
}

/** targetSummary's parts, for a screen that lays each one out as its own wrapping item (see liveExerciseParts). */
export function targetSummaryParts(t: Target & { reps: string; sets?: number | undefined; restSec: number }, view: TrainingView = "plain", aims: ReadonlyArray<number> = []): string[] {
  const titled = exerciseTitle(t.id, t.name, t.reps) !== t.name;
  const rest = t.restSec <= 0 && t.sets === 1 ? null : restText(t.restSec);
  return [t.sets === undefined ? null : tx("train:workoutSession.set", { count: t.sets }), titled ? null : targetWithAim(t.reps, t.id, t.name, aims), rest, targetHint(t, view)].filter((p): p is string => Boolean(p));
}

// ---------------------------------------------------------------- History and progression

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Working sets done last time for an exercise, from the most recent finished workout that has it. */
export function lastWorkingSets(history: WorkoutEntry[], exerciseId: string): LoggedSet[] | null {
  const sorted = [...history].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || b.date.localeCompare(a.date));
  for (const w of sorted) {
    const sets = w.exercises.filter((e) => canonicalExerciseId(e.exerciseId, e.name) === exerciseId).flatMap((e) => e.sets);
    const working = sets.filter((s) => s.done && s.setType !== "warmup");
    if (working.length) return working;
  }
  return null;
}

export type Prefill = {
  sets: Array<{ weightKg: number; reps: number }>;
  hasHistory: boolean;
  suggestion: string | null;
  /** True when there is no history and no sound estimate: weights are 0 and the member picks one. */
  pickWeight: boolean;
  replacement?: Exercise | undefined;
};

/**
 * First weights for an exercise with no history: estimated from a related lift when there is a sound ratio,
 * otherwise left at 0 for the member to pick. Never a made-up default.
 */
export function firstWeights(exerciseId: string, name: string, history: WorkoutEntry[], opts: { sets: number; reps: number; rir: number | null }): { weightKg: number; suggestion: string | null; pickWeight: boolean } {
  const meta = exerciseMeta(exerciseId, name);
  const type = meta?.trackingType ?? "strength";
  if (!showsWeightInput(type) || isAssistedExercise(meta)) return { weightKg: 0, suggestion: null, pickWeight: false };
  const estimate = estimateFromRelated(exerciseId, history, { reps: opts.reps, rir: opts.rir ?? 2, step: weightStep(exerciseId, name) });
  return estimate ? { weightKg: estimate.weightKg, suggestion: estimate.text, pickWeight: false } : { weightKg: 0, suggestion: firstTimeWords(meta, opts.reps, opts.rir), pickWeight: true };
}

/** "First time? Pick a weight you could lift about 8 times.", or for a carry, a weight to carry for the full time or distance. */
function firstTimeWords(meta: Exercise | undefined, reps: number, rir: number | null | undefined): string {
  if (meta && isCarried(meta)) return tx(meta.unit ? "train:liftEstimates.firstTimeCarryDistance" : "train:liftEstimates.firstTimeCarryTime");
  return firstTimeText(reps, rir);
}

/**
 * Weights and reps for a planned exercise: last time's sets moved on by double progression (add reps up to the top of
 * the range, then add the smallest load and drop back to the bottom), then by the last session feedback, and lighter
 * in a deload week.
 */
export function prefillSets(template: Pick<ExerciseTemplate, "id" | "name" | "sets" | "reps" | "targetRpe" | "isLower">, ctx: PrefillContext): Prefill {
  const id = canonicalExerciseId(template.id, template.name);
  const meta = exerciseMeta(id, template.name);
  const type = meta?.trackingType ?? "strength";
  const loadable = showsWeightInput(type);
  const assisted = isAssistedExercise(meta);
  const [lo, hi] = repRange(template.reps);
  const step = weightStep(id, template.name);
  const last = lastWorkingSets(ctx.history, id);
  let weights: number[];
  let reps: number[];
  let suggestion: string | null = null;
  let pickWeight = false;

  if (!last) {
    reps = Array.from({ length: template.sets }, () => (showsRepsInput(type) && !meta?.unit ? lo : hi));
    const first = firstWeights(id, template.name, ctx.history, { sets: template.sets, reps: reps[0] ?? lo, rir: rirFor(template.targetRpe) });
    weights = Array.from({ length: template.sets }, () => first.weightKg);
    suggestion = first.suggestion;
    pickWeight = first.pickWeight;
  } else {
    const at = (i: number) => last[Math.min(i, last.length - 1)]!;
    const lastReps = last.map((s) => s.reps);
    weights = Array.from({ length: template.sets }, (_, i) => at(i).weightKg);
    reps = Array.from({ length: template.sets }, (_, i) => at(i).reps);
    if (meta?.event && (meta.unit || !showsRepsInput(type))) {
      // Distances, rounds and timed work follow the event plan. Weights carry over from last time.
      reps = reps.map(() => hi);
      suggestion = loadable ? tx("train:workoutSession.sameWeightAsLastTime") : null;
    } else if (!showsRepsInput(type)) {
      suggestion = tx("train:workoutSession.sameAsLastTime");
    } else if (loadable && !assisted && weights.some((w) => w > 0) && missedStreak(ctx.history, id, lo) >= REDUCE_AFTER_MISSES) {
      // Missed the bottom of the range twice running: a step lighter, back to the bottom of the range.
      weights = weights.map((w) => Math.max(0, roundTo(w - Math.max(step, w * REDUCE_SHARE), step)));
      reps = reps.map(() => lo);
      suggestion = tx("plan:adaptive.reduce", { lo });
    } else if (loadable && missedStreak(ctx.history, id, lo) === 1) {
      // Missed once: the same weight, aiming for the bottom of the range.
      reps = reps.map(() => lo);
      suggestion = tx("plan:adaptive.hold", { lo });
    } else if (doubleProgression(lastReps.slice(0, template.sets), hi, rirFor(template.targetRpe) ?? 2) === "add-load") {
      if (loadable && !(assisted && weights.every((w) => w <= 0))) {
        // Assisted work gets lighter help instead of more load.
        weights = weights.map((w) => Math.max(0, roundTo(w + (assisted ? -step : step), 0.5)));
        reps = reps.map(() => lo);
        suggestion = assisted ? tx("train:workoutSession.lessHelpKgOffAfter", { step, hi }) : tx("train:workoutSession.upKgAfterRepsOn", { step, hi });
      } else {
        reps = reps.map((r) => r + 1);
        suggestion = tx("train:workoutSession.topOfTheRangeAdd");
      }
    } else {
      reps = reps.map((r) => Math.min(hi, Math.max(lo, r + 1)));
      suggestion = tx("train:workoutSession.sameWeightOneMoreRep", { hi });
    }
  }

  // Session feedback moves the targets a little, or suggests a swap after repeated pain.
  let replacement: Exercise | undefined;
  if (ctx.feedback.length) {
    const asLogged: LoggedExercise = { exerciseId: id, name: template.name, isLower: template.isLower, sets: [] };
    const adj = feedbackAdjustment(asLogged, ctx.feedback, ctx.age, ctx.equipment);
    if (adj.replacement) {
      replacement = adj.replacement;
      suggestion = adj.note;
    } else if (last && (adj.weightDelta !== 0 || adj.repDelta !== 0)) {
      weights = weights.map((w) => Math.max(0, w + (loadable ? adj.weightDelta : 0)));
      reps = reps.map((r) => Math.max(1, r + adj.repDelta));
      suggestion = adj.note;
    }
  }

  const deload = ctx.week > 0 && ctx.deloadEvery > 0 && ctx.week % ctx.deloadEvery === 0;
  if (deload && loadable) {
    weights = weights.map((w) => (w > 0 ? roundTo(w * 0.75, 2.5) : w));
    suggestion = tx("train:workoutSession.deloadWeekAbout25Lighter");
  } else if (ctx.lighter && last && loadable && !assisted && weights.some((w) => w > 0)) {
    weights = weights.map((w) => (w > 0 ? Math.max(step, roundTo(w * ctx.lighter!.share, step)) : w));
    suggestion = ctx.lighter.reason;
  }

  // One set fewer for a muscle that did a lot in the last 2 days.
  const trim = !deload && ctx.recentMuscles ? muscleMapTrim(id, weights.length, ctx.recentMuscles) : null;
  if (trim) {
    weights = weights.slice(0, trim.sets);
    reps = reps.slice(0, trim.sets);
    suggestion = suggestion ? `${suggestion} ${trim.reason}` : trim.reason;
  }

  return { sets: weights.map((weightKg, i) => ({ weightKg, reps: reps[i] ?? lo })), hasHistory: last !== null, suggestion, pickWeight, ...(replacement ? { replacement } : {}) };
}

// ---------------------------------------------------------------- Session detail

export type SessionExerciseDetail = {
  exerciseId: string;
  name: string;
  sets: number;
  reps: string;
  restSec: number;
  targetRir: number | null;
  targetRpe: number;
  /** Today's weights and reps, as the logger will prefill them. */
  plannedSets: Array<{ weightKg: number; reps: number }>;
  suggestion: string | null;
  /** No weight to suggest yet: show reps only. */
  pickWeight: boolean;
};

export type SessionDetail = { title: string; estMinutes: number; totalSets: number; exercises: SessionExerciseDetail[] };

/** What a planned session holds, with today's targets: the session detail screen. */
export function sessionDetail(day: ProgrammeDay, ctx: PrefillContext): SessionDetail {
  const exercises = day.exercises.map((t) => {
    const p = prefillSets(t, ctx);
    return {
      exerciseId: p.replacement?.id ?? t.id,
      name: p.replacement?.name ?? t.name,
      sets: t.sets,
      reps: t.reps,
      restSec: t.restSec,
      targetRir: targetRirOf(t),
      targetRpe: t.targetRpe,
      plannedSets: p.sets,
      suggestion: p.suggestion,
      pickWeight: p.pickWeight,
    };
  });
  return {
    title: day.title,
    estMinutes: day.estMinutes > 0 ? day.estMinutes : estimateSessionMinutes(day.exercises),
    totalSets: day.exercises.reduce((n, e) => n + e.sets, 0),
    exercises,
  };
}

/** "Rest 2 min", "Rest 2 min 30 s", joined by no-break spaces so a line never ends inside it. */
export function restText(sec: number): string {
  if (sec <= 0) return tx("train:workoutSession.noRest");
  // Written as Settings writes it ("2 min 30 s"), never "150 s". A narrow screen moves the whole rest to the next line
  // rather than leaving "rest" or "s" there alone.
  return tx("train:workoutSession.lengthRest", { length: restLengthText(sec) }).replace(/ /g, "\u00a0");
}

// ---------------------------------------------------------------- Starting

function setFrom(id: string, s: { weightKg: number; reps: number }, rpe: number, setType: SetType = "working"): LiveSet {
  return { id, weightKg: s.weightKg, reps: s.reps, rpe, done: false, setType };
}

function exerciseFrom(seq: number, t: ExerciseTemplate, ctx: PrefillContext, slotIndex?: number): { exercise: LiveExercise; seq: number } {
  const p = prefillSets(t, ctx);
  const id = p.replacement?.id ?? canonicalExerciseId(t.id, t.name);
  const name = p.replacement?.name ?? t.name;
  const key = `x${seq++}`;
  // A suggested replacement starts from its own history or estimate, never the old exercise's weights.
  const swapFirst = p.replacement ? replacementWeights(p.replacement, ctx.history, { sets: t.sets, reps: p.sets[0]?.reps ?? repRange(t.reps)[0], rir: rirFor(t.targetRpe) }) : null;
  const sets = p.sets.map((s, i) => setFrom(`s${seq++}`, swapFirst ? { weightKg: swapFirst.weights[i] ?? swapFirst.weights.at(-1) ?? 0, reps: s.reps } : s, t.targetRpe));
  const pickWeight = swapFirst ? swapFirst.pickWeight : p.pickWeight;
  return {
    exercise: {
      key,
      ...(slotIndex !== undefined ? { slotIndex } : {}),
      exerciseId: id,
      name,
      isLower: p.replacement?.isLower ?? t.isLower,
      restSec: Math.max(0, t.restSec),
      targetReps: t.reps,
      targetRir: targetRirOf(t),
      hasHistory: p.hasHistory,
      ...(p.suggestion ? { suggestion: p.suggestion } : {}),
      ...(pickWeight ? { pickWeight: true } : {}),
      sets,
    },
    seq,
  };
}

export function startWorkout(input: {
  id: string;
  programme: Pick<Programme, "id" | "deloadEvery">;
  day: ProgrammeDay;
  planId?: string | null;
  planSessionId?: string | null;
  date: string;
  week: number;
  now: number;
  ctx: PrefillContext;
}): LiveWorkout {
  let seq = 1;
  const exercises: LiveExercise[] = [];
  input.day.exercises.forEach((t, i) => {
    const made = exerciseFrom(seq, t, input.ctx, i);
    seq = made.seq;
    exercises.push(made.exercise);
  });
  // Warm-ups on: one lighter set before each heavy lift that has a weight to warm up to.
  if (input.ctx.defaults?.warmupSets) {
    for (const [i, e] of exercises.entries()) {
      const meta = exerciseMeta(e.exerciseId, e.name);
      const first = e.sets.find((s) => s.setType === "working");
      if (!meta || exerciseTier(meta) !== 1 || !first || first.weightKg < 20) continue;
      exercises[i] = { ...e, sets: [setFrom(`s${seq}`, { weightKg: roundTo(first.weightKg * 0.5, 2.5), reps: (first.reps ?? 8) + 2 }, 5, "warmup"), ...e.sets] };
      seq++;
    }
  }
  return {
    id: input.id,
    programmeId: input.programme.id,
    planId: input.planId ?? null,
    planSessionId: input.planSessionId ?? null,
    dayId: input.day.id,
    title: input.day.title,
    date: input.date,
    week: Math.max(1, input.week),
    startedAt: input.now,
    exercises,
    focus: { exIdx: 0, setIdx: 0 },
    view: "focus",
    restFrom: null,
    rest: null,
    activeSetId: null,
    seq,
    plannedSets: plannedWorkingSets(input.day),
    plannedBlocks: plannedWorkingSets({ exercises: input.day.exercises.filter((e) => isMinutesCardio(e.id)) }),
  };
}

/** Working sets a planned session holds. */
export function plannedWorkingSets(day: Pick<ProgrammeDay, "exercises">): number {
  return day.exercises.reduce((n, e) => n + Math.max(0, e.sets), 0);
}

/** Weights for an exercise swapped in: its own last sets, an estimate from a related lift, or none. */
function replacementWeights(ex: Exercise, history: WorkoutEntry[], opts: { sets: number; reps: number; rir: number | null }): { weights: number[]; reps: number[] | null; pickWeight: boolean } {
  const last = lastWorkingSets(history, ex.id);
  if (last) return { weights: last.map((s) => s.weightKg), reps: last.map((s) => s.reps), pickWeight: false };
  const first = firstWeights(ex.id, ex.name, history, opts);
  return { weights: [first.weightKg], reps: null, pickWeight: first.pickWeight };
}

// ---------------------------------------------------------------- Finding things

export function findSet(w: LiveWorkout, setId: string): { exIdx: number; setIdx: number; exercise: LiveExercise; set: LiveSet } | null {
  for (let exIdx = 0; exIdx < w.exercises.length; exIdx++) {
    const exercise = w.exercises[exIdx]!;
    const setIdx = exercise.sets.findIndex((s) => s.id === setId);
    if (setIdx >= 0) return { exIdx, setIdx, exercise, set: exercise.sets[setIdx]! };
  }
  return null;
}

/** The focused exercise and set, kept in range. */
export function focused(w: LiveWorkout): { exIdx: number; setIdx: number; exercise: LiveExercise | null; set: LiveSet | null } {
  const exIdx = Math.min(Math.max(0, w.focus.exIdx), Math.max(0, w.exercises.length - 1));
  const exercise = w.exercises[exIdx] ?? null;
  const setIdx = exercise ? Math.min(Math.max(0, w.focus.setIdx), Math.max(0, exercise.sets.length - 1)) : 0;
  return { exIdx, setIdx, exercise, set: exercise?.sets[setIdx] ?? null };
}

/** The next set not done, after the given one, wrapping to the start. Stays put when every set is done. */
export function nextIncompleteFocus(exercises: Array<{ sets: Array<{ done: boolean }> }>, exIdx: number, setIdx: number): { exIdx: number; setIdx: number } {
  const cur = exercises[exIdx];
  if (cur) for (let j = setIdx + 1; j < cur.sets.length; j++) if (!cur.sets[j]?.done) return { exIdx, setIdx: j };
  for (let i = exIdx + 1; i < exercises.length; i++) {
    const j = exercises[i]!.sets.findIndex((s) => !s.done);
    if (j !== -1) return { exIdx: i, setIdx: j };
  }
  for (let i = 0; i < exercises.length; i++) {
    const j = exercises[i]!.sets.findIndex((s) => !s.done);
    if (j !== -1) return { exIdx: i, setIdx: j };
  }
  return { exIdx, setIdx };
}

const mapSet = (w: LiveWorkout, setId: string, fn: (s: LiveSet) => LiveSet): LiveWorkout => ({
  ...w,
  exercises: w.exercises.map((e) => (e.sets.some((s) => s.id === setId) ? { ...e, sets: e.sets.map((s) => (s.id === setId ? fn(s) : s)) } : e)),
});

const mapExercise = (w: LiveWorkout, key: string, fn: (e: LiveExercise) => LiveExercise): LiveWorkout => ({
  ...w,
  exercises: w.exercises.map((e) => (e.key === key ? fn(e) : e)),
});

const untimed = (s: LiveSet): LiveSet => {
  const { startedAt: _s, completedAt: _c, restSeconds: _r, ...rest } = s;
  return rest;
};

// ---------------------------------------------------------------- Timing events

/**
 * What the set's one button does now: Start set, or Done once the set is under way. Asked of the workout as it is at
 * the tap, not as the screen last drew it, so a quick second tap is Done even before Done is drawn (a done set has
 * neither: the button is not shown).
 */
export function startOrDone(w: Pick<LiveWorkout, "activeSetId">, setId: string): "start" | "done" {
  return w.activeSetId === setId ? "done" : "start";
}

/** How long after Start set the same button ignores presses as Done, so a double tap never finishes the set. */
export const DONE_GUARD_MS = 500;

/**
 * Done counts once the set has run for DONE_GUARD_MS. Before that a press is a double tap on Start set, and is ignored.
 * A negative time (the phone's clock was set back while the set ran) counts as ready, so Done never goes dead.
 */
export function doneReady(runningMs: number): boolean {
  return runningMs < 0 || runningMs >= DONE_GUARD_MS;
}

/**
 * What a press on the set's one button does now: start the set, finish it, or nothing (a second press within
 * DONE_GUARD_MS of Start set). The button looks the same either way.
 */
export function pressStartOrDone(w: LiveWorkout, setId: string, now: number): "start" | "done" | "ignore" {
  if (startOrDone(w, setId) === "start") return "start";
  const startedAt = findSet(w, setId)?.set.startedAt;
  if (typeof startedAt !== "number") return "done";
  return doneReady(now - startedAt) ? "done" : "ignore";
}

/**
 * Start set: ends any rest, records the rest since the last tick on this set, and starts timing it.
 * Starting another set while one is being timed moves the timing to the new one.
 */
export function startSet(w: LiveWorkout, setId: string, now: number): LiveWorkout {
  const found = findSet(w, setId);
  if (!found || found.set.done) return w;
  let next = w.activeSetId && w.activeSetId !== setId ? mapSet(w, w.activeSetId, untimed) : w;
  const restSeconds = next.restFrom ? Math.max(0, Math.round(((next.restFrom.endedAt ?? now) - next.restFrom.at) / 1000)) : undefined;
  next = mapSet(next, setId, (s) => ({ ...untimed(s), startedAt: now, ...(restSeconds !== undefined ? { restSeconds } : {}) }));
  return { ...next, activeSetId: setId, restFrom: null, rest: null, focus: { exIdx: found.exIdx, setIdx: found.setIdx } };
}

/**
 * Tick a set: it ends now and the rest timer starts. Ticked without Start set, it has no duration and no measured rest.
 * Ticking a done set again unticks it.
 */
/** Ticks a set done (or back). autoRest false: the rest clock still counts up, but no countdown starts. */
export function tickSet(w: LiveWorkout, setId: string, now: number, opts: { autoRest?: boolean } = {}): LiveWorkout {
  const found = findSet(w, setId);
  if (!found) return w;
  if (found.set.done) {
    const next = mapSet(w, setId, (s) => ({ ...untimed(s), done: false }));
    // While another set runs, it keeps running and the member stays where they are: the focus (and with it the
    // running set's Done and clock) never moves to the set just unticked, so a press meant for Done never lands on
    // that set's Start set and moves the timing to it. With no set running, the unticked set is opened, as before.
    const running = Boolean(w.activeSetId) && w.activeSetId !== setId;
    return {
      ...next,
      rest: w.rest?.afterSetId === setId ? null : w.rest,
      restFrom: w.restFrom?.setId === setId ? null : w.restFrom,
      activeSetId: w.activeSetId === setId ? null : w.activeSetId,
      focus: running ? w.focus : { exIdx: found.exIdx, setIdx: found.setIdx },
    };
  }
  const timed = w.activeSetId === setId && found.set.startedAt !== undefined;
  let next = mapSet(w, setId, (s) => ({ ...(timed ? s : untimed(s)), done: true, completedAt: now }));
  // First time on an exercise: the weight picked for this set fills the later sets still without one.
  const picked = found.set.weightKg;
  if (picked > 0 && found.set.setType === "working") {
    const fills = found.exercise.sets.filter((s, i) => i > found.setIdx && !s.done && s.setType === "working" && s.weightKg <= 0).map((s) => s.id);
    next = mapExercise(next, found.exercise.key, (e) => ({
      ...e,
      sets: e.sets.map((s) => (fills.includes(s.id) ? { ...s, weightKg: picked } : s)),
    }));
    // The app filled those weights, not the member: what they were filled with moves with it (setsStartedNotTicked).
    next = refilled(next, fills, (was) => ({ ...was, weightKg: picked }));
  }
  const restSec = Math.max(0, found.exercise.restSec);
  // A block of minutes with no rest (a walk between lifts) starts no rest clock: the next lift showed "Resting 00:00".
  const noRest = restSec === 0 && isMinutesCardio(found.exercise.exerciseId);
  return {
    ...next,
    activeSetId: timed ? null : w.activeSetId === setId ? null : w.activeSetId,
    restFrom: noRest ? null : { setId, at: now },
    rest: restSec > 0 && opts.autoRest !== false ? { afterSetId: setId, startedAt: now, endsAt: now + restSec * 1000, totalSec: restSec } : null,
    focus: nextIncompleteFocus(next.exercises, found.exIdx, found.setIdx),
  };
}

/** -15 s / +15 s: changes only the rest that is running. The exercise's planned rest stays as it was. */
export function adjustRest(w: LiveWorkout, deltaSec: number, now: number): LiveWorkout {
  if (!w.rest) return w;
  const latest = Math.min(w.rest.startedAt + MAX_REST_SEC * 1000, w.rest.endsAt + deltaSec * 1000);
  const endsAt = Math.max(now, latest);
  return { ...w, rest: endsAt <= now ? null : { ...w.rest, endsAt, totalSec: Math.max(1, Math.round((endsAt - w.rest.startedAt) / 1000)) } };
}

/** Skip: stops the countdown and ends the rest now. The next Start set records rest up to this moment. */
export function skipRest(w: LiveWorkout, now: number): LiveWorkout {
  const restFrom = w.restFrom && w.restFrom.endedAt === undefined ? { ...w.restFrom, endedAt: Math.max(w.restFrom.at, now) } : w.restFrom;
  return { ...w, rest: null, restFrom };
}

/** The countdown reached zero on its own. Rest is still measured until Start set. */
export function endRestCountdown(w: LiveWorkout): LiveWorkout {
  return w.rest ? { ...w, rest: null } : w;
}

/**
 * Whole seconds left, never more than the rest's length. The screen's clock ticks once a second, so the `now` it
 * passes can be up to a second older than the tick that started the rest: without the cap a 150 s rest showed 2:31.
 * The end time itself (and the alert scheduled for it) is unchanged.
 */
export function restRemainingSec(w: Pick<LiveWorkout, "rest">, now: number): number {
  if (!w.rest) return 0;
  const left = Math.max(0, Math.ceil((w.rest.endsAt - now) / 1000));
  // A rest saved on the phone by an older build may have no length: it keeps the plain count.
  return Number.isFinite(w.rest.totalSec) && w.rest.totalSec > 0 ? Math.min(w.rest.totalSec, left) : left;
}

/** Seconds since the last tick, for the rest clock once the countdown is over. */
export function restElapsedSec(w: Pick<LiveWorkout, "restFrom">, now: number): number {
  return w.restFrom ? Math.max(0, Math.floor(((w.restFrom.endedAt ?? now) - w.restFrom.at) / 1000)) : 0;
}

/** How long the set being timed has been going. */
export function activeSetElapsedSec(w: LiveWorkout, now: number): number {
  const found = w.activeSetId ? findSet(w, w.activeSetId) : null;
  return found?.set.startedAt !== undefined ? Math.max(0, Math.floor((now - found.set.startedAt) / 1000)) : 0;
}

export function elapsedSec(w: Pick<LiveWorkout, "startedAt">, now: number): number {
  return Math.max(0, Math.floor((now - w.startedAt) / 1000));
}

/** "01:30", "1:02:05". */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

// ---------------------------------------------------------------- Editing

/** The most a set holds: its weight in kilos, and its reps (or seconds or metres). The logger's fields refuse more. */
export const SET_MAX_KG = 500;
export const SET_MAX_REPS = 10000;

export function updateSet(w: LiveWorkout, setId: string, patch: Partial<Pick<LiveSet, "weightKg" | "reps">>): LiveWorkout {
  const clean: Partial<Pick<LiveSet, "weightKg" | "reps">> = {};
  if (patch.weightKg !== undefined && Number.isFinite(patch.weightKg)) clean.weightKg = Math.min(SET_MAX_KG, Math.max(0, Math.round(patch.weightKg * 100) / 100));
  // Reps, or seconds and metres for timed and distance work.
  if (patch.reps !== undefined && Number.isFinite(patch.reps)) clean.reps = Math.min(SET_MAX_REPS, Math.max(0, Math.round(patch.reps)));
  const found = findSet(w, setId);
  // The figures as filled in, kept the first time the member changes this set, so a change can be told later.
  const filled = found && !w.filled?.[setId] ? { ...w, filled: { ...w.filled, [setId]: { weightKg: found.set.weightKg, reps: found.set.reps } } } : w;
  return mapSet(filled, setId, (s) => ({ ...s, ...clean }));
}

/**
 * The sets the member started or changed but has not ticked, in order: the one under way (Start set pressed, Done not),
 * warm-up included, and any whose weight or reps they typed or stepped away from what was filled in (a set changed and
 * changed back is not one). A set only filled in, from the plan or from last time, is not. Only ticked sets are saved,
 * so these are the ones a finish now would lose that the member worked on. Each with its exercise and its name in the
 * list, as the set rows name it (“Set 2”, “Warm-up set”).
 */
export function setsStartedNotTicked(w: LiveWorkout): Array<{ setId: string; exercise: string; set: string }> {
  const out: Array<{ setId: string; exercise: string; set: string }> = [];
  for (const e of w.exercises) {
    const working = e.sets.filter((s) => s.setType !== "warmup").length;
    e.sets.forEach((s, i) => {
      if (s.done) return;
      const was = w.filled?.[s.id];
      const changed = was !== undefined && (was.weightKg !== s.weightKg || was.reps !== s.reps);
      if (w.activeSetId !== s.id && !changed) return;
      const n = e.sets.slice(0, i + 1).filter((x) => x.setType !== "warmup").length;
      out.push({ setId: s.id, exercise: e.name, set: liveSetName(e.exerciseId, s.setType, Math.max(1, n), working) });
    });
  }
  return out;
}

/**
 * The finish confirmation's line about sets the member started or changed but did not tick (setsStartedNotTicked):
 * one is named (“Set 2 of Machine hack squat isn’t ticked, so it won’t be saved.”), more are counted (“2 sets you worked
 * on aren’t ticked, so they won’t be saved.”). Null when there are none: sets the member never touched are the
 * plan's, already counted in the title, and nothing they did is lost.
 */
export function finishUntickedLine(sets: ReadonlyArray<{ exercise: string; set: string }>): string | null {
  if (sets.length === 0) return null;
  if (sets.length === 1) return tx("train:workoutCredit.setNotTicked", { set: sets[0]!.set, name: sets[0]!.exercise });
  return tx("train:workoutCredit.setsStartedNotTicked", { count: sets.length });
}

export function focusSet(w: LiveWorkout, setId: string): LiveWorkout {
  const found = findSet(w, setId);
  return found ? { ...w, focus: { exIdx: found.exIdx, setIdx: found.setIdx } } : w;
}

/** Focus an exercise at its first set not done. */
export function focusExercise(w: LiveWorkout, key: string): LiveWorkout {
  const exIdx = w.exercises.findIndex((e) => e.key === key);
  if (exIdx < 0) return w;
  const open = w.exercises[exIdx]!.sets.findIndex((s) => !s.done);
  return { ...w, focus: { exIdx, setIdx: open >= 0 ? open : 0 } };
}

export function setView(w: LiveWorkout, view: LiveWorkout["view"]): LiveWorkout {
  return { ...w, view };
}

export function setNote(w: LiveWorkout, key: string, note: string): LiveWorkout {
  const text = note.slice(0, 300);
  return mapExercise(w, key, (e) => {
    const { note: _n, ...rest } = e;
    return text.trim() ? { ...rest, note: text } : rest;
  });
}

/** Adds a working set like the last one. */
export function addSet(w: LiveWorkout, key: string): LiveWorkout {
  const ex = w.exercises.find((e) => e.key === key);
  if (!ex) return w;
  const last = [...ex.sets].reverse().find((s) => s.setType === "working") ?? ex.sets.at(-1);
  const set = setFrom(`s${w.seq}`, last ?? { weightKg: 0, reps: repRange(ex.targetReps)[0] }, last?.rpe ?? 8);
  return { ...mapExercise(w, key, (e) => ({ ...e, sets: [...e.sets, set] })), seq: w.seq + 1 };
}

/** Adds a warm-up set before the working sets: half the first working weight, a few more reps. */
export function addWarmupSet(w: LiveWorkout, key: string): LiveWorkout {
  const ex = w.exercises.find((e) => e.key === key);
  if (!ex) return w;
  const first = ex.sets.find((s) => s.setType === "working");
  const warmups = ex.sets.filter((s) => s.setType === "warmup").length;
  const set = setFrom(`s${w.seq}`, { weightKg: first ? roundTo(first.weightKg * 0.5, 2.5) : 0, reps: (first?.reps ?? 8) + 2 }, 5, "warmup");
  const next = mapExercise(w, key, (e) => ({ ...e, sets: [...e.sets.slice(0, warmups), set, ...e.sets.slice(warmups)] }));
  return { ...next, seq: w.seq + 1 };
}

/** Marks a set as a warm-up, or back to working. */
export function toggleWarmup(w: LiveWorkout, setId: string): LiveWorkout {
  return mapSet(w, setId, (s) => ({ ...s, setType: s.setType === "warmup" ? "working" : "warmup" }));
}

/**
 * Moves or drops what sets were filled with (LiveWorkout.filled) when the app, not the member, gives them new figures
 * or takes them away: `next` returns the new record, or null to drop it (the set is gone, or its figures now come from
 * another exercise and count as just filled in).
 */
function refilled(w: LiveWorkout, setIds: string[], next: (was: { weightKg: number; reps: number }) => { weightKg: number; reps: number } | null): LiveWorkout {
  if (!w.filled || !setIds.some((id) => w.filled?.[id])) return w;
  const filled = { ...w.filled };
  for (const id of setIds) {
    const was = filled[id];
    if (!was) continue;
    const now = next(was);
    if (now) filled[id] = now;
    else delete filled[id];
  }
  return { ...w, filled };
}

/** Clears timing that pointed at a set or exercise that is gone. */
function forget(w: LiveWorkout, setIds: string[]): LiveWorkout {
  const gone = new Set(setIds);
  return {
    ...refilled(w, setIds, () => null),
    rest: w.rest && gone.has(w.rest.afterSetId) ? null : w.rest,
    restFrom: w.restFrom && gone.has(w.restFrom.setId) ? null : w.restFrom,
    activeSetId: w.activeSetId && gone.has(w.activeSetId) ? null : w.activeSetId,
  };
}

function clampFocus(w: LiveWorkout): LiveWorkout {
  const f = focused(w);
  return { ...w, focus: { exIdx: f.exIdx, setIdx: f.setIdx } };
}

export function removeSet(w: LiveWorkout, setId: string): LiveWorkout {
  const found = findSet(w, setId);
  if (!found) return w;
  return clampFocus(forget(mapExercise(w, found.exercise.key, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) })), [setId]));
}

export function removeExercise(w: LiveWorkout, key: string): LiveWorkout {
  const ex = w.exercises.find((e) => e.key === key);
  if (!ex) return w;
  return clampFocus(forget({ ...w, exercises: w.exercises.filter((e) => e.key !== key) }, ex.sets.map((s) => s.id)));
}

const ADDED_AMOUNT: Record<SetUnit, string> = { metres: "200", minutes: "20", rounds: "5", calories: "15" };

/**
 * Adds an exercise from the library at the end: 3 sets, prefilled from history. A walk, ride or swim in minutes is
 * one block with no rest after it (another block is Add set away).
 */
export function addExercise(w: LiveWorkout, exercise: Exercise, ctx: PrefillContext): LiveWorkout {
  const block = isMinutesCardio(exercise.id);
  const template: ExerciseTemplate = { id: exercise.id, name: exercise.name, sets: block ? 1 : 3, reps: exercise.unit ? ADDED_AMOUNT[exercise.unit] : exercise.trackingType === "time" ? "30" : "8-12", targetRpe: 8, restSec: block ? 0 : defaultRestSec(exercise, ctx.defaults), isLower: exercise.isLower, alternatives: [] };
  const made = exerciseFrom(w.seq, template, { ...ctx, feedback: [] });
  return { ...w, exercises: [...w.exercises, made.exercise], seq: made.seq, focus: { exIdx: w.exercises.length, setIdx: 0 } };
}

/**
 * Swaps an exercise for another, keeping its sets, rest and range. Weights come from the new exercise's history,
 * or a starting weight. Sets already done stay as they were logged.
 */
export function swapExercise(w: LiveWorkout, key: string, replacement: Exercise, history: WorkoutEntry[]): LiveWorkout {
  const ex = w.exercises.find((e) => e.key === key);
  if (!ex) return w;
  if (ex.sets.some((s) => s.done)) {
    // Keep what was logged as its own exercise, and swap the rest.
    const doneSets = ex.sets.filter((s) => s.done);
    const open = ex.sets.filter((s) => !s.done);
    const idx = w.exercises.findIndex((e) => e.key === key);
    const kept: LiveExercise = { ...ex, sets: doneSets };
    const swapped = swappedExercise({ ...ex, key: `x${w.seq}`, sets: open }, replacement, history);
    const exercises = [...w.exercises.slice(0, idx), kept, swapped, ...w.exercises.slice(idx + 1)];
    // The swapped sets keep their ids but take the new exercise's figures: they are just filled in again.
    return refilled({ ...w, exercises, seq: w.seq + 1, focus: { exIdx: idx + 1, setIdx: 0 } }, open.map((s) => s.id), () => null);
  }
  return refilled(mapExercise(w, key, (e) => swappedExercise(e, replacement, history)), ex.sets.map((s) => s.id), () => null);
}

function swappedExercise(ex: LiveExercise, replacement: Exercise, history: WorkoutEntry[]): LiveExercise {
  const targetReps = ex.sets[0]?.reps ?? repRange(ex.targetReps)[0];
  const first = replacementWeights(replacement, history, { sets: ex.sets.length, reps: targetReps, rir: ex.targetRir });
  const est = first.reps === null && !first.pickWeight ? firstWeights(replacement.id, replacement.name, history, { sets: ex.sets.length, reps: ex.sets[0]?.reps ?? 8, rir: ex.targetRir }).suggestion : null;
  const { slotIndex, suggestion: _s, pickWeight: _p, ...rest } = ex;
  const at = <T,>(list: T[], i: number) => list[Math.min(i, list.length - 1)];
  return {
    ...rest,
    ...(slotIndex !== undefined ? { slotIndex } : {}),
    exerciseId: replacement.id,
    name: replacement.name,
    isLower: replacement.isLower,
    hasHistory: first.reps !== null,
    ...(first.pickWeight ? { pickWeight: true, suggestion: firstTimeWords(replacement, targetReps, ex.targetRir) } : est ? { suggestion: est } : {}),
    sets: ex.sets.map((s, i) => ({ ...untimed(s), done: false, weightKg: at(first.weights, i) ?? 0, reps: (first.reps ? at(first.reps, i) : undefined) ?? s.reps })),
  };
}

/**
 * Swap choices: exercises for the same muscles, with the same equipment first, then other equipment the member has.
 * Never the exercise itself.
 */
export function swapAlternatives(exerciseId: string, owned: EquipmentType[] = [], limit = 8): Exercise[] {
  const current = exerciseById(exerciseId);
  if (!current) return [];
  // An everyday exercise (sets of reps or a hold) is never swapped for a benchmark or race station counted in metres,
  // calories or rounds (a hack squat once offered “Benchmark: ten-minute row”). Those keep every option they had.
  const sameMuscles = (e: Exercise) => e.id !== current.id && e.type === current.type && (!e.unit || !!current.unit) && e.primaryMuscles.some((m) => current.primaryMuscles.includes(m));
  const ownedSet = new Set<EquipmentType>([current.equipment, ...owned]);
  const smart = smartSwapAlternatives(current.id, [...ownedSet], 30).filter(sameMuscles);
  const pool = [...smart, ...allExercises().filter((e) => sameMuscles(e) && !smart.includes(e))].filter((e) => ownedSet.has(e.equipment));
  const same = pool.filter((e) => e.equipment === current.equipment);
  const other = pool.filter((e) => e.equipment !== current.equipment);
  return [...same, ...other].slice(0, limit);
}

// ---------------------------------------------------------------- Progress and finishing

export function doneSets(w: LiveWorkout): number {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
}

/** Only blocks of minutes (a walk, a ride): the logger header and Train’s card then show no set count, just time. */
export function isMinutesOnly(w: { exercises: ReadonlyArray<{ exerciseId: string }> }): boolean {
  return w.exercises.length > 0 && w.exercises.every((e) => isMinutesCardio(e.exerciseId));
}

/**
 * The set count a workout under way shows (the logger's header, Train's “Workout in progress”): working sets done,
 * counted as Up next counts them (upNextCounts: warm-ups left out, unless an exercise has only warm-ups), leaving out
 * blocks of minutes, which are time, not sets. Display only: discarding asks doneSets, which still counts every set.
 */
export function liveSetsDone(w: { exercises: ReadonlyArray<{ exerciseId: string; sets: ReadonlyArray<{ done?: boolean; setType?: string }> }> }): number {
  return w.exercises.filter((e) => !isMinutesCardio(e.exerciseId)).reduce((n, e) => n + upNextCounts(e).done, 0);
}

/** Working sets not yet done: what "19 sets left" counts. */
export function setsLeft(w: LiveWorkout): number {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done && s.setType !== "warmup").length, 0);
}

/** A set on an exercise with no weight picked yet, about to be ticked at 0 kg. */
/** "Choose a weight you could lift about 8 times, then tick the set.": the set's reps plus the target RIR. */
export function pickWeightPrompt(w: LiveWorkout, setId: string): string {
  const found = findSet(w, setId);
  const meta = found ? exerciseMeta(found.exercise.exerciseId, found.exercise.name) : undefined;
  if (meta && isCarried(meta)) return tx(meta.unit ? "train:workoutSession.chooseACarryWeightDistance" : "train:workoutSession.chooseACarryWeightTime");
  const times = firstTimeReps(found?.set.reps ?? 8, found?.exercise.targetRir);
  return tx("train:workoutSession.chooseAWeightYouCould", { times });
}

export function needsWeight(w: LiveWorkout, setId: string): boolean {
  const found = findSet(w, setId);
  return Boolean(found && found.exercise.pickWeight && !found.set.done && found.set.weightKg <= 0);
}

/** Working volume in kg: warm-ups, assistance and bodyweight sets do not count. */
export function setsVolume(exercises: Array<{ exerciseId: string; name: string; sets: LoggedSet[] }>): number {
  let total = 0;
  for (const ex of exercises) {
    const meta = exerciseMeta(ex.exerciseId, ex.name);
    // A distance carried is not reps: a 50 m sled push is not 50 lifts.
    if (meta?.unit || isAssistedExercise(meta) || !showsWeightInput(meta?.trackingType ?? "strength")) continue;
    for (const s of ex.sets) if (s.done && s.setType !== "warmup") total += s.weightKg * s.reps;
  }
  return Math.round(total * 10) / 10;
}

/** When the last set was ticked, or the start when none has been. */
export function lastActivityAt(w: LiveWorkout): number {
  let last = w.startedAt;
  for (const e of w.exercises) for (const s of e.sets) if (s.done && s.completedAt !== undefined && s.completedAt > last) last = s.completedAt;
  for (const e of w.exercises) for (const s of e.sets) if (s.startedAt !== undefined && s.startedAt > last) last = s.startedAt;
  return last;
}

/** The last tick, or null when no set is done. */
export function lastSetAt(w: LiveWorkout): number | null {
  let last: number | null = null;
  for (const e of w.exercises) for (const s of e.sets) if (s.done && s.completedAt !== undefined && (last === null || s.completedAt > last)) last = s.completedAt;
  return last;
}

/** 30 minutes without a set (or a Start set): time to ask "Finish this workout?". */
export function isIdle(w: LiveWorkout, now: number): boolean {
  return now - lastActivityAt(w) >= AUTO_FINISH_AFTER_MS;
}

/**
 * New records against the member's own earlier workouts: a heavier estimated 1RM on a lift, or more reps on a
 * bodyweight exercise. Warm-ups never count, a first attempt is not a record, and under 18s get no lift records.
 */
export function workoutPrs(exercises: LoggedExercise[], history: WorkoutEntry[], age: number): string[] {
  const prs: string[] = [];
  const seen = new Set<string>();
  for (const ex of exercises) {
    const id = canonicalExerciseId(ex.exerciseId, ex.name);
    if (seen.has(id)) continue;
    seen.add(id);
    const meta = exerciseMeta(id, ex.name);
    const type = meta?.trackingType ?? "strength";
    const today = exercises.filter((e) => canonicalExerciseId(e.exerciseId, e.name) === id).flatMap((e) => e.sets).filter((s) => s.done && s.setType !== "warmup");
    const before = history.flatMap((w) => w.exercises.filter((e) => canonicalExerciseId(e.exerciseId, e.name) === id).flatMap((e) => e.sets)).filter((s) => s.done && s.setType !== "warmup");
    if (!today.length || !before.length) continue;
    if (type === "bodyweight") {
      const best = Math.max(...today.map((s) => s.reps));
      if (best > Math.max(...before.map((s) => s.reps))) prs.push(tx("train:workoutSession.prLine", { name: ex.name, value: meta?.unit ? unitAmount(best, meta.unit) : tx("train:workoutSession.reps", { best }) }));
      continue;
    }
    if (type !== "strength" && type !== "weighted-bodyweight") continue;
    if (isAssistedExercise(meta) || !canRecordLiftPr(age, id)) continue;
    const top = today.reduce((a, b) => (est1RM(b.weightKg, b.reps) > est1RM(a.weightKg, a.reps) ? b : a));
    const best = est1RM(top.weightKg, top.reps);
    if (best > 0 && best > Math.max(...before.map((s) => est1RM(s.weightKg, s.reps)))) prs.push(`${ex.name} ${formatTrackedWeight(top.weightKg, type)} × ${top.reps}`);
  }
  return prs;
}

/** The workout as it stands, with only done sets: what is saved live after each tick. */
export function liveEntry(w: LiveWorkout, history: WorkoutEntry[] = [], age = 0): WorkoutEntry {
  const exercises: LoggedExercise[] = w.exercises
    .map((e) => ({
      exerciseId: e.exerciseId,
      name: e.name,
      isLower: e.isLower,
      restSec: e.restSec,
      ...(e.note ? { note: e.note } : {}),
      sets: e.sets.filter((s) => s.done).map(({ id: _id, ...s }) => s),
    }))
    .filter((e) => e.sets.length > 0);
  return {
    id: w.id,
    date: w.date,
    week: w.week,
    programmeId: w.programmeId,
    dayId: w.dayId,
    title: w.title,
    durationMin: 0,
    volumeKg: setsVolume(exercises),
    prs: history.length ? workoutPrs(exercises, history, age) : [],
    exercises,
    startedAt: w.startedAt,
    ...(w.plannedSets !== undefined ? { plannedSets: w.plannedSets } : {}),
  };
}

export type FinishSummary = {
  durationMin: number; sets: number; warmups: number; volumeKg: number; prs: string[]; endedAt: number; autoFinished: boolean; credit: WorkoutCredit;
  /** Rounds of minutes in the plan, for the Sets figure only (finishSetsValue). Missing on summaries from older builds. */
  plannedBlocks?: number | undefined;
};

/**
 * The finished workout and its summary. Done sets only; warm-ups are kept but not counted. An automatic finish ends
 * at the last set, so idle time is not counted.
 */
export function finishLiveWorkout(w: LiveWorkout, input: { history: WorkoutEntry[]; age: number; now: number; auto?: boolean }): { entry: WorkoutEntry; summary: FinishSummary } {
  const auto = input.auto === true;
  const endedAt = auto ? (lastSetAt(w) ?? w.startedAt) : Math.max(w.startedAt, input.now);
  const base = liveEntry(w, input.history, input.age);
  const durationMin = Math.max(1, Math.round((endedAt - w.startedAt) / 60_000));
  const all = base.exercises.flatMap((e) => e.sets);
  const entry: WorkoutEntry = { ...base, durationMin, finishedAt: endedAt, ...(auto ? { autoFinished: true } : {}) };
  return {
    entry,
    summary: {
      durationMin,
      sets: all.filter((s) => s.setType !== "warmup").length,
      warmups: all.filter((s) => s.setType === "warmup").length,
      volumeKg: base.volumeKg,
      prs: base.prs,
      endedAt,
      autoFinished: auto,
      credit: workoutCredit(w.plannedSets, workingSetsDone(base.exercises)),
      ...(w.plannedBlocks !== undefined ? { plannedBlocks: w.plannedBlocks } : {}),
    },
  };
}

/** Set timing for a finished workout: total rest measured and time under the bar, for the summary. Null when untimed. */
export function timingSummary(entry: Pick<WorkoutEntry, "exercises">): { timedSets: number; setSec: number; restSec: number } | null {
  let timedSets = 0;
  let setSec = 0;
  let restSec = 0;
  for (const e of entry.exercises)
    for (const s of e.sets) {
      if (s.startedAt !== undefined && s.completedAt !== undefined) {
        timedSets++;
        setSec += Math.max(0, Math.round((s.completedAt - s.startedAt) / 1000));
      }
      if (s.restSeconds !== undefined) restSec += s.restSeconds;
    }
  return timedSets === 0 && restSec === 0 ? null : { timedSets, setSec, restSec };
}

/** "1 set done", "4 sets done". */
export function formatSetsDone(count: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(count) ? count : 0));
  return tx("train:workoutSession.n1SetDone", { count: safe });
}
