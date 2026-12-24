// What a screen reader says for the Start and tick buttons on a set row in the workout logger (audit finding A-022),
// and which action each of the logger's small controls takes, so the words and the action are paired here, once.
// The row's text opens the set; Start and the tick are their own buttons beside it, so a member swiping through the
// list reaches them on their own, away from the row. Each names its set and exercise, so it makes sense out of context.
// Pure: apps/mobile/src/app/logger/index.tsx renders them.
import { t } from "./i18n.ts";
import { REST_STEP_SEC, type LiveExercise } from "./workout-session.ts";
import { isMinutesCardio } from "./cardio-entry.ts";

/** The working-set number of the set at `index` (warm-ups are not counted), or null for a warm-up. */
export function workingSetNumber(e: Pick<LiveExercise, "sets">, index: number): number | null {
  const s = e.sets[index];
  if (!s || s.setType === "warmup") return null;
  return e.sets.slice(0, index + 1).filter((x) => x.setType !== "warmup").length;
}

// With no exercise name the sentence ends at the set, never with a dangling comma.
const say = (key: string, slots: { n?: number; exercise: string }) => {
  const exercise = slots.exercise.trim();
  return exercise ? t(`screens:logger.setRow.${key}`, { ...slots, exercise }) : t(`screens:logger.setRow.${key}Bare`, slots);
};

type RowExercise = Pick<LiveExercise, "sets" | "name"> & { exerciseId?: string };

// A block of minutes (a walk, a ride) is never a set: one block is named by its exercise, several are rounds. The same
// rule as the heading over it (liveSetHeading in cardio-entry.ts).
const blockKey = (e: RowExercise, set: string, block: string, round: string) => {
  if (!e.exerciseId || !isMinutesCardio(e.exerciseId)) return set;
  return e.sets.filter((x) => x.setType !== "warmup").length > 1 ? round : block;
};

/** “Complete set 2, Barbell bench press”, or once it is ticked “Set 2 done, Barbell bench press” (read as checked). */
export function tickLabel(e: RowExercise, index: number, done: boolean): string {
  const n = workingSetNumber(e, index);
  const exercise = e.name ?? "";
  if (n === null) return say(done ? "warmUpDone" : "completeWarmUp", { exercise });
  return say(done ? blockKey(e, "setDone", "blockDone", "roundDone") : blockKey(e, "completeSet", "completeBlock", "completeRound"), { n, exercise });
}

/** “Start set 2, Barbell bench press”; for a block of minutes “Start Brisk walk” or “Start round 2, Brisk walk”. */
export function startLabel(e: RowExercise, index: number): string {
  const n = workingSetNumber(e, index);
  const exercise = e.name ?? "";
  if (n === null) return say("startWarmUp", { exercise });
  return say(blockKey(e, "startSet", "startBlock", "startRound"), { n, exercise });
}

/** The big start button under the set being logged: “Start set”, or “Start” for a block of minutes. */
export function startButtonLabel(exerciseId: string): string {
  return isMinutesCardio(exerciseId) ? t("screens:logger.index.startTimer") : t("screens:logger.index.startSet");
}

/** The tick beside Start, read aloud: “Complete set without timing”, or for a block of minutes without the set. */
export function completeWithoutTimingLabel(exerciseId: string): string {
  return isMinutesCardio(exerciseId) ? t("screens:logger.index.completeWithoutTiming") : t("screens:logger.index.completeSetWithoutTiming");
}

/** The running clock over the set being timed, read aloud: “Set time, 15 seconds”, or “Time, 15 seconds”. */
export function setTimerLabel(exerciseId: string, clock: string): string {
  return isMinutesCardio(exerciseId) ? t("screens:logger.index.timeClock", { clock }) : t("screens:logger.index.setTime", { clock });
}

/** The caption under a timed set: “00:15 set · 00:31 rest”; a block of minutes is never a set: “00:15 time · 00:31 rest”. */
export function setTimeCaption(exerciseId: string, clock: string, rest?: string): string {
  const block = isMinutesCardio(exerciseId);
  if (rest !== undefined) return t(block ? "screens:logger.index.blockRestTime" : "screens:logger.index.setRestTime", { clock, rest });
  return t(block ? "screens:logger.index.blockClock" : "screens:logger.index.setClock", { clock });
}

/**
 * The add button under an exercise in List view: “Add set” (“Add a set to Barbell bench press”), and for a block of
 * minutes, which gives another block, “Add another” (“Add another Brisk walk”).
 */
export function addSetButton(exerciseId: string, name: string): { label: string; spoken: string } {
  return isMinutesCardio(exerciseId)
    ? { label: t("screens:logger.index.addAnother"), spoken: t("screens:logger.index.addAnotherTo", { name }) }
    : { label: t("screens:logger.index.addSet"), spoken: t("screens:logger.index.addASetTo", { name }) };
}

/**
 * The heading over Finish once everything is ticked: “Every set is done” for lifting only; once a block of minutes is
 * in the workout (a walk on its own, or lifts and a walk) it would be wrong for the walk, so “All done”.
 */
export function allDoneHeading(w: { exercises: ReadonlyArray<{ exerciseId: string }> }): string {
  return w.exercises.some((e) => isMinutesCardio(e.exerciseId)) ? t("screens:logger.index.allDone") : t("screens:logger.index.everySetIsDone");
}

/**
 * What a press on the tick does: a set that is not done is completed (the weight check, the haptic and the automatic
 * rest come with it), a done set is unticked.
 */
export function tickPress(done: boolean): "complete" | "untick" {
  return done ? "untick" : "complete";
}

/** The rest bar’s two time chips, in order: the words on the chip, what a screen reader says, and the change. */
export function restChips(): Array<{ label: string; spoken: string; deltaSec: number }> {
  return [
    { label: t("screens:logger.index.restLess"), spoken: t("screens:logger.index.rest15SecondsLess"), deltaSec: -REST_STEP_SEC },
    { label: t("screens:logger.index.restMore"), spoken: t("screens:logger.index.rest15SecondsMore"), deltaSec: REST_STEP_SEC },
  ];
}
