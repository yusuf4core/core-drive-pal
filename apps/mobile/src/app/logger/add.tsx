import { t } from "@/lib/i18n";
import { EQUIPMENT_TYPES, filterExercises, type Exercise } from "@4core/core/exercises";
import { musclesWorked } from "@4core/core/exercise-library";
import { addExercise } from "@4core/core/workout-session";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { usePrefill } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { updateLive, useLive } from "@/lib/live-workout";
import { Button, radius, space, Text, TextField, useColours } from "@/ui";

const equipmentLabel = (id: string) => EQUIPMENT_TYPES.find((e) => e.id === id)?.label ?? t("exercises:equipment.other");

/** Add an exercise to the live workout, from the library, with equipment the member has. */
export default function AddExerciseSheet() {
  const c = useColours();
  const live = useLive();
  const { ctx } = usePrefill(live?.dayId ?? null);
  const [query, setQuery] = useState("");
  const results = useMemo(() => filterExercises({ query, ownedOnly: true, ownedEquipment: ctx.equipment }).slice(0, 40), [query, ctx.equipment]);
  const pick = (ex: Exercise) => {
    haptic.success();
    updateLive((w) => addExercise(w, ex, ctx));
    router.back();
  };
  return (
    <SheetScreen title={t("screens:logger.add.addExercise")}>
      <Button label={t("screens:logger.add.createAnExercise")} variant="secondary" onPress={() => router.push("/library/new")} />
      <TextField label={t("screens:logger.add.search")} value={query} onChangeText={setQuery} placeholder={t("screens:logger.add.nameMuscleOrEquipment")} autoCorrect={false} />
      {results.length === 0 ? <Text tone="muted">{t("screens:logger.add.nothingMatchesTryAnotherWord")}</Text> : null}
      {results.map((ex) => (
        <Pressable key={ex.id} onPress={() => pick(ex)} accessibilityRole="button" accessibilityLabel={t("screens:logger.add.add", { name: ex.name })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong">{ex.name}</Text>
            <Text variant="caption" tone="muted">{[musclesWorked(ex).primary.join(", "), equipmentLabel(ex.equipment)].filter(Boolean).join(" · ")}</Text>
          </View>
          <Plus size={18} color={c.accentText} />
        </Pressable>
      ))}
    </SheetScreen>
  );
}
