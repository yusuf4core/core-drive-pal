// “Know your best lifts?” from Progress. Typed-in lifts fill the muscle map but never earn XP; logged sets do.
import { knownLiftsFromForm, type KnownLiftForm } from "@4core/core/muscle-map";
import { router } from "expo-router";
import { useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { useKnownLifts, useSaveKnownLifts } from "@/data/progress";
import { useProfile } from "@/data/queries";
import { Button, Text, useToast } from "@/ui";

export default function BestLiftsScreen() {
  const toast = useToast();
  const known = useKnownLifts();
  const profile = useProfile();
  const save = useSaveKnownLifts();
  const [form, setForm] = useState<KnownLiftForm | null>(null);
  const [errors, setErrors] = useState<ReturnType<typeof knownLiftsFromForm>["errors"]>({});
  const value: KnownLiftForm = form ?? Object.fromEntries((known.data ?? []).map((k) => [k.lift, { weight: String(k.weightKg), reps: String(k.reps), ...(k.exerciseId ? { exerciseId: k.exerciseId } : {}) }]));

  const submit = () => {
    const checked = knownLiftsFromForm(value);
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length) return;
    save.mutate(checked.lifts, {
      onSuccess: () => {
        toast("Saved. Your map is updated.");
        router.back();
      },
      onError: () => toast("Could not save. Check your connection.", "error"),
    });
  };

  return (
    <SheetScreen numberPad title="Know your best lifts?" subtitle="A recent best, within the last 3 months" footer={<Button label="Save" onPress={submit} loading={save.isPending} />}>
      <Text tone="muted">These fill your map now. Log the lifts in a workout to earn XP for new levels.</Text>
      <BestLiftsForm value={value} onChange={(next) => { setErrors({}); setForm(next); }} errors={errors} bodyweightKg={Number(profile.data?.weight_kg ?? 0) || 0} />
    </SheetScreen>
  );
}
