// “Know your best lifts?”: a weight and reps for each of the main lifts, or for an alternative the member does
// instead (the swap buttons). Used in onboarding and in Progress. Rules, conversions and checks are in packages/core
// (LIFT_SWAPS, swapEstimateLine, knownLiftsFromForm).
import { t as tx } from "@/lib/i18n";
import { KNOWN_LIFT_HINT, LIFT_SWAPS, liftChipSwap, liftErrorIn, liftNumbersAsideLine, liftSwapHint, MAX_REPS_FOR_1RM, revisedSwapWords, ONBOARDING_LIFTS, swapEstimateLine, type KnownLiftForm, type LiftChipMemory, type OnboardingLift } from "@4core/core/muscle-map";
import { LIFT_LABELS, type StandardLift } from "@4core/core/strength-standards";
import { ScrollView, View } from "react-native";
import { useUnits } from "@/lib/prefs";
import { useState } from "react";
import { weightToKg, weightValue } from "@4core/core/units";
import { Chip, space, Text, TextField, useFieldChain } from "@/ui";

type Props = {
  value: KnownLiftForm;
  onChange: (next: KnownLiftForm) => void;
  errors?: Partial<Record<StandardLift, string>>;
  /** For the pull-up estimates, which need a bodyweight. 0 when unknown. */
  bodyweightKg?: number;
  /** The fewest reps allowed: 1, or 6 for under 18s (bestLiftMinRepsForAge in core). Shown in the reps box. */
  minReps?: number;
  /** Reps mistakes, shown under the reps box and read with it. Under 18s only (checkBestLiftsForAge in core). */
  repsErrors?: Partial<Record<StandardLift, string>>;
  /**
   * Follow-ups 22's words: a 0 typed reads “Enter a weight above 0.”, and the assisted pull-up says “How much the
   * machine helps” (revisedSwapWords), and each exercise chip remembers what was typed for it while the form is open
   * (liftChipSwap): nothing typed for one chip is carried to another. Progress and Train settings only: onboarding leaves it out and keeps main's words and its
   * clearing until the owner approves a change to onboarding.
   */
  revised?: boolean;
};

