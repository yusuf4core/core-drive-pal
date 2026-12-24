import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Onboarding’s best lifts step follows the rule Progress and Fine-tune already use (under-18-rules in core, tested
// there): 16 and 17 year olds give a set of 6 to 10 reps, from 18 a best of 1 to 10 reps. These pin that the step uses
// those functions with the age from the birthday, and no check of its own.
const steps = readFileSync(join(import.meta.dir, "..", "src", "components", "onboarding", "steps.tsx"), "utf8");
const liftsStep = steps.slice(steps.indexOf("export function LiftsStep"), steps.indexOf("export function PlanStep"));

describe("onboarding best lifts", () => {
  it("checks the form with the age from the birthday, as Progress and Fine-tune do", () => {
    expect(liftsStep).toContain("const age = onboardingLiftsAge(a);");
    expect(liftsStep).toContain("checkBestLiftsForAge(a.bestLifts, age)");
    expect(liftsStep).not.toContain("knownLiftsFromForm(a.bestLifts)");
  });
  it("shows the reps range, the reps mistakes and the under-18 line", () => {
    expect(liftsStep).toContain("minReps={bestLiftMinRepsForAge(age)}");
    expect(liftsStep).toContain("repsErrors={repsErrors}");
    expect(liftsStep).toContain("bestLiftsYouthNote(age)");
  });
  it("goes on only when there is no weight or reps mistake", () => {
    expect(liftsStep).toContain("Object.keys(checked.errors).length === 0 && Object.keys(checked.repsErrors).length === 0");
  });
});
