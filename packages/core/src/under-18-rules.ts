// Under-18 rules for best lifts and plan answers, outside onboarding. Pure.
// Under 18s get no max lifts: Best lifts (Progress, and Getting started on Today) asks them for a set of 6 to 10 reps,
// never their heaviest lift, and a one-rep max is never shown to them. Lose fat is not offered to them in Plan answers.
// From 18 every function here gives exactly what the screens gave before (under-18-rules.test.mjs compares).
// Onboarding’s best lifts step uses these same functions, with the age from the birthday (onboardingLiftsAge).
import { t } from "./i18n.ts";
import { showsOneRepMax } from "./exercise-library.ts";
import { knownLiftsFromForm, ONBOARDING_LIFTS, type KnownLiftForm } from "./muscle-map.ts";
import { checkBirthday, GOAL_OPTIONS, type OnboardingAnswers } from "./onboarding-flow.ts";
import { goalsForAge, type EngineGoal } from "./plan-engine.ts";
import { MAX_REPS_FOR_1RM } from "./programmes.ts";

/** The fewest reps an under 18 may give a best lift with. */
export const YOUTH_SET_MIN_REPS = 6;

/**
 * The fewest reps a best lift may be typed with at this age: 1 from 18, 6 under 18. `age` is from the member’s
 * birthday (ageOn), null while it is not known yet, which keeps what the screens did before.
 */
export function bestLiftMinRepsForAge(age: number | null): number {
  return age === null || showsOneRepMax(age) ? 1 : YOUTH_SET_MIN_REPS;
}

/** The line over the form for an under 18, or null from 18 (and while the age is not known). */
export function bestLiftsYouthNote(age: number | null): string | null {
  const min = bestLiftMinRepsForAge(age);
  return min === 1 ? null : t("train:under18.youthRepsNote", { min, max: MAX_REPS_FOR_1RM });
}

type Checked = ReturnType<typeof knownLiftsFromForm>;
/** What the form shows: weight mistakes under the weight box, reps mistakes under the reps box. */
export type CheckedForAge = Checked & { repsErrors: Checked["errors"] };

/**
 * Turns the form into lifts to save, as knownLiftsFromForm does. Under 18, a set under 6 reps is refused, and any
 * reps mistake says “Enter 6 to 10 reps.” in `repsErrors`, so it shows under the reps box. A weight mistake is said
 * first, in `errors`, as it is from 18. From 18 `errors` is exactly knownLiftsFromForm’s and `repsErrors` is empty.
 */
export function checkBestLiftsForAge(form: KnownLiftForm, age: number | null): CheckedForAge {
  const checked = knownLiftsFromForm(form);
  const min = bestLiftMinRepsForAge(age);
  if (min === 1) return { ...checked, repsErrors: {} };
  const repsError = t("train:muscleMap.enter1ToReps", { MAX_REPS_FOR_1RM });
  const youthError = t("train:under18.enterRepsFromTo", { min, max: MAX_REPS_FOR_1RM });
  const errors: Checked["errors"] = {};
  const repsErrors: Checked["errors"] = {};
  for (const lift of ONBOARDING_LIFTS) {
    const e = checked.errors[lift];
    if (e === undefined) continue;
    if (e === repsError) repsErrors[lift] = youthError;
    else errors[lift] = e;
  }
  const lifts = checked.lifts.filter((l) => {
    if (l.reps >= min) return true;
    repsErrors[l.lift] = youthError;
    return false;
  });
  return { lifts, errors, repsErrors };
}

/**
 * The form as it opens for this age, from lifts already saved. A best saved with fewer than 6 reps (typed in before
 * this rule) opens empty for an under 18, so their heaviest lift is never shown back to them; the choice of exercise
 * stays. Nothing saved is changed or deleted: an empty row is not saved. From 18 the form is as saved.
 */
