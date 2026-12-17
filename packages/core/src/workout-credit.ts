// What a finished workout earns: Performance closes at half the planned working sets, and workout XP scales with the
// share of planned working sets done. Warm-ups never count. A workout with no plan (an empty workout, or an older
// entry saved before plans were recorded) counts in full once it has a working set. A GPS session that fell short of
// the plan session it was meant as carries the share of it done (targetShare): that share of XP, and it never closes
// Performance. Pure: game-sync uses it too.
import { t } from "./i18n.ts";

export const WORKOUT_XP = 50;
/** Share of planned working sets that closes Performance. */
export const CLOSE_SHARE = 0.5;

export type WorkoutCredit = { planned: number | null; done: number; share: number; closes: boolean; xp: number; shortOfPlan: boolean };

/** Working sets done in a list of exercises. */
export function workingSetsDone(exercises: ReadonlyArray<{ sets: ReadonlyArray<{ done: boolean; setType?: string | undefined }> }>): number {
  return exercises.reduce((n, e) => n + e.sets.filter((s) => s.done && s.setType !== "warmup").length, 0);
}

export function workoutCredit(planned: number | null | undefined, done: number, targetShare?: number | null): WorkoutCredit {
  const sets = Math.max(0, Math.floor(done));
  const plan = planned !== null && planned !== undefined && planned > 0 ? Math.floor(planned) : null;
  if (targetShare !== null && targetShare !== undefined && Number.isFinite(targetShare)) {
    const share = sets > 0 ? Math.min(1, Math.max(0, targetShare)) : 0;
    return { planned: plan, done: sets, share, closes: false, xp: Math.round(WORKOUT_XP * share), shortOfPlan: true };
  }
  if (plan === null) return { planned: null, done: sets, share: sets > 0 ? 1 : 0, closes: sets > 0, xp: sets > 0 ? WORKOUT_XP : 0, shortOfPlan: false };
  const share = Math.min(1, sets / plan);
  return { planned: plan, done: sets, share, closes: sets > 0 && sets >= plan * CLOSE_SHARE, xp: Math.round(WORKOUT_XP * share), shortOfPlan: false };
}

/** The share of Performance a finished workout earns, 0 to 1: all of it once it closes. */
export const performanceShare = (c: Pick<WorkoutCredit, "closes" | "share">) => (c.closes ? 1 : c.share);

type Creditable = { plannedSets?: number | null | undefined; targetShare?: number | null | undefined; exercises: ReadonlyArray<{ sets: ReadonlyArray<{ done: boolean; setType?: string | undefined }> }> };

/** What a finished workout earns, from the entry itself. */
export const entryCredit = (w: Creditable): WorkoutCredit => workoutCredit(w.plannedSets, workingSetsDone(w.exercises), w.targetShare);

/** Whether a finished workout closes Performance for its day. */
export function closesPerformance(w: Creditable): boolean {
  return entryCredit(w).closes;
}

/** The finish summary's Performance line. */
export function performanceLine(credit: Pick<WorkoutCredit, "closes" | "share" | "shortOfPlan">): { title: string; detail: string } {
  if (credit.shortOfPlan) return { title: t("train:workoutCredit.performance", { value: Math.round(credit.share * 100) }), detail: t("train:workoutCredit.shortOfThePlannedSession") };
  return credit.closes
    ? { title: t("train:workoutCredit.performanceCoreClosed"), detail: t("train:workoutCredit.savedToYourTraining") }
    : { title: t("train:workoutCredit.performanceNotClosed"), detail: t("train:workoutCredit.logAtLeastHalfYour") };
}

/** Finishing with sets left: "19 sets left. Finish anyway?". Null when nothing is left. */
export function finishAnywayTitle(setsLeft: number): string | null {
  const n = Math.max(0, Math.floor(setsLeft));
  if (n === 0) return null;
  return t("train:workoutCredit.setLeftFinishAnyway", { count: n });
}
