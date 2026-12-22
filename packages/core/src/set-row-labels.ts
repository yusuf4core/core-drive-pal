// What a screen reader says for the Start and tick buttons on a set row in the workout logger (audit finding A-022),
// and which action each of the logger's small controls takes, so the words and the action are paired here, once.
// The row's text opens the set; Start and the tick are their own buttons beside it, so a member swiping through the
// list reaches them on their own, away from the row. Each names its set and exercise, so it makes sense out of context.
// Pure: apps/mobile/src/app/logger/index.tsx renders them.
import { t } from "./i18n.ts";
import { REST_STEP_SEC, type LiveExercise } from "./workout-session.ts";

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

/** “Complete set 2, Barbell bench press”, or once it is ticked “Set 2 done, Barbell bench press” (read as checked). */
export function tickLabel(e: Pick<LiveExercise, "sets" | "name">, index: number, done: boolean): string {
  const n = workingSetNumber(e, index);
  const exercise = e.name ?? "";
  if (n === null) return say(done ? "warmUpDone" : "completeWarmUp", { exercise });
  return say(done ? "setDone" : "completeSet", { n, exercise });
}

/** “Start set 2, Barbell bench press”. */
export function startLabel(e: Pick<LiveExercise, "sets" | "name">, index: number): string {
  const n = workingSetNumber(e, index);
  const exercise = e.name ?? "";
  if (n === null) return say("startWarmUp", { exercise });
  return say("startSet", { n, exercise });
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
