import { t } from "@/lib/i18n";
import { EQUIPMENT_TYPES, type Exercise } from "@4core/core/exercises";
import { swapChoices } from "@4core/core/swap-choices";
import { swapExercise } from "@4core/core/workout-session";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { usePrefill } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { updateLive, useLive } from "@/lib/live-workout";
import { useOnce } from "@/lib/once";
import { ChevronRight, radius, space, Text, useColours } from "@/ui";

const equipmentLabel = (id: string) => EQUIPMENT_TYPES.find((e) => e.id === id)?.label ?? t("exercises:equipment.other");

/** Swap an exercise for one that works the same muscles with equipment the member has. */
export default function SwapSheet() {
  const c = useColours();
  const { key } = useLocalSearchParams<{ key: string }>();
  const live = useLive();
  const { ctx } = usePrefill(live?.dayId ?? null);
  const once = useOnce();
  const ex = live?.exercises.find((e) => e.key === key) ?? null;
  if (!ex) return <SheetScreen title={t("screens:logger.swap.swapExercise")}><Text tone="muted">{t("screens:logger.swap.thisExerciseIsNoLonger")}</Text></SheetScreen>;
  const options = swapChoices(ex.exerciseId, ctx.equipment);
  // One swap per sheet: a second quick tap would swap again (the done sets keep this key) and go back twice.
  const pick = (alt: Exercise) =>
    once(() => {
      haptic.success();
      updateLive((w) => swapExercise(w, ex.key, alt, ctx.history));
      router.back();
    });
  return (
    <SheetScreen title={t("screens:logger.swap.swapExercise")} subtitle={t("screens:logger.swap.insteadOfDoneSetsStay", { name: ex.name })}>
      {options.length === 0 ? <Text tone="muted">{t("screens:logger.swap.noCloseMatchWithYour")}</Text> : null}
      {options.map((alt) => (
        <Pressable key={alt.id} onPress={() => pick(alt)} accessibilityRole="button" accessibilityLabel={`${alt.name}, ${equipmentLabel(alt.equipment)}`} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong">{alt.name}</Text>
            <Text variant="caption" tone="muted">{equipmentLabel(alt.equipment)}</Text>
          </View>
          <ChevronRight size={18} color={c.textMuted} />
        </Pressable>
      ))}
    </SheetScreen>
  );
}
