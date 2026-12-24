// Development only: one onboarding question at a time, with made-up answers kept on this screen alone, so a signed-in
// development build can check a step in light, dark and the largest text. Nothing on it writes anywhere: the answers
// and the units switches are this screen's own state (no settings, no account, nothing on the phone), which
// tests/dev-onboarding-preview.test.ts checks.
// Open fourcore://dev/onboarding?step=birthday, experience, body or lifts; add &age=16 for an under 18,
// &experience=skipped on lifts for a member who skipped how long they have trained, and &units=imperial on body.
// It shows Onboarding in plain words (PR 121) whatever FEATURES.onboardingPlainWords says, so the proposal can be seen.
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { canContinue, checkBodyStats, defaultOnboardingAnswers, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { BirthdayStep, BodyStep, ExperienceStep, LiftsStep, type LocalUnits } from "@/components/onboarding/question-steps";
import type { Frame } from "@/components/onboarding/parts";

type Errors = Partial<Record<"sex" | "heightCm" | "weightKg", string>>;

type Params = { step?: string; age?: string; experience?: string; units?: string };

/** A new link starts afresh: the screen stays mounted between links, so it is keyed by them. */
export default function OnboardingPreview() {
  const params = useLocalSearchParams<Params>();
  return <Preview key={JSON.stringify(params)} params={params} />;
}

/**
 * A birthday that makes the member `age` today: a month before today’s date, that many years ago. 29 February becomes
 * the 28th in a year that has none.
 */
function birthdayForAge(age: number): OnboardingAnswers["dob"] {
  const ago = new Date();
  ago.setDate(ago.getDate() - 30);
  const y = ago.getFullYear() - age;
  const m = ago.getMonth();
  const day = Math.min(ago.getDate(), new Date(y, m + 1, 0).getDate());
  return { d: String(day).padStart(2, "0"), m: String(m + 1).padStart(2, "0"), y: String(y) };
}

function Preview({ params }: { params: Params }) {
  const step = params.step ?? "birthday";
  const [a, setA] = useState<OnboardingAnswers>(() => ({
    ...defaultOnboardingAnswers(),
    dob: step === "birthday" ? { d: "", m: "", y: "" } : birthdayForAge(Number(params.age ?? 36)),
    goal: "build",
    experience: params.experience === "skipped" ? null : step === "lifts" ? "intermediate" : null,
    skipped: params.experience === "skipped" ? ["experience"] : [],
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [units, setUnits] = useState<LocalUnits["value"]>(() => (params.units === "imperial" ? { height: "ft-in", weight: "lb" } : { height: "cm", weight: "kg" }));
  if (!__DEV__) return <Redirect href="/" />;
  const update = (changes: Partial<OnboardingAnswers> | ((x: OnboardingAnswers) => Partial<OnboardingAnswers>)) => {
    setErrors({});
    setA((x) => ({ ...x, ...(typeof changes === "function" ? changes(x) : changes) }));
  };
  const done = () => router.back();
  const frame: Frame = { progress: { value: 1, total: 7 }, onBack: done, onSkip: step === "birthday" ? null : done };
  const canGo = canContinue(step as never, a, { plain: true });
  switch (step) {
    case "experience":
      return <ExperienceStep frame={frame} a={a} update={update} canGo={canGo} onNext={done} />;
    case "body":
      return (
        <BodyStep
          frame={frame}
          a={a}
          update={update}
          errors={errors}
          attempt={attempt}
          canGo={canGo}
          units={{ value: units, set: (change) => setUnits((u) => ({ ...u, ...change })) }}
          onNext={(typedIn) => {
            setAttempt((n) => n + 1);
            const verdict = checkBodyStats(a, typedIn, { plain: true });
            if (verdict.ok) done();
            else setErrors(verdict.errors);
          }}
        />
      );
    case "lifts":
      return <LiftsStep frame={frame} a={a} update={update} onNext={done} />;
    default:
      return <BirthdayStep frame={frame} a={a} update={update} error="" canGo={canGo} onNext={done} />;
  }
}
