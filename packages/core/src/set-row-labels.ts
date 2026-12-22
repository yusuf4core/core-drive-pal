// What a screen reader says for the Start and tick buttons on a set row in the workout logger (audit finding A-022).
// The row's text opens the set; Start and the tick are their own buttons beside it, so a member swiping through the
// list reaches them on their own, away from the row. Each names its set and exercise, so it makes sense out of context.
// Pure: apps/mobile/src/app/logger/index.tsx renders them.
import { t } from "./i18n.ts";
import type { LiveExercise } from "./workout-session.ts";

/** The working-set number of the set at `index` (warm-ups are not counted), or null for a warm-up. */
export function workingSetNumber(e: Pick<LiveExercise, "sets">, index: number): number | null {
  const s = e.sets[index];
  if (!s || s.setType === "warmup") return null;
  return e.sets.slice(0, index + 1).filter((x) => x.setType !== "warmup").length;
}

/** “Complete set 2, Barbell bench press”, or once it is ticked “Set 2 done, Barbell bench press” (read as checked). */
export function tickLabel(e: Pick<LiveExercise, "sets" | "name">, index: number, done: boolean): string {
  const n = workingSetNumber(e, index);
  const exercise = e.name;
  if (n === null) return t(done ? "screens:logger.setRow.warmUpDone" : "screens:logger.setRow.completeWarmUp", { exercise });
  return t(done ? "screens:logger.setRow.setDone" : "screens:logger.setRow.completeSet", { n, exercise });
}

/** “Start set 2, Barbell bench press”. */
export function startLabel(e: Pick<LiveExercise, "sets" | "name">, index: number): string {
  const n = workingSetNumber(e, index);
  const exercise = e.name;
  if (n === null) return t("screens:logger.setRow.startWarmUp", { exercise });
  return t("screens:logger.setRow.startSet", { n, exercise });
}
