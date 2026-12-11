import { WEIGHT_RANGE_KG } from "@4core/core/onboarding-flow";
import { router } from "expo-router";
import { useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useProfile } from "@/data/queries";
import { useSaveWeighIn, useWeighIns } from "@/data/weight";
import { Button, Text, TextField, useToast } from "@/ui";

/** Today's weight. Two weeks of these let calories follow how the member's body responds. */
export default function WeightSheet() {
  const toast = useToast();
  const { data: profile } = useProfile();
  const last = useWeighIns().data?.at(-1);
  const save = useSaveWeighIn();
  const [text, setText] = useState("");
  const kg = Math.round(Number(text.replace(",", ".")) * 10) / 10;
  const ok = text.trim() !== "" && kg >= WEIGHT_RANGE_KG[0] && kg <= WEIGHT_RANGE_KG[1];
  const before = last?.kg ?? profile?.weight_kg ?? null;
  return (
    <SheetScreen
      title="Log weight"
      subtitle="Only you see this."
      footer={
        <Button
          label="Save weight"
          disabled={!ok}
          loading={save.isPending}
          onPress={() =>
            save.mutate(kg, {
              onSuccess: () => { toast("Weight saved"); router.dismissAll(); },
              onError: () => toast("Could not save. Check your connection.", "error"),
            })
          }
        />
      }
    >
      <TextField
        label="Today (kg)"
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        maxLength={5}
        placeholder={before ? String(before) : "70"}
        error={text.trim() && !ok && text.trim().length > 1 ? `Enter a weight from ${WEIGHT_RANGE_KG[0]} to ${WEIGHT_RANGE_KG[1]} kg.` : null}
      />
      <Text tone="muted">Weigh in about three times a week. After 2 weeks, your calories adjust to how your body responds.</Text>
    </SheetScreen>
  );
}
