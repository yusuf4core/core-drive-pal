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

export function isCardioDay(day: Pick<ProgrammeDay, "exercises">): boolean {
  return day.exercises.length > 0 && day.exercises.every((template) => {
    const exercise = exerciseById(template.id);
    // Event work such as a sled push or a conditioning round is logged set by set, like strength.
    if (exercise?.event) return exercise.type === "cardio";
    return exercise?.type === "cardio" || exercise?.trackingType === "cardio" || exercise?.trackingType === "intervals" || exercise?.trackingType === "time";
  });
}

/**
 * What a planned cardio session is, in the plan's own words: its moves' names, once each ("Brisk walk", "Bike ride ·
 * Run"). Empty for a day that is not cardio.
 */
export function cardioActivityName(day: Pick<ProgrammeDay, "exercises">): string {
  if (!isCardioDay(day)) return "";
  const names: string[] = [];
  for (const e of day.exercises) {
    const name = (e.name || exerciseById(e.id)?.name || "").trim();
    if (name && !names.some((n) => n.toLowerCase() === name.toLowerCase())) names.push(name);
  }
  return names.join(" · ");
}

/** The activity, unless the session's title already says it ("Easy run" and "Run"): the line never repeats the title. */
export function cardioActivityBesideTitle(day: Pick<ProgrammeDay, "exercises" | "title">): string {
  const activity = cardioActivityName(day);
  const word = activity.split(/[\s,·]+/)[0]?.toLowerCase() ?? "";
  return word && day.title.toLowerCase().split(/[\s,·]+/).includes(word) ? "" : activity;
}

/** A cardio move logged in minutes (a walk, a ride, a swim): one block of time, never a lifting "set". */
export function isMinutesCardio(exerciseId: string): boolean {
  const ex = exerciseById(exerciseId);
  // Only a block of minutes. Distance and calorie moves (a 1,000 m run, 20 cal on the bike) keep "Set n".
  return !!ex && ex.type === "cardio" && ex.trackingType === "cardio" && ex.unit === "minutes";
}

/**
 * The label beside one done set of a past workout: "Warm-up", "Set 2", or for minutes of cardio "Time" (one block)
 * and "Round 2" (several).
 */
export function loggedSetLabel(exerciseId: string, setType: string | undefined, n: number, doneSets: number): string {
  if (setType === "warmup") return t("screens:workout.id.warmUp");
  if (isMinutesCardio(exerciseId)) return doneSets > 1 ? t("screens:workout.id.round", { value: n }) : t("screens:workout.id.time");
  return t("screens:workout.id.set", { value: n });
}

/**
 * The labels beside a past workout's done sets, in order: warm-ups are not counted, as in the logger and the finish
 * screen, so one warm-up and one working set read “Warm-up”, “Set 1”. Rounds of minutes count the working ones only.
 */
export function pastSetLabels(exerciseId: string, setTypes: ReadonlyArray<string | undefined>): string[] {
  const working = setTypes.filter((s) => s !== "warmup").length;
  let n = 0;
  return setTypes.map((s) => (s === "warmup" ? loggedSetLabel(exerciseId, s, 0, working) : loggedSetLabel(exerciseId, s, ++n, working)));
}

/**
 * The heading over the set being logged in a workout under way: "Warm-up set", "Set 2 of 3", or for a block of
 * minutes "Time" (one block) and "Round 2 of 3" (several). Same rule as the past workout (loggedSetLabel).
 */
export function liveSetHeading(exerciseId: string, setType: string | undefined, n: number, working: number): string {
  if (setType === "warmup") return t("screens:logger.index.warmUpSet");
  if (isMinutesCardio(exerciseId)) return working > 1 ? t("screens:logger.index.roundOf", { n, working }) : t("screens:workout.id.time");
  return t("screens:logger.index.setOf", { setLabel: String(n), working });
}

/** A set's name for a screen reader in the live logger: "Warm-up set", "Set 2", "Time" or "Round 2". */
export function liveSetName(exerciseId: string, setType: string | undefined, n: number, working: number): string {
  if (setType === "warmup") return t("screens:logger.index.warmUpSet");
  if (isMinutesCardio(exerciseId)) return loggedSetLabel(exerciseId, setType, n, working);
  return t("screens:logger.index.set2", { label: String(n) });
}

/** An Up next row's line: "3 sets · 8-12 reps", or for minutes "20 min" (one block) and "2 rounds · 20 min". */
export function upNextLine(exerciseId: string, count: number, target: string): string {
  if (isMinutesCardio(exerciseId)) return t("screens:logger.index.roundsTarget", { count, target });
  return t("screens:logger.index.setsTarget", { count, target });
}

/** An Up next row for a screen reader, with how much is done. */
export function upNextSpoken(exerciseId: string, name: string, done: number, count: number, target: string): string {
  if (isMinutesCardio(exerciseId)) return t("screens:logger.index.roundsDoneOpensIt", { count, name, d: done, target });
  return t("screens:logger.index.ofSetDoneOpensIt", { count, name, d: done });
}

export function workoutRouteForDay(day: ProgrammeDay): "/workout/$dayId" | "/cardio/$dayId" {
  return isCardioDay(day) ? "/cardio/$dayId" : "/workout/$dayId";
}
