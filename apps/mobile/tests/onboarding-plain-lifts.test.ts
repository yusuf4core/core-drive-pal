// The plain-words best lifts step (FEATURES.onboardingPlainWords, off) asks under 18s what main’s onboarding,
// Progress and Fine-tune ask (under-18-rules in core): a 16 or 17 year old gives a set of 6 to 10 reps, never their
// heaviest lift; from 18, 1 to 10 as before. The step cannot be rendered under bun test (it loads expo-router through
// @/ui), so this pins that it goes on only through these functions, then runs them on the step’s own answers.
import { describe, expect, test } from "bun:test";
import { defaultOnboardingAnswers, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { bestLiftMinRepsForAge, bestLiftsYouthNote, checkBestLiftsForAge, onboardingLiftsAge } from "@4core/core/under-18-rules";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { t } from "../src/lib/i18n";

const src = readFileSync(join(import.meta.dir, "../src/components/onboarding/question-steps.tsx"), "utf8");
const step = src.slice(src.indexOf("export function LiftsStep"), src.indexOf("export function liftsFormShown"));

const today = new Date();
/** A birthday that makes the member this old today: 1 January, so it has always been reached this year. */
const answers = (age: number, reps: string): OnboardingAnswers => ({
  ...defaultOnboardingAnswers(),
  dob: { d: "01", m: "01", y: String(today.getFullYear() - age) },
  bestLifts: { squat: { weight: "60", reps } },
});

/** What the step does on Continue: goes on only with no weight or reps mistake. */
function goesOn(a: OnboardingAnswers) {
  const checked = checkBestLiftsForAge(a.bestLifts, onboardingLiftsAge(a));
  return { on: Object.keys(checked.errors).length === 0 && Object.keys(checked.repsErrors).length === 0, checked };
}

describe("plain-words best lifts step", () => {
  test("checks the form with main’s functions and the age from the birthday, and nothing of its own", () => {
    expect(step).toContain("const age = onboardingLiftsAge(a);");
    expect(step).toContain("const checked = checkBestLiftsForAge(a.bestLifts, age);");
    expect(step).toContain("if (Object.keys(checked.errors).length === 0 && Object.keys(checked.repsErrors).length === 0) onNext();");
    // onNext is reached in two places only: there, and Skip, which saves no lifts. Counted with and without brackets,
    // so a handler that is onNext itself (onPress={onNext}) fails here: the other two are its prop and its type.
    expect(step.match(/onNext\(\)/g)?.length).toBe(2);
    expect(step.match(/\bonNext\b/g)?.length).toBe(4);
    expect(step).toContain("{ frame, a, update, onNext }: { frame: Frame; a: OnboardingAnswers; update: Update; onNext: () => void }");
    expect(step).toContain("const skipLifts = frame.onSkip ?? (() => { update({ liftsSkipped: true }); onNext(); });");
  });

  test("Continue on the form runs the check; every other button skips or opens the form", () => {
    // Every press handler in the step, in order: the plain line's Continue (the same as Skip) and I know my best lifts,
    // then the form's Continue, which goes through next(), and its Skip.
    const presses = [...step.matchAll(/onPress=\{([^\n]*?)\}( \/>|\n)/g)].map((m) => m[1]);
    expect(presses).toEqual(["skipLifts", "() => setFormOpen(true)", "() => { update({ liftsSkipped: false }); next(); }", "skipLifts"]);
    expect(step).toContain('<Button label={tx("screens:onboarding.steps.continue")} onPress={() => { update({ liftsSkipped: false }); next(); }} />');
    // As on main: neither view shows the header Skip, so typed lifts are left only through Continue's check.
    expect(step.match(/<StepFrame\s+\{\.\.\.frame\}[^>]*?onSkip=\{null\}/g)?.length).toBe(2);
    expect(step.match(/<StepFrame/g)?.length).toBe(2);
    expect(step).not.toMatch(/knownLiftsFromForm\(a\.bestLifts/);
    expect(step).not.toMatch(/bestLiftMinReps\(/);
  });

  test("shows main’s reps range, reps mistakes and under-18 line", () => {
    expect(step).toContain("minReps={bestLiftMinRepsForAge(age)}");
    expect(step).toContain("repsErrors={repsErrors}");
    expect(step).toContain("const youthNote = bestLiftsYouthNote(age);");
    expect(step).toContain("{youthNote ? <InfoNote>{youthNote}</InfoNote> : null}");
  });

  test("an under 18 with fewer than 6 or more than 10 reps does not go on, and is told 6 to 10", () => {
    const told = t("train:under18.enterRepsFromTo", { min: 6, max: 10 });
    for (const age of [16, 17]) {
      for (const reps of ["0", "1", "3", "5", "11", "15"]) {
        const { on, checked } = goesOn(answers(age, reps));
        expect(on).toBe(false);
        expect(checked.lifts).toEqual([]);
        expect(checked.repsErrors.squat).toBe(told);
      }
      expect(bestLiftMinRepsForAge(onboardingLiftsAge(answers(age, "")))).toBe(6);
      expect(bestLiftsYouthNote(onboardingLiftsAge(answers(age, "")))).toBe(t("train:under18.youthRepsNote", { min: 6, max: 10 }));
    }
  });

  test("an under 18 with 6 to 10 reps goes on", () => {
    for (const reps of ["6", "8", "10"]) expect(goesOn(answers(16, reps)).on).toBe(true);
  });

  test("from 18, a best of 1 to 10 reps goes on, with no under-18 line", () => {
    for (const reps of ["1", "5", "10"]) expect(goesOn(answers(18, reps)).on).toBe(true);
    expect(goesOn(answers(18, "11")).on).toBe(false);
    expect(bestLiftsYouthNote(onboardingLiftsAge(answers(30, "")))).toBeNull();
  });
});
