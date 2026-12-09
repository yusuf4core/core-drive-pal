import { localDateKey } from "@4core/core/data";
import { inviteByCode } from "@4core/core/onboarding";
import { buildOnboardingResult, checkBirthday, checkBodyStats, defaultOnboardingAnswers, nativeQuestionProgress, ONBOARDING_STEPS, questionNumber } from "@4core/core/onboarding-flow";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { BackHandler } from "react-native";
import type { Frame } from "@/components/onboarding/parts";
import { BirthdayStep, BodyStep, CheckEmailStep, ExperienceStep, FirstLogStep, GoalStep, PlanStep, SaveStep, TrainingStep, UnderAgeStep, WelcomeStep } from "@/components/onboarding/steps";
import { AUTH_REDIRECT_URL, authMessage } from "@/lib/auth-errors";
import { useOnboarding } from "@/lib/onboarding";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";

// New members see this first, before any account. Answers are kept on the device (lib/onboarding)
// and saved to their profile once the account exists (see useSaveOnboarding in the root layout).
const LAST_QUESTION = ONBOARDING_STEPS.indexOf("body");
const PROGRESS_TOTAL = ONBOARDING_STEPS.indexOf("save") + 1;

export default function OnboardingScreen() {
  const toast = useToast();
  const { answers: a, update, accountEmail, setAccountEmail } = useOnboarding();
  const [birthdayError, setBirthdayError] = useState("");
  const [bodyErrors, setBodyErrors] = useState<Partial<Record<"sex" | "heightCm" | "weightKg", string>>>({});
  const [underAge, setUnderAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const stepName = ONBOARDING_STEPS[Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, a.step))] ?? "welcome";
  const stepIndex = ONBOARDING_STEPS.indexOf(stepName);
  const result = useMemo(() => (stepIndex > LAST_QUESTION ? buildOnboardingResult(a) : null), [a, stepIndex]);
  const invite = inviteByCode(a.inviteCode);

  const go = (step: number) => {
    setBirthdayError("");
    setBodyErrors({});
    setServerError(null);
    update({ step });
  };
  const back = stepIndex > 0 && stepName !== "check-email" ? () => go(stepIndex - 1) : null;

  useEffect(() => {
    if (!back && !underAge) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (underAge) setUnderAge(false);
      else back?.();
      return true;
    });
    return () => sub.remove();
  }, [back, underAge]);

  // A plan can only be shown from complete answers. If any went missing, return to the questions.
  useEffect(() => {
    if (stepIndex > LAST_QUESTION && stepName !== "check-email" && !result) update({ step: ONBOARDING_STEPS.indexOf("birthday") });
  }, [stepIndex, stepName, result, update]);

  const frame: Frame = { progress: { value: Math.min(stepIndex + 1, PROGRESS_TOTAL), total: PROGRESS_TOTAL }, onBack: back };
  const q = questionNumber(stepName);
  const progress = q ? nativeQuestionProgress(q) : "";
  const signIn = () => router.push("/sign-in");

  if (underAge) {
    return (
      <UnderAgeStep
        frame={{ progress: null, onBack: () => setUnderAge(false) }}
        onRestart={() => {
          update({ ...defaultOnboardingAnswers(), inviteCode: a.inviteCode });
          setUnderAge(false);
        }}
      />
    );
  }

  switch (stepName) {
    case "welcome":
      return <WelcomeStep frame={frame} invite={invite} onStart={() => go(1)} onSignIn={signIn} />;
    case "birthday":
      return (
        <BirthdayStep
          frame={frame}
          a={a}
          update={(changes) => {
            setBirthdayError("");
            update(changes);
          }}
          error={birthdayError}
          progress={progress}
          onNext={() => {
            const verdict = checkBirthday(a.dob);
            if (verdict.ok) go(stepIndex + 1);
            else if (verdict.underAge) {
              // Nothing about an under 16 is kept.
              update({ dob: { d: "", m: "", y: "" } });
              setUnderAge(true);
            } else setBirthdayError(verdict.error);
          }}
        />
      );
    case "goal":
      return (
        <GoalStep
          frame={frame}
          a={a}
          progress={progress}
          onPick={(goal) => {
            update({ goal, step: stepIndex + 1 });
          }}
        />
      );
    case "training":
      return <TrainingStep frame={frame} a={a} update={update} progress={progress} onNext={() => go(stepIndex + 1)} />;
    case "experience":
      return <ExperienceStep frame={frame} a={a} update={update} progress={progress} onNext={() => go(stepIndex + 1)} />;
    case "body":
      return (
        <BodyStep
          frame={frame}
          a={a}
          update={(changes) => {
            setBodyErrors({});
            update(changes);
          }}
          errors={bodyErrors}
          progress={progress}
          onNext={() => {
            const verdict = checkBodyStats(a);
            if (verdict.ok) go(stepIndex + 1);
            else setBodyErrors(verdict.errors);
          }}
        />
      );
    case "plan":
      return result ? <PlanStep frame={frame} result={result} onConfirm={() => go(stepIndex + 1)} onChange={() => go(ONBOARDING_STEPS.indexOf("goal"))} /> : null;
    case "first-log":
      return result ? (
        <FirstLogStep
          frame={frame}
          a={a}
          waterTargetMl={result.targets.waterMl}
          onLog={() => update({ firstDrinkLogged: true, firstDrinkDay: localDateKey() })}
          onContinue={() => go(stepIndex + 1)}
        />
      ) : null;
    case "save":
      return result ? (
        <SaveStep
          frame={frame}
          a={a}
          age={result.age}
          update={update}
          busy={busy}
          serverError={serverError}
          onSubmit={async (form) => {
            setBusy(true);
            setServerError(null);
            const dateOfBirth = checkBirthday(a.dob);
            const { error } = await db.auth.signUp({
              email: form.email,
              password: form.password,
              options: { emailRedirectTo: AUTH_REDIRECT_URL, data: { first_name: form.firstName, date_of_birth: dateOfBirth.ok ? dateOfBirth.dateOfBirth : null } },
            });
            setBusy(false);
            if (error) {
              setServerError(authMessage(error));
              return;
            }
            setAccountEmail(form.email);
            go(stepIndex + 1);
          }}
        />
      ) : null;
    case "check-email":
      return (
        <CheckEmailStep
          frame={{ ...frame, progress: { value: PROGRESS_TOTAL, total: PROGRESS_TOTAL } }}
          email={accountEmail ?? "your email"}
          onSignIn={signIn}
          onChangeEmail={() => {
            setAccountEmail(null);
            go(ONBOARDING_STEPS.indexOf("save"));
          }}
          onResend={async () => {
            if (!accountEmail) return;
            const { error } = await db.auth.resend({ type: "signup", email: accountEmail, options: { emailRedirectTo: AUTH_REDIRECT_URL } });
            toast(error ? authMessage(error) : "Email sent. Check your inbox.", error ? "error" : "default");
          }}
        />
      );
  }
}
