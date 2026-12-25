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

/** Where a finished workout is: on its way to the server, saved there, or refused for good. */
export type FinishSaveState = "saving" | "saved" | "notSaved";

/**
 * The finish summary's save state. Saved once the server has confirmed the workout. XP only comes after that, so XP on
 * the summary means saved too (a summary kept on the phone from before `saved` was recorded).
 */
export function finishSaveState(f: { saved?: boolean | undefined; notSaved?: boolean | undefined; xpEarned: number | null }): FinishSaveState {
  if (f.notSaved) return "notSaved";
  return f.saved || f.xpEarned !== null ? "saved" : "saving";
}

const SAVE_DETAIL = {
  saving: "train:workoutCredit.savingToYourTraining",
  saved: "train:workoutCredit.savedToYourTraining",
  notSaved: "train:workoutCredit.notSavedToYourTraining",
} as const satisfies Record<FinishSaveState, string>;

/**
 * The finish summary's Performance line. "Saved to your training." only once the server has the workout. While it is
 * saving, the line says so whatever Performance does, so the XP tile is never the only sign.
 */
export function performanceLine(credit: Pick<WorkoutCredit, "closes" | "share" | "shortOfPlan">, state: FinishSaveState = "saved"): { title: string; detail: string } {
  const saving = state === "saving";
  // Not saved: it counts for nothing, so the line never claims credit for it.
  if (state === "notSaved") return { title: t("train:workoutCredit.performanceNotClosed"), detail: t("train:workoutCredit.notSavedToYourTraining") };
  if (credit.shortOfPlan) return { title: t("train:workoutCredit.performance", { value: Math.round(credit.share * 100) }), detail: t(saving ? "train:workoutCredit.savingShortOfThePlannedSession" : "train:workoutCredit.shortOfThePlannedSession") };
  return credit.closes
    ? { title: t("train:workoutCredit.performanceCoreClosed"), detail: t(SAVE_DETAIL[state]) }
    : { title: t("train:workoutCredit.performanceNotClosed"), detail: t(saving ? "train:workoutCredit.savingLogAtLeastHalfYour" : "train:workoutCredit.logAtLeastHalfYour") };
}

/**
 * The finish confirmation's plain line about sets not ticked (setsNotSaved): “2 sets aren’t ticked, so they won’t be
 * saved.” Only ticked sets are saved, so a set filled in or started but never ticked is left out; the line says so
 * rather than the member finding it gone. Null when there are none.
 */
export function finishUntickedLine(notSaved: number): string | null {
  const n = Math.max(0, Math.floor(notSaved));
  if (n === 0) return null;
  return t("train:workoutCredit.notTickedNotSaved", { count: n });
}

/** Finishing with sets left: "19 sets left. Finish anyway?". Null when nothing is left. */
export function finishAnywayTitle(setsLeft: number): string | null {
  const n = Math.max(0, Math.floor(setsLeft));
  if (n === 0) return null;
  return t("train:workoutCredit.setLeftFinishAnyway", { count: n });
}
