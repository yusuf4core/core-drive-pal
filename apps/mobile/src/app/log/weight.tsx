import { t } from "@/lib/i18n";
import { WEIGHT_RANGE_KG } from "@4core/core/onboarding-flow";
import { router } from "expo-router";
import { useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useProfile } from "@/data/queries";
import { useSaveWeighIn, useWeighIns } from "@/data/weight";
import { useUnits } from "@/lib/prefs";
import { Button, Text, TextField, useToast } from "@/ui";
import { formatWeightRange, weightToKg, weightValue } from "@4core/core/units";

/** Today's weight. Two weeks of these let calories follow how the member's body responds. */
export default function WeightSheet() {
  const toast = useToast();
  const { data: profile } = useProfile();
  const last = useWeighIns().data?.at(-1);
  const save = useSaveWeighIn();
  const [text, setText] = useState("");
  const unit = useUnits().weight;
  const kg = Math.round(weightToKg(Number(text.replace(",", ".")), unit) * 10) / 10;
  const ok = text.trim() !== "" && kg >= WEIGHT_RANGE_KG[0] && kg <= WEIGHT_RANGE_KG[1];
  const before = last?.kg ?? profile?.weight_kg ?? null;
  // In pounds the range is rounded inwards, so the figures it names are accepted.
  const range = formatWeightRange(WEIGHT_RANGE_KG[0], WEIGHT_RANGE_KG[1], unit);
  return (
    <SheetScreen numberPad
      title={t("screens:log.weight.logWeight")}
      subtitle={t("screens:log.weight.onlyYouSeeThis")}
      footer={
        <Button
          label={t("screens:log.weight.saveWeight")}
          disabled={!ok}
          loading={save.isPending}
          onPress={() =>
            save.mutate(kg, {
              onSuccess: () => { toast(t("screens:log.weight.weightSaved")); router.dismissAll(); },
              onError: () => toast(t("errors:log.weight.couldNotSaveCheckYour"), "error"),
            })
          }
        />
      }
    >
      <TextField
        label={t("screens:log.weight.today", { unit })}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        returnKeyType="done"
        maxLength={5}
        // The last weigh-in, when there is one. No sample weight: a number here can read as a target.
        placeholder={before ? String(weightValue(before, unit, 1)) : undefined}
        error={text.trim() && !ok && text.trim().length > 1 ? t("screens:log.weight.enterAWeightFromTo", { weight: range[0], weight2: range[1] }) : null}
      />
      <Text tone="muted">{t("screens:log.weight.weighInAboutThreeTimes")}</Text>
    </SheetScreen>
  );
}
