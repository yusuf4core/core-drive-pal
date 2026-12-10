// What a finished workout earns: Performance closes at half the planned working sets, and workout XP scales with the
// share of planned working sets done. Warm-ups never count. A workout with no plan (an empty workout, or an older
// entry saved before plans were recorded) counts in full once it has a working set. Pure: game-sync uses it too.

export const WORKOUT_XP = 50;
/** Share of planned working sets that closes Performance. */
export const CLOSE_SHARE = 0.5;

export type WorkoutCredit = { planned: number | null; done: number; share: number; closes: boolean; xp: number };

/** Working sets done in a list of exercises. */
export function workingSetsDone(exercises: ReadonlyArray<{ sets: ReadonlyArray<{ done: boolean; setType?: string | undefined }> }>): number {
  return exercises.reduce((n, e) => n + e.sets.filter((s) => s.done && s.setType !== "warmup").length, 0);
}

export function workoutCredit(planned: number | null | undefined, done: number): WorkoutCredit {
  const sets = Math.max(0, Math.floor(done));
  const plan = planned !== null && planned !== undefined && planned > 0 ? Math.floor(planned) : null;
  if (plan === null) return { planned: null, done: sets, share: sets > 0 ? 1 : 0, closes: sets > 0, xp: sets > 0 ? WORKOUT_XP : 0 };
  const share = Math.min(1, sets / plan);
  return { planned: plan, done: sets, share, closes: sets > 0 && sets >= plan * CLOSE_SHARE, xp: Math.round(WORKOUT_XP * share) };
}

/** Whether a finished workout closes Performance for its day. */
export function closesPerformance(w: { plannedSets?: number | null | undefined; exercises: ReadonlyArray<{ sets: ReadonlyArray<{ done: boolean; setType?: string | undefined }> }> }): boolean {
  return workoutCredit(w.plannedSets, workingSetsDone(w.exercises)).closes;
}

/** The finish summary's Performance line. */
export function performanceLine(credit: Pick<WorkoutCredit, "closes">): { title: string; detail: string } {
  return credit.closes
    ? { title: "Performance core closed", detail: "Saved to your training." }
    : { title: "Performance not closed", detail: "Log at least half your sets to close it." };
}

/** Finishing with sets left: "19 sets left. Finish anyway?". Null when nothing is left. */
export function finishAnywayTitle(setsLeft: number): string | null {
  const n = Math.max(0, Math.floor(setsLeft));
  if (n === 0) return null;
  return `${n} ${n === 1 ? "set" : "sets"} left. Finish anyway?`;
}
