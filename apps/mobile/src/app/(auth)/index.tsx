import { localDateKey } from "@4core/core/data";
import { inviteByCode } from "@4core/core/onboarding";
import { buildOnboardingResult, showMarketingConsent, canContinue, checkBirthday, checkBodyStats, defaultOnboardingAnswers, ONBOARDING_STEPS } from "@4core/core/onboarding-flow";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { BackHandler } from "react-native";
import type { Frame } from "@/components/onboarding/parts";
import { BirthdayStep, BodyStep, CheckEmailStep, ExperienceStep, FirstLogStep, GoalStep, LiftsStep, PlanStep, SaveStep, TrainingStep, UnderAgeStep, WelcomeStep } from "@/components/onboarding/steps";
import { authMessage } from "@/lib/auth-errors";
import { useOnboarding } from "@/lib/onboarding";
import { continueWith } from "@/lib/social-sign-in";
import { useToast } from "@/ui";
import { db } from "@/lib/supabase";

// New members see this first, before any account. Answers are kept on the device (lib/onboarding)
// and saved to their profile once the account exists (see useSaveOnboarding in the root layout).
const LAST_QUESTION = ONBOARDING_STEPS.indexOf("body");
const PROGRESS_TOTAL = ONBOARDING_STEPS.indexOf("save") + 1;

export default function OnboardingScreen() {
  const { answers: a, update, accountEmail, setAccountEmail } = useOnboarding();
  const [birthdayError, setBirthdayError] = useState("");
  const [bodyErrors, setBodyErrors] = useState<Partial<Record<"sex" | "heightCm" | "weightKg", string>>>({});
  const [underAge, setUnderAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [codeSentAt, setCodeSentAt] = useState<number | null>(null);
  const toast = useToast();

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
  // Choosing an answer only highlights it. Continue moves on, once there is an answer.
  const canGo = canContinue(stepName, a);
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
          canGo={canGo}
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
          canGo={canGo}
          update={update}
          onNext={() => go(stepIndex + 1)}
        />
      );
    case "training":
      return <TrainingStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => go(stepIndex + 1)} />;
    case "experience":
      return <ExperienceStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => go(stepIndex + 1)} />;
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
          canGo={canGo}
          onNext={() => {
            const verdict = checkBodyStats(a);
            if (verdict.ok) go(stepIndex + 1);
            else setBodyErrors(verdict.errors);
          }}
        />
      );
    case "lifts":
      return <LiftsStep frame={frame} a={a} update={update} onNext={() => go(stepIndex + 1)} />;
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
          onSocial={async (provider) => {
            // The date of birth was checked (16+) at its step, and the consent box is ticked to get here.
            const dob = checkBirthday(a.dob);
            if (!dob.ok) return;
            setServerError(null);
            const r = await continueWith(provider, {
              answers: { dateOfBirth: dob.dateOfBirth, marketingConsent: showMarketingConsent(result.age) && a.marketingConsent },
              // Before the app sees the account, so the root layout saves these answers to it.
              onNewAccount: (email) => setAccountEmail(email),
            });
            if (r.kind === "error") setServerError(r.message);
            else if (r.kind === "done" && r.step === "signed-in") toast("Signed in to your 4Core account.");
          }}
          onSubmit={async (form) => {
            setBusy(true);
            setServerError(null);
            const dateOfBirth = checkBirthday(a.dob);
            const { error } = await db.auth.signUp({
              email: form.email,
              password: form.password,
              options: { data: { first_name: form.firstName, date_of_birth: dateOfBirth.ok ? dateOfBirth.dateOfBirth : null } },
            });
            setBusy(false);
            if (error) {
              setServerError(authMessage(error));
              return;
            }
            setAccountEmail(form.email);
            setCodeSentAt(Date.now());
            go(stepIndex + 1);
          }}
        />
      ) : null;
    case "check-email":
      return (
        <CheckEmailStep
          frame={{ ...frame, progress: { value: PROGRESS_TOTAL, total: PROGRESS_TOTAL } }}
          email={accountEmail ?? "your email"}
          sentAt={codeSentAt}
          onSignIn={signIn}
          onChangeEmail={() => {
            setAccountEmail(null);
            go(ONBOARDING_STEPS.indexOf("save"));
          }}
          onVerify={async (token) => {
            if (!accountEmail) return "Go back and enter your email again.";
            // A confirmed code signs the member in. The root layout then saves their answers.
            const { error } = await db.auth.verifyOtp({ email: accountEmail, token, type: "signup" });
            return error ? authMessage(error) : null;
          }}
          onResend={async () => {
            if (!accountEmail) return "Go back and enter your email again.";
            const { error } = await db.auth.resend({ type: "signup", email: accountEmail });
            return error ? authMessage(error) : null;
          }}
        />
      );
  }
}
