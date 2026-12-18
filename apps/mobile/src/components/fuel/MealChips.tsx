import { t } from "@/lib/i18n";
import { SLOTS, slotOf } from "@4core/core/fuel";
import type { MealType } from "@4core/core/log";
import { ScrollView } from "react-native";
import { haptic } from "@/lib/haptics";
import { Chip, space } from "@/ui";

/** Which slot food goes into. Before and after training show as Snacks. */
export function MealChips({ value, onChange }: { value: MealType; onChange: (meal: MealType) => void }) {
  const current = slotOf(value);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel={t("screens:fuel.mealChips.meal")}>
      {SLOTS.map((s) => (
        <Chip key={s.id} label={s.label} selected={current === s.id} onPress={() => { haptic.selection(); onChange(s.id); }} />
      ))}
    </ScrollView>
  );
}