export function BestLiftsForm({ value, onChange, errors = {}, bodyweightKg = 0, minReps = 1, repsErrors = {}, revised = false }: Props) {
  const rowOf = (lift: StandardLift) => value[lift] ?? { weight: "", reps: "" };
  const unit = useUnits().weight;
  // Return goes weight, reps, then the next lift; the last one closes the keyboard.
  const field = useFieldChain(ONBOARDING_LIFTS.length * 2, () => undefined, "done");
  // In lb the boxes show what was typed; the answers keep kg, as they always do.
  const [typed, setTyped] = useState<Partial<Record<StandardLift, string>>>({});
  const shown = (lift: StandardLift) => (unit === "kg" ? rowOf(lift).weight : (typed[lift] ?? (rowOf(lift).weight ? String(weightValue(Number(rowOf(lift).weight), "lb", 0)) : "")));
  const set = (lift: StandardLift, field: "weight" | "reps", text: string) => {
    const clean = field === "weight" ? text.replace(",", ".").replace(/[^\d.]/g, "") : text.replace(/\D/g, "");
    if (field === "weight" && unit === "lb") {
      setTyped((t) => ({ ...t, [lift]: clean }));
      const kg = clean ? String(Math.round(weightToKg(Number(clean), "lb") * 10) / 10) : "";
      return onChange({ ...value, [lift]: { ...rowOf(lift), weight: kg } });
    }
    onChange({ ...value, [lift]: { ...rowOf(lift), [field]: clean } });
  };
  // What was typed for each chip while the form is open (Progress and Train settings).
  const [chips, setChips] = useState<LiftChipMemory>({});
  // Another exercise: Progress and Train settings show what was typed for that chip earlier, or empty boxes, and never
  // carry a number from one chip to another (liftChipSwap); onboarding clears the boxes, as on main.
  const swapTo = (lift: StandardLift, exerciseId: string) => {
    if ((rowOf(lift).exerciseId ?? LIFT_SWAPS[lift as OnboardingLift][0]!.exerciseId) === exerciseId) return;
    if (!revised) {
      setTyped((t) => ({ ...t, [lift]: "" }));
      return onChange({ ...value, [lift]: { weight: "", reps: "", exerciseId } });
    }
    const next = liftChipSwap(chips, lift, value[lift], exerciseId);
    setChips(next.memory);
    // In lb the box shows the chip's remembered weight, from its kg.
    setTyped((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== lift)));
    onChange({ ...value, [lift]: next.row });
  };
  return (
    <View style={{ gap: space.lg }}>
      {ONBOARDING_LIFTS.map((lift, i) => {
        const swaps = LIFT_SWAPS[lift as OnboardingLift];
        const row = rowOf(lift);
        const chosen = swaps.find((s) => s.exerciseId === row.exerciseId) ?? swaps[0]!;
        const words = revised ? revisedSwapWords(chosen, unit) : { hint: liftSwapHint(chosen, unit), estimate: chosen.estimate };
        const hint = words.hint ?? (chosen === swaps[0] ? KNOWN_LIFT_HINT[lift] ?? null : null);
        // Numbers typed on another chip of this lift are kept aside, not saved: said under the row (Progress, Train settings).
        const aside = revised ? liftNumbersAsideLine(chips, lift, row) : null;
        const line = row.weight && row.reps ? swapEstimateLine(lift, chosen.exerciseId, Number(row.weight), Number(row.reps), bodyweightKg, unit) : null;
        return (
          <View key={lift} style={{ gap: space.xs }}>
            <Text variant="subheading">{LIFT_LABELS[lift]}</Text>
            {/* Progress and Train settings: a tap on a chip with the keyboard up acts at once, as on the form around it
                (this inner scroll view would otherwise only close the keyboard). Onboarding is left as on main. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps={revised ? "handled" : undefined} contentContainerStyle={{ gap: space.xs }} accessibilityLabel={tx("screens:progress.bestLiftsForm.doYouDoOrSomething", { value: LIFT_LABELS[lift].toLowerCase() })}>
              {swaps.map((s) => <Chip key={s.exerciseId} label={s.label} selected={s === chosen} onPress={() => swapTo(lift, s.exerciseId)} />)}
            </ScrollView>
            {hint ? <Text variant="caption" tone="muted">{hint}</Text> : null}
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <View style={{ flex: 3 }}>
                <TextField label={tx("screens:progress.bestLiftsForm.weight", { unit })} accessibilityLabel={(unit === "lb" ? tx("screens:progress.bestLiftsForm.weightInPounds", { label: chosen.label }) : tx("screens:progress.bestLiftsForm.weightInKilograms", { label: chosen.label }))} value={shown(lift)} onChangeText={(t) => set(lift, "weight", t)} keyboardType="decimal-pad" placeholder={unit} maxLength={6} error={revised ? liftErrorIn(errors[lift], unit, row.weight) : liftErrorIn(errors[lift], unit)} {...field(i * 2)} />
              </View>
              <View style={{ flex: 2 }}>
                <TextField label={tx("screens:progress.bestLiftsForm.reps")} accessibilityLabel={tx("screens:progress.bestLiftsForm.reps2", { label: chosen.label })} value={row.reps} onChangeText={(t) => set(lift, "reps", t)} keyboardType="number-pad" placeholder={minReps === 1 ? tx("screens:progress.bestLiftsForm.n1To10") : tx("screens:progress.bestLiftsForm.repsRange", { min: minReps, max: MAX_REPS_FOR_1RM })} maxLength={2} error={repsErrors[lift]} {...field(i * 2 + 1)} />
              </View>
            </View>
            {words.estimate ? <Text variant="caption" tone="muted">{tx("screens:progress.bestLiftsForm.aRoughGuideNotA", { line: line ?? words.estimate })}</Text> : null}
            {aside ? <Text variant="caption" tone="muted">{aside}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}
