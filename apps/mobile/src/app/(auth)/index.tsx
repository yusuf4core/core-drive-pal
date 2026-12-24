import { t } from "@/lib/i18n";
import { inviteByCode } from "@4core/core/onboarding";
import { answerStep, bodyOnContinue, buildOnboardingResult, canSkip, showMarketingConsent, canContinue, checkBirthday, checkBodyStats, checkEventDate, defaultOnboardingAnswers, nextStep, ONBOARDING_STEPS, previousStep, questionNumber, questionTotal, skipStep, stepLabel } from "@4core/core/onboarding-flow";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, BackHandler } from "react-native";
import type { Frame } from "@/components/onboarding/parts";
import * as MainSteps from "@/components/onboarding/steps";
import * as PlainSteps from "@/components/onboarding/steps-plain";
import { useAppUnits } from "@/components/onboarding/app-units";
import { FEATURES } from "@/lib/features";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/auth-errors";
import { useOnboarding } from "@/lib/onboarding";
import { finishProfileError } from "@4core/core/social-sign-in";
import { abandonNewAccount, continueWith, finishNewProfile } from "@/lib/social-sign-in";
import { useToast } from "@/ui";
import { db } from "@/lib/supabase";

// New members see this first, before any account. Answers are kept on the device (lib/onboarding)
// and saved to their profile once the account exists (see useSaveOnboarding in the root layout).
// A new Google or Apple account from Sign in comes here signed in, with no profile yet (the "profile" step in the root
// layout): the same questions from the date of birth, then Finish makes the profile. Under 16, or stopping at the
// first question, deletes the account.
const LAST_QUESTION = ONBOARDING_STEPS.indexOf("body");

// Onboarding in plain words (PR 121) is a proposal behind its flag. Off, every step, word and rule is main's.
const PLAIN = FEATURES.onboardingPlainWords;
const { BirthdayStep, CardioStep, CheckEmailStep, EventStep, ExperienceStep, FinishProfileStep, GoalStep, LiftsStep, PlanStep, SaveStep, TrainingStep, UnderAgeStep, WelcomeStep } = PLAIN ? PlainSteps : MainSteps;

