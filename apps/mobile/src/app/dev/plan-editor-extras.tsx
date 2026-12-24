// Development only: the plan editor extras (FEATURES.planEditorExtras) with made-up plans, to check light, dark and
// the largest text size with no sign-in. The plans are what the coach builds for a beginner (Build muscle, 3 days,
// gym): every session is called “Full body” and the guide is 8 to 10 sets. Open
// fourcore://dev/plan-editor-extras?view=adult (an adult's plan with the guide marked on the bars), youth (a 16 year
// old's: counts only, and a session made longer than 60 minutes that cannot be copied), copying (the day picker
// open), replace (copying onto a day that has a session asks first) or empty (a plan with nothing to count yet).
// Everything here changes this screen's own state only: no account, no cache, no phone storage, and it saves nothing.
import { t } from "@/lib/i18n";
import { blankPlan, exerciseTargetText, updatePlanExercise } from "@4core/core/plan-editor";
import { copyBlock, copyDay, copyTargets, sessionName, setsAWeek, weekdayOfDay, type CopyTarget } from "@4core/core/plan-editor-extras";
import { buildEnginePlan, defaultPlanAnswers, strengthBand } from "@4core/core/plan-engine";
import { weekdayName } from "@4core/core/i18n";
import type { Programme } from "@4core/core/programmes";
import { estimateSessionMinutes } from "@4core/core/training-plan";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { CopyDayButtonView, CopyDaySheetView, ExtrasHintView, SetsAWeekView } from "@/components/train/PlanEditorExtrasViews";
import { Minus, Plus } from "lucide-react-native";
import { Card, ChevronLeft, Header, IconButton, Screen, space, Text, useColours } from "@/ui";

type PreviewView = "adult" | "youth" | "copying" | "replace" | "empty";
const VIEWS: readonly PreviewView[] = ["adult", "youth", "copying", "replace", "empty"];

/** The coach's plan for a made-up beginner of this age, built by the real plan engine for a fixed week. */
function samplePlan(kind: "adult" | "youth" | "empty"): Programme {
  if (kind === "empty") return blankPlan("preview-empty");
  let p = buildEnginePlan({ ...defaultPlanAnswers(), age: kind === "youth" ? 16 : 30 }, { today: "2026-12-21" }).programme;
  if (kind === "youth") {
    // Wednesday made long, so a 16 year old cannot copy it.
    const wed = p.days[1]!;
    for (let i = 0; i < wed.exercises.length; i++) p = updatePlanExercise(p, wed.id, i, { sets: 4, restSec: 150 });
  }
  return p;
}

export default function PlanEditorExtrasPreview() {
  const c = useColours();
  const params = useLocalSearchParams<{ view?: string }>();
  const view: PreviewView = VIEWS.find((v) => v === params.view) ?? "adult";
  const age = view === "youth" ? 16 : 30;
  const [plan, setPlan] = useState<Programme>(() => samplePlan(view === "youth" ? "youth" : view === "empty" ? "empty" : "adult"));
  const [copying, setCopying] = useState<string | null>(view === "copying" || view === "replace" ? plan.days[0]!.id : null);
  const [confirming, setConfirming] = useState<CopyTarget | null>(() => (view === "replace" ? (copyTargets(plan, plan.days[0]!.id).find((d) => d.replaces) ?? null) : null));
  const [hint, setHint] = useState(true);
  const bars = useMemo(() => setsAWeek(plan, age, { band: strengthBand("build", "beginner", age) }), [plan, age]);
  const source = plan.days.find((d) => d.id === copying) ?? null;
  const close = () => {
    setCopying(null);
    setConfirming(null);
  };
  const place = (target: CopyTarget) => {
    if (!source) return;
    const r = copyDay(plan, source.id, target.weekday, age);
    close();
    if (r.ok) setPlan(r.programme);
  };

  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen header={<Header title={t("screens:plan.edit.editPlan")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:app.profile.back")} onPress={() => router.back()} />} />}>
      <View style={{ gap: space.lg }}>
        <Text variant="caption" tone="muted">{t("planExtras:preview.note")}</Text>
        {hint ? <ExtrasHintView onDismiss={() => setHint(false)} /> : null}
        {plan.days.map((day) => (
          <Card key={day.id} style={{ gap: space.md, padding: space.lg }}>
            <Text variant="heading">{t("planExtras:preview.dayTitle", { title: day.title, day: weekdayName(weekdayOfDay(day)) })}</Text>
            <SectionLabel right={<Text variant="caption" tone="muted">{day.exercises.length ? t("screens:plan.edit.setAboutMin", { count: day.exercises.reduce((n, e) => n + e.sets, 0), estimateSessionMinutes: estimateSessionMinutes(day.exercises) }) : ""}</Text>}>{t("screens:plan.edit.exercises")}</SectionLabel>
            {/* Sets change here as they do in the editor, so the bars can be seen to follow. */}
            {day.exercises.map((e, i) => (
              <View key={`${e.id}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{e.name}</Text>
                  <Text variant="caption" tone="muted">{exerciseTargetText(e)}</Text>
                </View>
                <IconButton icon={<Minus size={18} color={c.text} />} label={t("planExtras:preview.fewerSets", { name: e.name })} onPress={() => setPlan((p) => updatePlanExercise(p, day.id, i, { sets: e.sets - 1 }))} />
                <IconButton icon={<Plus size={18} color={c.text} />} label={t("planExtras:preview.moreSets", { name: e.name })} onPress={() => setPlan((p) => updatePlanExercise(p, day.id, i, { sets: e.sets + 1 }))} />
              </View>
            ))}
            {day.exercises.length ? <CopyDayButtonView session={sessionName(plan, day.id)} blocked={copyBlock(plan, day.id, age)} onPress={() => setCopying(day.id)} /> : null}
          </Card>
        ))}
        <SetsAWeekView data={bars} />
      </View>
      <CopyDaySheetView
        visible={source !== null}
        session={source ? sessionName(plan, source.id) : ""}
        targets={source ? copyTargets(plan, source.id) : []}
        confirming={confirming}
        onPick={(d) => (d.replaces ? setConfirming(d) : place(d))}
        onConfirm={place}
        onBack={() => setConfirming(null)}
        onClose={close}
      />
    </Screen>
  );
}