export function bestLiftsFormForAge(form: KnownLiftForm, age: number | null): KnownLiftForm {
  const min = bestLiftMinRepsForAge(age);
  if (min === 1) return form;
  const out: KnownLiftForm = {};
  for (const [lift, row] of Object.entries(form) as Array<[keyof KnownLiftForm, NonNullable<KnownLiftForm[keyof KnownLiftForm]>]>) {
    if (!row) continue;
    const reps = Number(row.reps.trim());
    const held = row.reps.trim() !== "" && Number.isInteger(reps) && reps < min;
    out[lift] = held ? { weight: "", reps: "", ...(row.exerciseId ? { exerciseId: row.exerciseId } : {}) } : row;
  }
  return out;
}

/**
 * The lifts saved with fewer than 6 reps that open empty for an under 18 (bestLiftsFormForAge). Fine-tune says that
 * a rebuild uses only the sets on screen when there are any. None from 18.
 */
export function bestLiftsHeld(form: KnownLiftForm, age: number | null): Array<keyof KnownLiftForm> {
  const min = bestLiftMinRepsForAge(age);
  if (min === 1) return [];
  return (Object.entries(form) as Array<[keyof KnownLiftForm, KnownLiftForm[keyof KnownLiftForm]]>).filter(([, row]) => {
    if (!row) return false;
    const reps = Number(row.reps.trim());
    return row.reps.trim() !== "" && Number.isInteger(reps) && reps < min;
  }).map(([lift]) => lift);
}

/**
 * Onboarding’s best lifts step: the same rule as Progress and Fine-tune, at the age from the birthday already given
 * (the first question, and it cannot be skipped). An under 18 gives a set of 6 to 10 reps; from 18, 1 to 10, as before.
 * While the birthday does not check out the age is null, which keeps the rule from 18.
 */
export function onboardingLiftsAge(a: Pick<OnboardingAnswers, "dob">, today: Date = new Date()): number | null {
  const b = checkBirthday(a.dob, today);
  return b.ok ? b.age : null;
}

// ---------------------------------------------------------------- The muscles sheet (How this is worked out)

/**
 * What the muscles sheet says about where a level comes from. From 18 (and while the age is not known): the strength
 * table in times bodyweight, the estimated one-rep max line and every source, as before. Under 18: no table of
 * bodyweight multiples, no one-rep max, a first line about sets, and not the two studies behind the table (competition
 * lifts and bodyweight), as on the muscle screen.
 */
export function muscleSheetForAge(age: number | null, windowDays: number): { strengthTable: boolean; firstLine: string; bestNote: string } {
  if (age === null || showsOneRepMax(age)) return { strengthTable: true, firstLine: t("train:howWorkedOut.aMuscleSLevelIs", { STRENGTH_WINDOW_DAYS: windowDays }), bestNote: t("train:howWorkedOut.yourBestIsAnEstimated", { MAX_REPS_FOR_1RM }) };
  return { strengthTable: false, firstLine: t("train:under18.aMuscleSLevelIs", { days: windowDays }), bestNote: t("train:under18.yourLevelComesFromSets", { max: MAX_REPS_FOR_1RM }) };
}

// ---------------------------------------------------------------- Plan answers (Train settings)

/** Whether Plan answers lists a goal: every goal but Train for an event, and no Lose fat under 18 (goalsForAge). */
export function planAnswerGoalOffered(goal: EngineGoal, age: number): boolean {
  return goal !== "event" && goalsForAge(age).includes(goal);
}

/** The goals Plan answers lists, in order. */
export function planAnswerGoalOptions(age: number): typeof GOAL_OPTIONS {
  return GOAL_OPTIONS.filter((g) => planAnswerGoalOffered(g.id, age));
}

/**
 * The goal shown as picked. An under 18 with Lose fat saved has a More energy plan (profileGoalOf, the plan engine
 * and the calorie maths all build it that way), so More energy is what is ticked.
 */
export function planAnswerGoalShown(goal: EngineGoal | null, age: number): EngineGoal | null {
  return goal === "lose" && !goalsForAge(age).includes("lose") ? "maintain" : goal;
}
