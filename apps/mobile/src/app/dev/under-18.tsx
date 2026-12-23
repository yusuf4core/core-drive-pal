// Development only: the under-18 rules, drawn with made-up data. Open fourcore://dev/under-18?view=lifts (or muscles,
// goals) with &age=16, 17 or 18. It draws the same parts the real screens draw (BestLiftsSheet, HowSheetView,
// PlanAnswerGoals) from made-up values held in this screen: it reads and writes no data, no cache, no settings and no
// account, so nothing can be saved from it and it leaves nothing behind (tests/dev-under-18-preview.test.ts). Save
// here only says that nothing is saved.
import { t } from "@/lib/i18n";
import { howWorkedOut } from "@4core/core/how-worked-out";
import type { KnownLift } from "@4core/core/muscle-map";
import { GOAL_OPTIONS } from "@4core/core/onboarding-flow";
import type { EngineGoal } from "@4core/core/plan-engine";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { HowSheetView } from "@/components/HowSheetView";
import { PlanAnswerGoals } from "@/components/PlanAnswerGoals";
import { BestLiftsSheet } from "@/components/progress/BestLiftsSheet";
import { ChevronLeft, Header, IconButton, Screen, useColours, useToast } from "@/ui";

type PreviewView = "lifts" | "muscles" | "goals";

/** A made-up squat typed in as a single (before the rule), and a bench set of 8. */
const KNOWN: readonly KnownLift[] = [
  { lift: "squat", weightKg: 100, reps: 1, date: "2026-12-01", exerciseId: null },
  { lift: "bench", weightKg: 50, reps: 8, date: "2026-12-01", exerciseId: null },
];

export default function Under18Preview() {
  const c = useColours();
  const toast = useToast();
  const params = useLocalSearchParams<{ view?: string; age?: string }>();
  const view: PreviewView = params.view === "muscles" || params.view === "goals" ? params.view : "lifts";
  const age = Math.max(16, Math.min(99, Number(params.age ?? 16) || 16));
  // Plan answers with Lose fat saved, held here only.
  const [goal, setGoal] = useState<EngineGoal>("lose");

  if (!__DEV__) return <Redirect href="/" />;
  if (view === "lifts") return <BestLiftsSheet known={KNOWN} age={age} bodyweightKg={70} saving={false} onSave={() => toast(t("train:under18.previewNothingSaved"))} />;
  if (view === "muscles") return <HowSheetView sheet={howWorkedOut("muscles", { strength: { sex: "male", age, bodyweightKg: 70 }, age })} />;
  return (
    <Screen header={<Header title={t("screens:settings.planAnswers.planAnswers")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.planAnswers.back")} onPress={() => router.back()} />} />}>
      <PlanAnswerGoals options={GOAL_OPTIONS} goal={goal} age={age} onPick={setGoal} />
    </Screen>
  );
}
