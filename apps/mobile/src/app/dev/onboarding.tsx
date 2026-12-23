// Development only: one onboarding question at a time, with made-up answers kept on this screen alone (nothing is saved
// and no account is touched), so a signed-in development build can check a step in light, dark and the largest text.
// Open fourcore://dev/onboarding?step=birthday, experience, body or lifts; add &age=16 for an under 18, and
// &experience=skipped on lifts for a member who skipped how long they have trained.
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { canContinue, checkBodyStats, defaultOnboardingAnswers, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { BirthdayStep, BodyStep, ExperienceStep, LiftsStep } from "@/components/onboarding/steps";
import type { Frame } from "@/components/onboarding/parts";

type Errors = Partial<Record<"sex" | "heightCm" | "weightKg", string>>;

type Params = { step?: string; age?: string; experience?: string };

/** A new link starts afresh: the screen stays mounted between links, so it is keyed by them. */
export default function OnboardingPreview() {
  const params = useLocalSearchParams<Params>();
  return <Preview key={JSON.stringify(params)} params={params} />;
}

function Preview({ params }: { params: Params }) {
  const step = params.step ?? "birthday";
  const year = String(2026 - Number(params.age ?? 36) - 1);
  const [a, setA] = useState<OnboardingAnswers>(() => ({
    ...defaultOnboardingAnswers(),
    dob: step === "birthday" ? { d: "", m: "", y: "" } : { d: "14", m: "03", y: year },
    goal: "build",
    experience: params.experience === "skipped" ? null : step === "lifts" ? "intermediate" : null,
    skipped: params.experience === "skipped" ? ["experience"] : [],
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  if (!__DEV__) return <Redirect href="/" />;
  const update = (changes: Partial<OnboardingAnswers> | ((x: OnboardingAnswers) => Partial<OnboardingAnswers>)) => {
    setErrors({});
    setA((x) => ({ ...x, ...(typeof changes === "function" ? changes(x) : changes) }));
  };
  const done = () => router.back();
  const frame: Frame = { progress: { value: 1, total: 7 }, onBack: done, onSkip: step === "birthday" ? null : done };
  const canGo = canContinue(step as never, a);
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
          onNext={(units) => {
            setAttempt((n) => n + 1);
            const verdict = checkBodyStats(a, units);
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
