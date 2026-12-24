// Onboarding in plain words (PR 121) is a proposal behind FEATURES.onboardingPlainWords, off. With it off, every screen
// the proposal touched draws main's steps and calls core the way main did; with it on, it draws the proposal.
// The words and rules themselves are checked in packages/core/tests/onboarding-flag-off.test.mjs.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES } from "../src/lib/features";

const root = join(import.meta.dir, "..");
const code = (path: string) => readFileSync(join(root, path), "utf8").replace(/^\s*\/\/.*$/gm, "");

describe("onboardingPlainWords", () => {
  test("is off", () => {
    expect(FEATURES.onboardingPlainWords).toBe(false);
  });

  test("main’s steps hold nothing from the proposal", () => {
    const steps = code("src/components/onboarding/steps.tsx");
    for (const plain of [/question-steps/, /steps-plain/, /continueHint/, /ContinueFooter/, /_PLAIN\b/, /Plain"/, /plain: true/, /cardioPicked/, /notTrainingYet/]) {
      expect(steps).not.toMatch(plain);
    }
  });

  test("both paths draw the same account steps (the sign-in buttons live there)", () => {
    expect(code("src/components/onboarding/steps-plain.tsx")).toMatch(/^export \{[^}]*\bFinishProfileStep\b[^}]*\bSaveStep\b[^}]*\} from "\.\/steps";$/m);
  });

  test("main’s steps are byte for byte main’s", () => {
    // SHA-256 of apps/mobile/src/components/onboarding/steps.tsx on main at 5074dca (onboarding best lifts for under
    // 18s), the latest main change to it. Pinned first at f237fc4, when the flag was added. It changes only when main’s
    // own onboarding screens change on purpose: then pin the new hash, and carry main’s change into the plain-words
    // steps (question-steps.tsx) too, so the flag-on path keeps it.
    // Re-pinned by #116 (Sign in with Apple), which changes only the account steps, SaveStep (the sign-in buttons' hint
    // while the first box is unticked) and FinishProfileStep (a line on reaching an existing account). The plain-words
    // path draws those two from ./steps (steps-plain.tsx re-exports them), so it carries the change with nothing to port.
    // Main's own file before #116 hashed to 19882aaf740371589d966500e18dba972498bc6367276a52b5a5bb70dc0fdf49.
    const MAIN_STEPS_SHA256 = "116d7fd566c1e909f3f2e6190cdfe082f760fd4ab15656d349d0ef8d9393a726";
    const bytes = readFileSync(join(root, "src/components/onboarding/steps.tsx"));
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (actual !== MAIN_STEPS_SHA256) {
      throw new Error(
        [
          "apps/mobile/src/components/onboarding/steps.tsx is not the file this test pinned.",
          "If this branch changed it: put it back to main’s (git checkout origin/main -- apps/mobile/src/components/onboarding/steps.tsx). The proposal lives in question-steps.tsx and steps-plain.tsx.",
          "If main changed it (git log origin/main -- apps/mobile/src/components/onboarding/steps.tsx), and this file is byte for byte main’s",
          "(git diff origin/main -- apps/mobile/src/components/onboarding/steps.tsx shows nothing): read main’s change, carry it into the",
          `plain-words steps if it applies there, then set MAIN_STEPS_SHA256 to ${actual}.`,
        ].join("\n"),
      );
    }
    expect(actual).toBe(MAIN_STEPS_SHA256);
  });

  test("main’s About you checks the answers as main did, with no units and no plain words", () => {
    for (const path of ["src/app/(auth)/index.tsx", "src/app/plan/answer.tsx"]) {
      const s = code(path);
      const off = s.match(/if \(!PLAIN\) \{\s*return \(\s*<MainSteps\.BodyStep[\s\S]*?\n {6}\}\n/)?.[0] ?? "";
      expect(off).toMatch(/<MainSteps\.BodyStep/);
      const calls = off.match(/checkBodyStats\([^)]*\)/g) ?? [];
      expect(calls).toEqual(["checkBodyStats(a)"]);
    }
  });

  test("onboarding and Plan answers pick the proposal’s steps only through the flag", () => {
    for (const path of ["src/app/(auth)/index.tsx", "src/app/plan/answer.tsx"]) {
      const s = code(path);
      expect(s).toMatch(/const PLAIN = FEATURES\.onboardingPlainWords;/);
      expect(s).toMatch(/= PLAIN \? PlainSteps : MainSteps;/);
      // About you is the one step whose props differ: main's draws when the flag is off.
      expect(s).toMatch(/if \(!PLAIN\) \{\s*return \(\s*<MainSteps\.BodyStep/);
      // No plain step is drawn anywhere else, and every rule that differs is told which path it is on.
      expect(s.match(/<PlainSteps\./g)?.length ?? 0).toBe(1);
      for (const call of s.match(/canContinue\([^;]*\)/g) ?? []) expect(call).toMatch(/plain: PLAIN/);
      expect(s).not.toMatch(/from "@\/components\/onboarding\/question-steps"/);
    }
    expect(code("src/app/(auth)/index.tsx")).toMatch(/buildOnboardingResult\(a, undefined, \{ plain: PLAIN \}\)/);
    // A body response under 18 is cleared only on the plain path.
    expect(code("src/app/plan/answer.tsx")).toMatch(/PLAIN && step === "body" \? bodyOnContinue\(a\)/);
  });

  test("the other screens it touched choose by the flag", () => {
    expect(code("src/app/(tabs)/train/index.tsx")).toMatch(/FEATURES\.onboardingPlainWords \? t\("plan:onboardingFlow\.starterLineSentence", \{ line: STARTER_LINE\(\{ plain: true \}\) \}\) : STARTER_LINE\(\)/);
    expect(code("src/app/settings/plan-answers.tsx")).toMatch(/FEATURES\.onboardingPlainWords && planRuns\(a\)/);
    expect(code("src/app/settings/body.tsx")).toMatch(/FEATURES\.onboardingPlainWords \? BODY_RESPONSES_PLAIN : BODY_RESPONSES/);
    expect(code("src/data/getting-started.ts")).toMatch(/plain: FEATURES\.onboardingPlainWords/);
  });

  test("only the flag’s screens and the preview reach the proposal’s steps", () => {
    const users = ["src/app/(auth)/index.tsx", "src/app/plan/answer.tsx"];
    const importers = [...new Bun.Glob("src/**/*.{ts,tsx}").scanSync(root)].filter((p) => /onboarding\/steps-plain"/.test(code(p))).sort();
    expect(importers).toEqual([...users].sort());
    // The preview shows the proposal whatever the flag says, so it can be seen before it is switched on.
    expect(code("src/app/dev/onboarding.tsx")).toMatch(/from "@\/components\/onboarding\/question-steps"/);
  });
});
