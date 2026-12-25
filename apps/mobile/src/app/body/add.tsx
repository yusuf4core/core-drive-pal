import { t } from "@/lib/i18n";
import { checkEntry, metricsFor, series, type MetricId } from "@4core/core/body-metrics";
import { entryErrorsIn, waistToCm, waistUnitFor, waistValue } from "@4core/core/body-units";
import { localDateKey } from "@4core/core/data";
import { weightToKg, weightValue } from "@4core/core/units";
import { router } from "expo-router";
import { useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useAge, useBodyEntries, useDeleteBodyEntry, useSaveBodyEntry } from "@/data/body";
import { useUnits } from "@/lib/prefs";
import { Button, TextField, useFieldChain, useToast } from "@/ui";

/** Today’s readings: any of weight, body fat %, skeletal muscle % and waist the member has. Under 18s: weight and muscle. */
export default function AddBodyReading() {
  const toast = useToast();
  const age = useAge();
  const units = useUnits();
  const unit = units.weight;
  // Waist follows the height setting: inches with feet and inches, cm otherwise. Always stored in cm.
  const waistUnit = waistUnitFor(units.height);
  const today = localDateKey();
  const entries = useBodyEntries().data ?? [];
  const held = entries.filter((e) => e.date === today && (e.source ?? "manual") === "manual");
  const heldValue = (m: MetricId) => series(held, m).at(-1)?.value ?? null;
  const allowed = metricsFor(age);
  const [text, setText] = useState<Record<MetricId, string>>(() => {
    const w = heldValue("weight");
    const out = { weight: w === null ? "" : String(weightValue(w, unit, 1)), bodyFat: "", muscle: "", waist: "" };
    for (const m of ["bodyFat", "muscle", "waist"] as const) {
      const v = heldValue(m);
      if (v !== null) out[m] = String(m === "waist" ? waistValue(v, waistUnit) : v);
    }
    return out;
  });
  const save = useSaveBodyEntry();
  const remove = useDeleteBodyEntry();
  const parse = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  const weightText = parse(text.weight);
  const waistText = parse(text.waist);
  const entry = {
    date: today,
    weightKg: weightText === null ? null : Math.round(weightToKg(weightText, unit) * 10) / 10,
    bodyFatPct: parse(text.bodyFat),
    musclePct: parse(text.muscle),
    waistCm: waistText === null ? null : waistToCm(waistText, waistUnit),
  };
  const check = checkEntry(entry, age);
  const errors = entryErrorsIn(entry, check, unit, waistUnit);
  const anyTyped = allowed.some((m) => text[m].trim() !== "");
  const submit = () => {
    if (!check.ok) return;
    save.mutate(check.entry, {
      onSuccess: () => { toast(t("screens:body.add.saved")); router.back(); },
      onError: () => toast(t("screens:body.add.couldNotSave"), "error"),
    });
  };
  const field = useFieldChain(allowed.length, submit, "done");
  const label = (m: MetricId) => (m === "weight" ? t("screens:body.add.weight", { unit }) : m === "waist" ? t("screens:body.add.waist", { unit: waistUnit }) : t(`screens:body.add.${m}`));
  const set = (m: MetricId) => (v: string) => setText((s) => ({ ...s, [m]: v }));

  return (
    <SheetScreen numberPad
      title={t("screens:body.add.title")}
      subtitle={t("screens:body.add.subtitle")}
      footer={
        <>
          <Button label={t("screens:body.add.save")} disabled={!check.ok} loading={save.isPending} onPress={submit} />
          {held.length ? (
            <Button
              label={t("screens:body.add.delete")}
              variant="ghost"
              loading={remove.isPending}
              onPress={() => remove.mutate(today, { onSuccess: () => { toast(t("screens:body.add.deleted")); router.back(); }, onError: () => toast(t("screens:body.add.couldNotSave"), "error") })}
            />
          ) : null}
        </>
      }
    >
      {allowed.map((m, i) => (
        <TextField
          key={m}
          {...field(i)}
          label={label(m)}
          value={text[m]}
          onChangeText={set(m)}
          keyboardType="decimal-pad"
          maxLength={5}
          error={anyTyped && text[m].trim() !== "" ? (errors[m] ?? null) : null}
          accessibilityLabel={label(m)}
        />
      ))}
    </SheetScreen>
  );
}
