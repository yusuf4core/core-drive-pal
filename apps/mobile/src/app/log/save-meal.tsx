import { t as tx } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { mealTotals, savedMealFrom, slotEntries, slotLabel, suggestMealName, type Slot } from "@4core/core/fuel";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useFoodLog, useFuelActions } from "@/data/fuel";
import { useFormat } from "@/lib/units";
import { Button, Text, TextField } from "@/ui";

/** Save a slot's food as a meal, to log again in one go from + Log or the Saved tab. */
export default function SaveMealSheet() {
  const fmt = useFormat();
  const params = useLocalSearchParams<{ slot?: Slot; date?: string }>();
  const slot = params.slot ?? "breakfast";
  const date = params.date ?? localDateKey();
  const food = useFoodLog();
  const actions = useFuelActions();
  const entries = useMemo(() => slotEntries(food.data ?? [], date, slot), [food.data, date, slot]);
  const [name, setName] = useState(() => suggestMealName(slot, entries));
  const meal = savedMealFrom(name, entries, slot);
  const t = mealTotals(entries);
  return (
    <SheetScreen title={tx("screens:log.saveMeal.saveAsAMeal")} subtitle={tx("screens:log.saveMeal.item", { count: entries.length, slotLabel: slotLabel(slot), energy: fmt.energy(t.kcal) })} footer={<Button label={tx("screens:log.saveMeal.saveMeal")} disabled={!meal} onPress={() => { if (meal) { actions.saveMeal(meal); router.back(); } }} />}>
      <TextField label={tx("screens:log.saveMeal.mealName")} value={name} onChangeText={setName} autoFocus selectTextOnFocus returnKeyType="done" error={!name.trim() ? tx("screens:log.saveMeal.addAName") : null} />
      <Text tone="muted">{entries.map((e) => e.name).join(", ")}</Text>
    </SheetScreen>
  );
}
