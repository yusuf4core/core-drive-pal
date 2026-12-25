// “Know your best lifts?” as a sheet: the form, its checks and its Save button. It takes the saved lifts and the age as
// props and hands the lifts to save to onSave, so it reads and writes nothing itself. Progress
// (app/progress/best-lifts.tsx) saves them; the development preview (app/dev/under-18.tsx) does not. Under 18s give a
// set of 6 to 10 reps, never their heaviest lift (under-18-rules in core).
import { t } from "@/lib/i18n";
import { liftErrorsAfterChange, liftFormChanged, liftFormHasSomething, type KnownLift, type KnownLiftForm } from "@4core/core/muscle-map";
import { bestLiftMinRepsForAge, bestLiftsFormForAge, bestLiftsYouthNote, checkBestLiftsForAge } from "@4core/core/under-18-rules";
import { useEffect, useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { BestLiftsForm } from "@/components/progress/BestLiftsForm";
import { Button, Text } from "@/ui";

type Checked = ReturnType<typeof checkBestLiftsForAge>;

type Props = {
  /** The lifts saved now. */
  known: readonly KnownLift[];
  /** From the birthday, null until the profile is known. */
  age: number | null;
  bodyweightKg: number;
  saving: boolean;
  /** Told whether the form holds changes not saved, so the screen can ask before closing (Progress). */
  onUnsavedChange?: (unsaved: boolean) => void;
  onSave: (lifts: Checked["lifts"]) => void;
};

export function BestLiftsSheet({ known, age, bodyweightKg, saving, onUnsavedChange, onSave }: Props) {
  const [form, setForm] = useState<KnownLiftForm | null>(null);
  const [errors, setErrors] = useState<Checked["errors"]>({});
  const [repsErrors, setRepsErrors] = useState<Checked["repsErrors"]>({});
  const opened: KnownLiftForm = bestLiftsFormForAge(Object.fromEntries(known.map((k) => [k.lift, { weight: String(k.weightKg), reps: String(k.reps), ...(k.exerciseId ? { exerciseId: k.exerciseId } : {}) }])), age);
  const value: KnownLiftForm = form ?? opened;
  // Typed lifts that differ from what it opened with (a chip tried and put back is no change: liftFormChanged).
  const unsaved = form !== null && liftFormChanged(opened, form);
  useEffect(() => {
    onUnsavedChange?.(unsaved);
  }, [unsaved, onUnsavedChange]);
  const youthNote = bestLiftsYouthNote(age);
  // With every selected chip empty there is nothing to send, so Save stays off instead of saying the map was updated.
  const nothingToSave = !liftFormHasSomething(value);

  const submit = () => {
    const checked = checkBestLiftsForAge(value, age);
    setErrors(checked.errors);
    setRepsErrors(checked.repsErrors);
    if (Object.keys(checked.errors).length || Object.keys(checked.repsErrors).length) return;
    onSave(checked.lifts);
  };

  return (
    <SheetScreen numberPad title={t("screens:progress.bestLifts.knowYourBestLifts")} subtitle={t("screens:progress.bestLifts.aRecentBestWithinThe")} footer={<Button label={t("screens:progress.bestLifts.save")} onPress={submit} loading={saving} disabled={nothingToSave} />}>
      <Text tone="muted">{t("screens:progress.bestLifts.theseFillYourMapNow")}</Text>
      {youthNote ? <Text tone="muted">{youthNote}</Text> : null}
      <BestLiftsForm value={value} onChange={(next) => { setErrors((e) => liftErrorsAfterChange(value, next, e)); setRepsErrors((e) => liftErrorsAfterChange(value, next, e)); setForm(next); }} errors={errors} repsErrors={repsErrors} minReps={bestLiftMinRepsForAge(age)} bodyweightKg={bodyweightKg} revised />
    </SheetScreen>
  );
}
