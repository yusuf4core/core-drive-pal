// Round 3 of the Squad and Plan answers fixes (UX review): Plan answers shows the plain goal descriptions whatever the
// onboarding flag says, while onboarding keeps following the flag; a goal or days picked there comes off the skipped
// list; and Profile and Badges read earned badges again each time they open.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("Plan answers", () => {
  const src = read("app/settings/plan-answers.tsx");
  test("the plain goal descriptions, whatever the flag says", () => {
    expect(src).toContain("<PlanAnswerGoals options={GOAL_OPTIONS_PLAIN} goal={a.goal}");
    expect(src).not.toMatch(/onboardingPlainWords \? GOAL_OPTIONS/);
    expect(src).not.toMatch(/\bGOAL_OPTIONS\b(?!_PLAIN)/);
  });
  test("onboarding still follows the flag: main's goal words with it off, the plain ones with it on", () => {
    expect(read("components/onboarding/steps.tsx")).toContain("goalOptionsFor(a.dob).map(");
    expect(read("components/onboarding/steps-plain.tsx")).toContain("goalOptionsFor(a.dob, undefined, { plain: true }).map(");
  });
  test("a picked goal or days comes off the skipped list before the rebuild, and the toast reads what was used", () => {
    expect(src).toContain("const change = saved.data ? planAnswersChange(saved.data, edit) : edit;");
    expect(src).toContain("await rebuildPlanWithAnswers(db, change, { replaceOwn });");
    expect(src).toContain("const used = saved.data ? { ...saved.data, ...change } : null;");
  });
});

describe("the Badges list", () => {
  test("read again each time Profile or Badges opens, through the one shared list", () => {
    expect(read("data/badges.ts")).toContain('refetchOnMount: "always",');
    expect(read("app/badges.tsx")).toContain("useBadgeSections");
    expect(read("app/profile.tsx")).toContain("useBadgeSections()");
  });
  test("the celebration's own query is not asked again there: it waits for a tab", () => {
    for (const f of ["data/badges.ts", "app/badges.tsx", "app/profile.tsx"]) expect(read(f)).not.toContain('"earned", "badges"');
  });
});