export default function OnboardingScreen() {
  const { answers: a, update, accountEmail, setAccountEmail } = useOnboarding();
  const appUnits = useAppUnits();
  const [birthdayError, setBirthdayError] = useState("");
  const [eventError, setEventError] = useState("");
  const [bodyErrors, setBodyErrors] = useState<Partial<Record<"sex" | "heightCm" | "weightKg", string>>>({});
  const [underAge, setUnderAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  // Raised on every Next that finds an error, so the same error is said again.
  const [attempt, setAttempt] = useState(0);
  const [codeSentAt, setCodeSentAt] = useState<number | null>(null);
  const toast = useToast();
  const finishing = useAuth().session !== null;

  const stepName = ONBOARDING_STEPS[Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, a.step))] ?? "welcome";
  const stepIndex = ONBOARDING_STEPS.indexOf(stepName);
  const result = useMemo(() => (stepIndex > LAST_QUESTION ? buildOnboardingResult(a, undefined, { plain: PLAIN }) : null), [a, stepIndex]);
  const invite = inviteByCode(a.inviteCode);

  const go = (step: number, changes: Partial<typeof a> = {}) => {
    setBirthdayError("");
    setEventError("");
    setBodyErrors({});
    setServerError(null);
    update({ ...changes, step });
  };
  // Stopping before the profile exists deletes the new account: nothing is kept for someone who did not finish.
  const cancel = () =>
    Alert.alert(t("screens:auth.index.stopMakingYourAccount"), t("screens:auth.index.yourNew4coreAccountIs"), [
      { text: t("screens:auth.index.keepGoing"), style: "cancel" },
      { text: t("screens:auth.index.deleteAccount"), style: "destructive", onPress: () => void abandonNewAccount("cancelled").then(() => update({ step: 0 })) },
    ], { cancelable: true });
  const back = finishing && stepIndex <= ONBOARDING_STEPS.indexOf("birthday") ? cancel : stepIndex > 0 && stepName !== "check-email" ? () => go(previousStep(stepIndex, a)) : null;

  // Signed in already: there is no welcome to show, and no email to check.
  useEffect(() => {
    if (!finishing) return;
    if (stepName === "welcome") update({ step: ONBOARDING_STEPS.indexOf("birthday") });
    else if (stepName === "check-email") update({ step: ONBOARDING_STEPS.indexOf("save") });
  }, [finishing, stepName, update]);

  // The first glass of water is on Getting started now: a step saved on that screen by an older version moves on.
  useEffect(() => {
    if (stepName === "first-log") update({ step: ONBOARDING_STEPS.indexOf("save") });
  }, [stepName, update]);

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

  // Questions show “Step 3 of 7”. The welcome shows no bar; the plan and account screens show it full.
  const total = questionTotal(a);
  const progress = stepName === "welcome" ? null : { value: questionNumber(stepName, a) ?? total, total, label: stepLabel(stepName, a) };
  // Every question but the birthday has Skip: its answers are cleared and it shows on Getting started after sign-up.
  const skip = () => {
    const changes = skipStep(stepName, a);
    go(nextStep(stepIndex, { ...a, ...changes }), changes);
  };
  const frame: Frame = { progress, onBack: back, onSkip: canSkip(stepName) ? skip : null };
  // Choosing an answer only highlights it. Continue moves on, once there is an answer.
  const canGo = canContinue(stepName, a, { plain: PLAIN });
  const signIn = () => router.push("/sign-in");
  // The next question, skipping the event step unless the goal is Train for an event. An answered question is no
  // longer skipped.
  const forward = () => go(nextStep(stepIndex, a), answerStep(stepName, a));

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
          attempt={attempt}
          canGo={canGo}
          onNext={() => {
            setAttempt((n) => n + 1);
            const verdict = checkBirthday(a.dob);
            if (verdict.ok) forward();
            else if (verdict.underAge) {
              // Nothing about an under 16 is kept: a new Google or Apple account is deleted too.
              update({ dob: { d: "", m: "", y: "" } });
              if (finishing) void abandonNewAccount("under-16");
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
          onNext={() => forward()}
        />
      );
    case "event":
      return (
        <EventStep
          frame={frame}
          a={a}
          update={(changes) => {
            setEventError("");
            update(changes);
          }}
          error={eventError}
          canGo={canGo}
          onNext={() => {
            const verdict = checkEventDate(a.event);
            if (verdict.ok) forward();
            else setEventError(verdict.error);
          }}
        />
      );
    case "sessions":
      // No longer asked (Fine-tune your plan on Train): a step saved by an older version moves on.
      return <CardioStep frame={frame} a={a} update={update} canGo={canContinue("cardio", a, { plain: PLAIN })} onNext={forward} />;
    case "cardio":
      return <CardioStep frame={frame} a={a} update={update} canGo={canGo} onNext={forward} />;
    case "training":
      return <TrainingStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => forward()} />;
    case "experience":
      return <ExperienceStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => forward()} />;
    case "body":
      if (!PLAIN) {
        return (
          <MainSteps.BodyStep
            frame={frame}
            a={a}
            update={(changes) => {
              setBodyErrors({});
              update(changes);
            }}
            errors={bodyErrors}
            attempt={attempt}
            canGo={canGo}
            onNext={() => {
              setAttempt((n) => n + 1);
              const verdict = checkBodyStats(a);
              if (verdict.ok) forward();
              else setBodyErrors(verdict.errors);
            }}
          />
        );
      }
      return (
        <PlainSteps.BodyStep
          frame={frame}
          units={appUnits}
          a={a}
          update={(changes) => {
            setBodyErrors({});
            update(changes);
          }}
          errors={bodyErrors}
          attempt={attempt}
          canGo={canGo}
          onNext={(units) => {
            setAttempt((n) => n + 1);
            const verdict = checkBodyStats(a, units, { plain: true });
            // An answer to a question not asked (body response under 18) is cleared, as Skip would leave it.
            if (verdict.ok) go(nextStep(stepIndex, a), { ...answerStep(stepName, a), ...bodyOnContinue(a) });
            else setBodyErrors(verdict.errors);
          }}
        />
      );
    case "lifts":
      return <LiftsStep frame={frame} a={a} update={update} onNext={() => forward()} />;
    case "plan":
      return result ? <PlanStep frame={frame} result={result} onConfirm={() => forward()} onChange={() => go(ONBOARDING_STEPS.indexOf("goal"))} /> : null;
    case "save":
      if (finishing && result) {
        return (
          <FinishProfileStep
            frame={frame}
            a={a}
            age={result.age}
            update={update}
            busy={busy}
            serverError={serverError}
            onCancel={cancel}
            onFinish={async () => {
              // The date of birth was checked (16+) at its step, and the consent box is ticked to get here.
              const dob = checkBirthday(a.dob);
              if (!dob.ok) return;
              setBusy(true);
              setServerError(null);
              try {
                const email = await finishNewProfile({ dateOfBirth: dob.dateOfBirth, marketingConsent: showMarketingConsent(result.age) && a.marketingConsent });
                // The root layout saves the answers to the account with this email, then moves on to the plan.
                if (email) setAccountEmail(email);
              } catch (e) {
                const why = finishProfileError(e);
                if (why.underAge) {
                  update({ dob: { d: "", m: "", y: "" } });
                  await abandonNewAccount("under-16");
                  setUnderAge(true);
                } else setServerError(why.message);
              } finally {
                setBusy(false);
              }
            }}
          />
        );
      }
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
            else if (r.kind === "done" && r.step === "signed-in") toast(t("screens:auth.index.signedInToYour4core"));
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
            forward();
          }}
        />
      ) : null;
    case "check-email":
      return (
        <CheckEmailStep
          frame={frame}
          email={accountEmail ?? "your email"}
          sentAt={codeSentAt}
          onSignIn={signIn}
          onChangeEmail={() => {
            setAccountEmail(null);
            go(ONBOARDING_STEPS.indexOf("save"));
          }}
          onVerify={async (token) => {
            if (!accountEmail) return t("screens:auth.index.goBackAndEnterYour");
            // A confirmed code signs the member in. The root layout then saves their answers.
            const { error } = await db.auth.verifyOtp({ email: accountEmail, token, type: "signup" });
            return error ? authMessage(error) : null;
          }}
          onResend={async () => {
            if (!accountEmail) return t("screens:auth.index.goBackAndEnterYour");
            const { error } = await db.auth.resend({ type: "signup", email: accountEmail });
            return error ? authMessage(error) : null;
          }}
        />
      );
  }
}
