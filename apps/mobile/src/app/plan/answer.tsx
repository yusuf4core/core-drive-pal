// A question skipped in onboarding, answered from Getting started: the same screen as in onboarding, without the
// progress bar or Skip. Continue saves it and rebuilds the plan (answerSkippedStep in packages/api).
import { t } from "@/lib/i18n";
import { currentPlanAnswers } from "@4core/api";
import { bodyOnContinue, canContinue, checkBodyStats, checkEventDate, type OnboardingAnswers, type SkippableStep } from "@4core/core/onboarding-flow";
import { planRebuiltToast } from "@4core/core/train";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import type { Frame } from "@/components/onboarding/parts";
import * as MainSteps from "@/components/onboarding/steps";
import * as PlainSteps from "@/components/onboarding/steps-plain";
import { useAppUnits } from "@/components/onboarding/app-units";
import { FEATURES } from "@/lib/features";
import { useAnswerSkipped } from "@/data/getting-started";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { useColours, useToast } from "@/ui";

// Onboarding in plain words (PR 121) is a proposal behind its flag. Off, every step, word and rule is main's.
const PLAIN = FEATURES.onboardingPlainWords;
const { CardioStep, EventStep, ExperienceStep, GoalStep, TrainingStep } = PLAIN ? PlainSteps : MainSteps;

const STEPS = ["goal", "training", "experience", "cardio", "body"] as const;
type AnswerStep = (typeof STEPS)[number];

/** The answers each question sets, sent to the plan as they are. */
const FIELDS: Record<AnswerStep, Array<keyof OnboardingAnswers>> = {
  goal: ["goal", "event"],
  training: ["trainingDays", "split", "timeSlot"],
  experience: ["experience", "equipment", "injuryAnswer", "injuries"],
  cardio: ["cardio", "runningLevel"],
  body: ["sex", "heightCm", "weightKg", "activity", "bodyResponse"],
};

export default function AnswerScreen() {
  const c = useColours();
  const appUnits = useAppUnits();
  const toast = useToast();
  const uid = useAuth().session?.user.id ?? "-";
  const param = useLocalSearchParams<{ step?: string }>().step;
  const step: AnswerStep = (STEPS as readonly string[]).includes(param ?? "") ? (param as AnswerStep) : "goal";
  const saved = useQuery({ queryKey: ["plan-answers", uid], queryFn: () => currentPlanAnswers(db) });
  const [edit, setEdit] = useState<Partial<OnboardingAnswers>>({});
  const [event, setEvent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<"sex" | "heightCm" | "weightKg", string>>>({});
  const [eventError, setEventError] = useState("");
  const [busy, setBusy] = useState(false);
  const answer = useAnswerSkipped();

  if (!saved.data) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={c.textMuted} />
      </View>
    );
  }
  const a: OnboardingAnswers = { ...saved.data, ...edit };
  const update = (changes: Partial<OnboardingAnswers> | ((x: OnboardingAnswers) => Partial<OnboardingAnswers>)) => {
    setErrors({});
    setEventError("");
    setEdit((e) => ({ ...e, ...(typeof changes === "function" ? changes({ ...saved.data!, ...e }) : changes) }));
  };
  const frame: Frame = { progress: null, onBack: event ? () => setEvent(false) : () => router.back() };

  const save = async (replaceOwn = false) => {
    if (busy) return;
    // In plain words a body response is not asked under 18: an old answer goes, as Skip would leave it.
    const change = { ...Object.fromEntries(FIELDS[step].map((k) => [k, a[k]])), ...(PLAIN && step === "body" ? bodyOnContinue(a) : {}) } as Partial<OnboardingAnswers>;
    setBusy(true);
    try {
      const r = await answer(step as SkippableStep, change, replaceOwn);
      if (r.kind === "ask") {
        Alert.alert(t("screens:plan.answer.replaceYourOwnPlan"), t("screens:plan.answer.aNewPlanIsMade"), [
          { text: t("screens:plan.answer.cancel"), style: "cancel" },
          { text: t("screens:plan.answer.replace"), onPress: () => void save(true) },
        ], { cancelable: true });
        return;
      }
      haptic.success();
      // A goal changes the food targets too, so the toast says so.
      toast(step === "goal" ? planRebuiltToast(true) : t("screens:plan.answer.yourPlanIsRebuiltWith"));
      router.back();
    } catch {
      toast(t("errors:plan.answer.couldNotRebuildYourPlan"), "error");
    } finally {
      setBusy(false);
    }
  };
  // No Skip here: in plain words, a running question that shows must be answered, or Getting started’s item would
  // close with nothing saved.
  const canGo = !busy && canContinue(event ? "event" : step, a, { canSkip: false, plain: PLAIN });

  if (event) {
    return (
      <EventStep
        frame={frame}
        a={a}
        update={update}
        error={eventError}
        canGo={canGo}
        onNext={() => {
          const verdict = checkEventDate(a.event);
          if (verdict.ok) void save();
          else setEventError(verdict.error);
        }}
      />
    );
  }
  switch (step) {
    case "goal":
      return <GoalStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => (a.goal === "event" ? setEvent(true) : void save())} />;
    case "training":
      return <TrainingStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => void save()} />;
    case "experience":
      return <ExperienceStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => void save()} />;
    case "cardio":
      return <CardioStep frame={frame} a={a} update={update} canGo={canGo} onNext={() => void save()} />;
    case "body":
      if (!PLAIN) {
        return (
          <MainSteps.BodyStep
            frame={frame}
            a={a}
            update={update}
            errors={errors}
            canGo={canGo}
            onNext={() => {
              const verdict = checkBodyStats(a);
              if (verdict.ok) void save();
              else setErrors(verdict.errors);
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
            // Any edit (a unit switch included) clears the red lines, as onboarding does.
            setErrors({});
            update(changes);
          }}
          errors={errors}
          canGo={canGo}
          onNext={(units) => {
            const verdict = checkBodyStats(a, units, { plain: true });
            if (verdict.ok) void save();
            else setErrors(verdict.errors);
          }}
        />
      );
  }
}
