// Fine-tune your plan: every plan answer left for later. Skipped questions open where they are answered; session
// length, best lifts and where an injury is are answered here. Opened from Getting started on Today and from
// Settings > Training, and still there once Getting started is done. Saving any answer rebuilds the plan. The rules
// are packages/core (getting-started.ts).
import { t } from "@/lib/i18n";
import { fineTuneSessionLengths, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { knownLiftsFromForm, liftErrorsAfterChange, liftFormHasSomething, type KnownLiftForm } from "@4core/core/muscle-map";
import { bestLiftMinRepsForAge, bestLiftsFormForAge, bestLiftsHeld, bestLiftsYouthNote, checkBestLiftsForAge } from "@4core/core/under-18-rules";
import { INJURIES, INJURY_LABELS, type Injury } from "@4core/core/plan-engine";
import { router, Stack } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckRow } from "@/components/onboarding/parts";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { useGettingStarted, useSaveFineTune } from "@/data/getting-started";
import { useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { Button, Card, ChevronRight, Chip, KeyboardScroll, NumberPadToolbar, SegmentedControl, space, Text, useColours, useToast } from "@/ui";

type Change = Partial<Pick<OnboardingAnswers, "sessionMinutes" | "injuryAnswer" | "injuries" | "bestLifts">>;

export default function FineTuneScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const state = useGettingStarted();
  const profile = useProfile();
  const save = useSaveFineTune();
  const saved = state?.answers ?? null;
  const [minutes, setMinutes] = useState<number | null>(null);
  const [injuryAnswer, setInjuryAnswer] = useState<"no" | "yes" | null>(null);
  const [injuries, setInjuries] = useState<Injury[] | null>(null);
  const [lifts, setLifts] = useState<KnownLiftForm | null>(null);
  const [liftErrors, setLiftErrors] = useState<ReturnType<typeof knownLiftsFromForm>["errors"]>({});
  const [repsErrors, setRepsErrors] = useState<ReturnType<typeof checkBestLiftsForAge>["repsErrors"]>({});
  const [busy, setBusy] = useState<string | null>(null);

  if (!state) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg }}>
        <Stack.Screen options={{ title: t("screens:plan.fineTune.fineTuneYourPlan") }} />
        <Text tone="muted">{profile.isPending ? "" : t("screens:plan.fineTune.yourPlanIsYourOwn")}</Text>
      </ScrollView>
    );
  }

  const value = (id: string, fallback: string) => state.planItems.find((i) => i.id === id)?.value ?? fallback;
  const skipped = state.planItems.filter((i) => ["goal", "training", "experience", "cardio", "running", "body"].includes(i.id));
  const nowMinutes = minutes ?? (saved?.sessionMinutesChosen ? (saved.sessionMinutes ?? null) : null);
  const nowAnswer = injuryAnswer ?? saved?.injuryAnswer ?? null;
  const nowInjuries = injuries ?? saved?.injuries ?? [];
  const nowLifts = lifts ?? saved?.bestLifts ?? {};

  const run = async (key: string, change: Change, replaceOwn = false) => {
    setBusy(key);
    try {
      const r = await save(change, replaceOwn);
      if (r.kind === "ask") {
        Alert.alert(t("screens:plan.fineTune.replaceYourOwnPlan"), t("screens:plan.fineTune.aNewPlanIsMade"), [
          { text: t("screens:plan.fineTune.cancel"), style: "cancel" },
          { text: t("screens:plan.fineTune.replace"), onPress: () => void run(key, change, true) },
        ], { cancelable: true });
        return;
      }
      haptic.success();
      toast(t("screens:plan.fineTune.yourPlanIsRebuiltWith"));
    } catch {
      toast(t("errors:plan.fineTune.couldNotRebuildYourPlan"), "error");
    } finally {
      setBusy(null);
    }
  };

  // Under 18s give a set of 6 to 10 reps, never their heaviest lift (under-18-rules in core).
  const liftsShown = lifts ?? bestLiftsFormForAge(nowLifts, state.age);
  const youthNote = bestLiftsYouthNote(state.age);
  // A best under 6 reps opens empty, so a rebuild leaves it out of the plan: say so (none from 18).
  const heldNote = bestLiftsHeld(saved?.bestLifts ?? {}, state.age).length ? t("train:under18.rebuildUsesSetsAbove") : null;
  const liftsAdded = checkBestLiftsForAge(bestLiftsFormForAge(saved?.bestLifts ?? {}, state.age), state.age).lifts.length > 0;
  const saveLifts = () => {
    const checked = checkBestLiftsForAge(liftsShown, state.age);
    setLiftErrors(checked.errors);
    setRepsErrors(checked.repsErrors);
    if (Object.keys(checked.errors).length === 0 && Object.keys(checked.repsErrors).length === 0 && checked.lifts.length > 0) void run("lifts", { bestLifts: liftsShown });
  };

  return (
    <>
    <KeyboardScroll style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: t("screens:plan.fineTune.fineTuneYourPlan") }} />
      <Text tone="muted">{t("screens:plan.fineTune.everyAnswerCountsEachOne")}</Text>

      {skipped.length ? (
        <Card style={{ gap: space.xs }}>
          <Text variant="heading">{t("screens:plan.fineTune.skippedQuestions")}</Text>
          {skipped.map((i) => (
            <Pressable
              key={i.id}
              onPress={() => router.push({ pathname: "/plan/answer", params: { step: i.id === "running" ? "cardio" : i.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${i.label}: ${i.value}`}
              style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 48, paddingVertical: space.xs }, pressed && { opacity: 0.6 }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{i.label}</Text>
                <Text variant="caption" tone="muted">{i.value}</Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">{t("screens:plan.fineTune.sessionLength")}</Text>
          <Text variant="caption" tone="muted">{value("session-length", "")}</Text>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("screens:plan.fineTune.sessionLength")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {fineTuneSessionLengths(state.age).map((m) => (
            <Chip key={m} label={t("screens:plan.fineTune.min", { m })} selected={nowMinutes === m} onPress={() => { haptic.selection(); setMinutes(m); void run("minutes", { sessionMinutes: m as OnboardingAnswers["sessionMinutes"] }); }} />
          ))}
        </View>
        {state.age < 18 ? <Text variant="caption" tone="muted">{t("screens:plan.fineTune.upTo60MinutesUnder")}</Text> : null}
      </Card>

      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">{t("screens:plan.fineTune.injuriesOrPain")}</Text>
          <Text variant="caption" tone="muted">{nowInjuries.length ? nowInjuries.map((i) => INJURY_LABELS[i]).join(", ") : nowAnswer === "yes" ? t("screens:plan.fineTune.tellUsWhere") : nowAnswer === "no" ? t("screens:plan.fineTune.none") : t("screens:plan.fineTune.notAnsweredYet")}</Text>
        </View>
        <SegmentedControl
          role="choice"
          accessibilityLabel={t("screens:plan.fineTune.injuriesOrPain")}
          options={[{ value: "no", label: t("screens:plan.fineTune.no") }, { value: "yes", label: t("screens:plan.fineTune.yes") }]}
          value={nowAnswer}
          onChange={(v) => {
            setInjuryAnswer(v);
            if (v === "no") {
              setInjuries([]);
              void run("injuries", { injuryAnswer: "no" });
            }
          }}
        />
        {nowAnswer === "yes" ? (
          <>
            <Text variant="caption" tone="muted">{t("screens:plan.fineTune.pickAnyThatHurtWhen")}</Text>
            {INJURIES.map((i) => (
              <CheckRow key={i} label={INJURY_LABELS[i]} checked={nowInjuries.includes(i)} onChange={() => setInjuries(nowInjuries.includes(i) ? nowInjuries.filter((x) => x !== i) : [...nowInjuries, i])} />
            ))}
            <Button label={t("screens:plan.fineTune.saveAndRebuild")} variant="secondary" loading={busy === "injuries"} disabled={busy !== null || nowInjuries.length === 0} onPress={() => void run("injuries", { injuryAnswer: "yes", injuries: nowInjuries })} />
          </>
        ) : null}
      </Card>

      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">{t("screens:plan.fineTune.bestLifts")}</Text>
          <Text variant="caption" tone="muted">{t("screens:plan.fineTune.aRecentBestSetsYour", { value: value("lifts", liftsAdded ? t("screens:plan.fineTune.added") : t("screens:plan.fineTune.noneAdded")) })}</Text>
        </View>
        {youthNote ? <Text variant="caption" tone="muted">{youthNote}</Text> : null}
        <BestLiftsForm value={liftsShown} onChange={(v) => { setLiftErrors((e) => liftErrorsAfterChange(liftsShown, v, e)); setRepsErrors((e) => liftErrorsAfterChange(liftsShown, v, e)); setLifts(v); }} errors={liftErrors} repsErrors={repsErrors} minReps={bestLiftMinRepsForAge(state.age)} bodyweightKg={Number(profile.data?.weight_kg ?? 0) || 0} revised />
        {heldNote ? <Text variant="caption" tone="muted">{heldNote}</Text> : null}
        <Button label={t("screens:plan.fineTune.saveAndRebuild")} variant="secondary" loading={busy === "lifts"} disabled={busy !== null || lifts === null || !liftFormHasSomething(liftsShown)} onPress={saveLifts} />
      </Card>
      <Button label={t("screens:plan.fineTune.done")} variant="secondary" onPress={() => router.back()} />
    </KeyboardScroll>
    <NumberPadToolbar />
    </>
  );
}
