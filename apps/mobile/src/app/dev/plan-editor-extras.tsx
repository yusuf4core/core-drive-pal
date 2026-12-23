// Development only: the plan editor extras (FEATURES.planEditorExtras) with made-up plans, to check light, dark and
// the largest text size with no sign-in. Open fourcore://dev/plan-editor-extras?view=adult (an adult's plan with the
// coach's guide on the bars), youth (a 15 year old's: counts only, and a session over 60 minutes that cannot be
// copied), copying (the day picker open), replace (copying onto a day that has a session asks first) or empty (a plan
// with nothing to count yet). Everything here changes this screen's own state only: no account, no cache, no phone
// storage, and it saves nothing.
import { t } from "@/lib/i18n";
import { exerciseById } from "@4core/core/exercises";
import { addPlanExercise, blankPlan, exerciseTargetText, updatePlanExercise } from "@4core/core/plan-editor";
import { copyBlock, copyDay, copyTargets, setsAWeek, weekdayOfDay, type CopyTarget } from "@4core/core/plan-editor-extras";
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

function samplePlan(kind: "adult" | "youth" | "empty"): Programme {
  let p = blankPlan(`preview-${kind}`, t("planExtras:preview.planName"));
  if (kind === "empty") return p;
  const add = (day: number, ids: string[]) => {
    for (const id of ids) {
      const ex = exerciseById(id);
      if (ex) p = addPlanExercise(p, p.days[day]!.id, ex);
    }
  };
  if (kind === "adult") {
    add(0, ["bench-press", "barbell-row", "seated-db-press", "lat-pulldown", "db-bicep-curl", "cable-tricep-pushdown"]);
    add(1, ["back-squat", "rdl", "leg-extension", "leg-curl", "calf-raise", "cable-crunch"]);
    return p;
  }
  add(0, ["goblet-squat", "push-up", "single-arm-db-row", "glute-bridge", "dead-bug"]);
  add(1, ["db-bench-press", "lat-pulldown", "reverse-lunge", "db-rdl", "lateral-raise", "hammer-curl", "cable-tricep-pushdown", "calf-raise"]);
  // Wednesday runs long, so a 15 year old cannot copy it.
  for (let i = 0; i < p.days[1]!.exercises.length; i++) p = updatePlanExercise(p, p.days[1]!.id, i, { sets: 4, restSec: 120 });
  return p;
}

export default function PlanEditorExtrasPreview() {
  const c = useColours();
  const params = useLocalSearchParams<{ view?: string }>();
  const view: PreviewView = VIEWS.find((v) => v === params.view) ?? "adult";
  const age = view === "youth" ? 15 : 30;
  const [plan, setPlan] = useState<Programme>(() => samplePlan(view === "youth" ? "youth" : view === "empty" ? "empty" : "adult"));
  const [copying, setCopying] = useState<string | null>(view === "copying" || view === "replace" ? plan.days[0]!.id : null);
  const [confirming, setConfirming] = useState<CopyTarget | null>(() => (view === "replace" ? (copyTargets(plan, plan.days[0]!.id).find((d) => d.replaces) ?? null) : null));
  const [hint, setHint] = useState(true);
  const bars = useMemo(() => setsAWeek(plan, age), [plan, age]);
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
            {day.exercises.length ? <CopyDayButtonView title={day.title} blocked={copyBlock(plan, day.id, age)} onPress={() => setCopying(day.id)} /> : null}
          </Card>
        ))}
        <SetsAWeekView data={bars} />
      </View>
      <CopyDaySheetView
        visible={source !== null}
        title={source?.title ?? ""}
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
