// “Know your best lifts?” from Progress. Typed-in lifts fill the muscle map but never earn XP; logged sets do.
import { t } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { knownLiftsFromForm, type KnownLiftForm } from "@4core/core/muscle-map";
import { bestLiftsFormForAge, bestLiftsYouthNote, checkBestLiftsForAge } from "@4core/core/under-18-rules";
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
  // Under 18s give a set of 6 to 10 reps, never their heaviest lift (under-18-rules in core). Null until the profile loads.
  const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;
  const value: KnownLiftForm = form ?? bestLiftsFormForAge(Object.fromEntries((known.data ?? []).map((k) => [k.lift, { weight: String(k.weightKg), reps: String(k.reps), ...(k.exerciseId ? { exerciseId: k.exerciseId } : {}) }])), age);
  const youthNote = bestLiftsYouthNote(age);

  const submit = () => {
    const checked = checkBestLiftsForAge(value, age);
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length) return;
    save.mutate(checked.lifts, {
      onSuccess: () => {
        toast(t("screens:progress.bestLifts.savedYourMapIsUpdated"));
        router.back();
      },
      onError: () => toast(t("errors:progress.bestLifts.couldNotSaveCheckYour"), "error"),
    });
  };

  return (
    <SheetScreen numberPad title={t("screens:progress.bestLifts.knowYourBestLifts")} subtitle={t("screens:progress.bestLifts.aRecentBestWithinThe")} footer={<Button label={t("screens:progress.bestLifts.save")} onPress={submit} loading={save.isPending} />}>
      <Text tone="muted">{t("screens:progress.bestLifts.theseFillYourMapNow")}</Text>
      {youthNote ? <Text tone="muted">{youthNote}</Text> : null}
      <BestLiftsForm value={value} onChange={(next) => { setErrors({}); setForm(next); }} errors={errors} bodyweightKg={Number(profile.data?.weight_kg ?? 0) || 0} />
    </SheetScreen>
  );
}
