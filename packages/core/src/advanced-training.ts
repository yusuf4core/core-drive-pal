// Advanced mode (Settings, off by default): the numbers behind a plan, each with an explanation. Off, the app says
// the same things in plain words (plainRir in workout-session.ts). PLAN_ENGINE.md, Advanced mode. Pure.
import { formatNumber, t as tx } from "./i18n.ts";
import { canonicalExerciseId } from "./exercises.ts";
import { MUSCLE_LABEL } from "./train.ts";
import { PLAN_MUSCLES, weightedSets, type PlanMuscle } from "./training-plan.ts";
import { DELOAD_SUMMARIES } from "./plan-engine.ts";
import { est1RM, MAX_REPS_FOR_1RM, type Programme, type WorkoutEntry } from "./programmes.ts";
import { showsOneRepMax } from "./exercise-library.ts";
import { countsReps, rirFor } from "./workout-session.ts";
import { e1rmValue, formatE1rm, weightWithUnit, type WeightUnit } from "./units.ts";

export type TermId = "rir" | "rpe" | "pct1rm" | "e1rm" | "weekly-sets" | "deload" | "failure";

/** The terms Training settings explains. No one-rep max terms under 18: they never see a 1RM figure (showsOneRepMax). */
export function termsShown(age: number): TermId[] {
  const all: TermId[] = ["rir", "rpe", "pct1rm", "e1rm", "weekly-sets", "deload", "failure"];
  return showsOneRepMax(age) ? all : all.filter((id) => id !== "pct1rm" && id !== "e1rm");
}

/** What each number means, for the (i) beside it. */
export const ADVANCED_TERMS: Record<TermId, { title: string; body: string }> = {
  rir: {
    get title() { return tx("plan:advancedTraining.repsInReserveRir"); },
    get body() { return tx("plan:advancedTraining.howManyMoreGoodReps"); },
  },
  rpe: {
    get title() { return tx("plan:advancedTraining.rateOfPerceivedExertionRpe"); },
    get body() { return tx("plan:advancedTraining.howHardASetFelt"); },
  },
  pct1rm: {
    get title() { return tx("plan:advancedTraining.percentageOf1rm"); },
    get body() { return tx("plan:advancedTraining.theWeightAsAShare"); },
  },
  e1rm: {
    get title() { return tx("plan:advancedTraining.estimated1rmE1rm"); },
    get body() { return tx("plan:advancedTraining.theMostYouCouldLift"); },
  },
  "weekly-sets": {
    get title() { return tx("plan:advancedTraining.weeklySetsPerMuscle"); },
    get body() { return tx("plan:advancedTraining.hardSetsAbout3Reps"); },
  },
  deload: {
    get title() { return tx("plan:advancedTraining.deloadWeek"); },
    get body() { return tx("plan:advancedTraining.aPlannedLighterWeekFewer"); },
  },
  failure: {
    get title() { return tx("plan:advancedTraining.trainingToFailure"); },
    get body() { return tx("plan:advancedTraining.goingUntilYouCannotDo"); },
  },
};

/** The first number of a rep target: "8-12" is 8. Null for none. */
const firstReps = (reps: string): number | null => {
  const n = parseInt(reps, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** The share of 1RM a set of these reps at this RIR is (Epley), to the nearest 5%. Null where reps are not counted or too many. */
export function pct1rmFor(t: { id: string; name: string; reps: string; targetRpe: number }): number | null {
  const rir = countsReps(t.id, t.name) ? rirFor(t.targetRpe) : null;
  const reps = firstReps(t.reps);
  if (rir === null || reps === null || reps + rir > 15) return null;
  return Math.round(100 / (1 + (reps + rir) / 30) / 5) * 5;
}

const dayNum = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

/** Best e1RM for an exercise in the last 4 weeks, and the change on the 4 weeks before. Null with no set to go on. */
export function e1rmTrend(history: readonly WorkoutEntry[], exerciseId: string, today: string): { kg: number; changeKg: number | null } | null {
  const id = canonicalExerciseId(exerciseId, "");
  const t = dayNum(today);
  let now = 0;
  let before = 0;
  for (const w of history) {
    const ago = t - dayNum(w.date);
    if (ago < 0 || ago >= 56) continue;
    for (const e of w.exercises) {
      if (canonicalExerciseId(e.exerciseId, e.name) !== id) continue;
      for (const s of e.sets) {
        if (!s.done || s.setType === "warmup" || s.reps > MAX_REPS_FOR_1RM || s.weightKg <= 0) continue;
        const kg = est1RM(s.weightKg, s.reps);
        if (ago < 28) now = Math.max(now, kg);
        else before = Math.max(before, kg);
      }
    }
  }
  if (!now) return null;
  return { kg: now, changeKg: before ? now - before : null };
}

/**
 * "Est. 1RM 102 kg, up 4 kg on the 4 weeks before", in the member's unit: whole kilos or whole pounds, with a thousands
 * separator ("Est. 1RM 1,102 lb"). In pounds the change
 * is the difference of the two figures as shown, so the line always adds up. Display only.
 */
export function e1rmLine(trend: { kg: number; changeKg: number | null }, unit: WeightUnit = "kg"): string {
  const now = e1rmValue(trend.kg, unit);
  const weight = formatE1rm(trend.kg, unit);
  if (trend.changeKg === null) return tx("plan:advancedTraining.e1rm", { weight });
  const c = unit === "kg" ? trend.changeKg : now - e1rmValue(trend.kg - trend.changeKg, unit);
  if (c === 0) return tx("plan:advancedTraining.e1rmSame", { weight });
  return tx(c > 0 ? "plan:advancedTraining.e1rmUp" : "plan:advancedTraining.e1rmDown", { weight, change: weightWithUnit(formatNumber(Math.abs(c)), unit) });
}

/**
 * Weekly hard sets per muscle, counted the way the plan engine counts them (Pelland et al. 2026): 1 for the muscle an
 * exercise mainly trains, 0.5 for each muscle it works indirectly. Conditioning and carries count 0. Biggest first.
 */
export function weeklySetsByMuscle(programme: Pick<Programme, "days">): Array<{ muscle: PlanMuscle; label: string; sets: number }> {
  const totals = weightedSets(programme.days.flatMap((d) => d.exercises.map((e) => ({ id: canonicalExerciseId(e.id, e.name), sets: e.sets }))));
  return PLAN_MUSCLES.map((muscle) => ({ muscle, label: MUSCLE_LABEL[muscle], sets: Math.round(totals[muscle] * 2) / 2 }))
    .filter((r) => r.sets >= 1)
    .sort((a, b) => b.sets - a.sets || a.label.localeCompare(b.label));
}

/** "12 sets", "about 7 sets" for half sets. */
export const weeklySetsText = (sets: number): string => (Number.isInteger(sets) ? tx("plan:advancedTraining.setNone", { count: Math.round(sets) }) : tx("plan:advancedTraining.setAbout", { count: Math.round(sets) }));

/** Whether this week's plan is a deload week. */
export const isDeloadWeek = (programme: Pick<Programme, "summary">): boolean => DELOAD_SUMMARIES().includes(programme.summary);

/** Guidance for a set planned to failure (0 RIR), in either mode. Null for any other set. */
export function failureGuidance(t: { id: string; name: string; targetRpe: number }, view: "plain" | "advanced"): string | null {
  if (!countsReps(t.id, t.name) || rirFor(t.targetRpe) !== 0) return null;
  return view === "advanced" ? tx("plan:advancedTraining.lastSetToFailureStop") : tx("plan:advancedTraining.lastSetAsManyGood");
}
