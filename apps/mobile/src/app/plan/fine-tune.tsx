// Fine-tune your plan: session length, best lifts and where an injury is. Opened from the card on Train and from
// Settings > Training. Saving any answer rebuilds the plan. The rules are packages/core (fineTune).
import { fineTuneSessionLengths, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { knownLiftsFromForm, type KnownLiftForm } from "@4core/core/muscle-map";
import { INJURIES, INJURY_LABELS, type Injury } from "@4core/core/plan-engine";
import { router, Stack } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckRow } from "@/components/onboarding/parts";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { useFineTune, useSaveFineTune } from "@/data/fine-tune";
import { useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { Button, Card, Chip, SegmentedControl, space, Text, useColours, useToast } from "@/ui";

type Change = Partial<Pick<OnboardingAnswers, "sessionMinutes" | "injuryAnswer" | "injuries" | "bestLifts">>;

export default function FineTuneScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const state = useFineTune();
  const profile = useProfile();
  const save = useSaveFineTune();
  const saved = state?.answers?.answers ?? null;
  const [minutes, setMinutes] = useState<number | null>(null);
  const [injuryAnswer, setInjuryAnswer] = useState<"no" | "yes" | null>(null);
  const [injuries, setInjuries] = useState<Injury[] | null>(null);
  const [lifts, setLifts] = useState<KnownLiftForm | null>(null);
  const [liftErrors, setLiftErrors] = useState<ReturnType<typeof knownLiftsFromForm>["errors"]>({});
  const [busy, setBusy] = useState<string | null>(null);

  if (!state) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg }}>
        <Stack.Screen options={{ title: "Fine-tune your plan" }} />
        <Text tone="muted">{profile.isPending ? "" : "Your plan is your own or an event plan, so there is nothing to fine-tune here. Change it from Your plans."}</Text>
      </ScrollView>
    );
  }

  const item = (id: string) => state.tune.items.find((i) => i.id === id)!;
  const nowMinutes = minutes ?? (saved?.sessionMinutesChosen ? (saved.sessionMinutes ?? null) : null);
  const nowAnswer = injuryAnswer ?? saved?.injuryAnswer ?? null;
  const nowInjuries = injuries ?? saved?.injuries ?? [];
  const nowLifts = lifts ?? saved?.bestLifts ?? {};

  const run = async (key: string, change: Change, replaceOwn = false) => {
    setBusy(key);
    try {
      const r = await save(change, replaceOwn);
      if (r.kind === "ask") {
        Alert.alert("Replace your own plan?", "A new plan is made from your answers. Your own plan stays in Your plans to switch back to, and your workouts, XP and levels stay.", [
          { text: "Cancel", style: "cancel" },
          { text: "Replace", onPress: () => void run(key, change, true) },
        ]);
        return;
      }
      haptic.success();
      toast("Your plan is rebuilt with that.");
    } catch {
      toast("Could not rebuild your plan. Check your connection.", "error");
    } finally {
      setBusy(null);
    }
  };

  const saveLifts = () => {
    const checked = knownLiftsFromForm(nowLifts);
    setLiftErrors(checked.errors);
    if (Object.keys(checked.errors).length === 0 && checked.lifts.length > 0) void run("lifts", { bestLifts: nowLifts });
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: "Fine-tune your plan" }} />
      <Text tone="muted">Every answer counts: each one rebuilds your plan. Your workouts, XP and levels stay.</Text>

      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">Session length</Text>
          <Text variant="caption" tone="muted">{item("session-length").value}</Text>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Session length" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {fineTuneSessionLengths(state.age).map((m) => (
            <Chip key={m} label={`${m} min`} selected={nowMinutes === m} onPress={() => { haptic.selection(); setMinutes(m); void run("minutes", { sessionMinutes: m as OnboardingAnswers["sessionMinutes"] }); }} />
          ))}
        </View>
        {state.age < 18 ? <Text variant="caption" tone="muted">Up to 60 minutes under 18.</Text> : null}
      </Card>

      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">Injuries or pain</Text>
          <Text variant="caption" tone="muted">{item("injuries").value}</Text>
        </View>
        <SegmentedControl
          options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]}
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
            <Text variant="caption" tone="muted">Pick any that hurt when you train. We swap the moves that load them. See a professional for pain that lasts.</Text>
            {INJURIES.map((i) => (
              <CheckRow key={i} label={INJURY_LABELS[i]} checked={nowInjuries.includes(i)} onChange={() => setInjuries(nowInjuries.includes(i) ? nowInjuries.filter((x) => x !== i) : [...nowInjuries, i])} />
            ))}
            <Button label="Save and rebuild" variant="secondary" loading={busy === "injuries"} disabled={busy !== null || nowInjuries.length === 0} onPress={() => void run("injuries", { injuryAnswer: "yes", injuries: nowInjuries })} />
          </>
        ) : null}
      </Card>

      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading">Best lifts</Text>
          <Text variant="caption" tone="muted">{item("best-lifts").value}. A recent best sets your first weights and fills your muscle map.</Text>
        </View>
        <BestLiftsForm value={nowLifts} onChange={(v) => { setLiftErrors({}); setLifts(v); }} errors={liftErrors} bodyweightKg={Number(profile.data?.weight_kg ?? 0) || 0} />
        <Button label="Save and rebuild" variant="secondary" loading={busy === "lifts"} disabled={busy !== null || lifts === null} onPress={saveLifts} />
      </Card>
      <Button label="Done" variant="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}
