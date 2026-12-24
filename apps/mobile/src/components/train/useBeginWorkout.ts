import { t } from "@/lib/i18n";
import type { ProgrammeDay } from "@4core/core/programmes";
import { router } from "expo-router";
import { useCallback } from "react";
import { Alert } from "react-native";
import { usePrefill, useStartWorkout } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { useLive } from "@/lib/live-workout";

/** Starts a workout from a template or an empty one, and opens the logger. One workout runs at a time. */
export function useBeginWorkout() {
  const live = useLive();
  const start = useStartWorkout();
  const { ctx, plan } = usePrefill(null);
  return useCallback(
    (day: ProgrammeDay, programmeId: string) => {
      if (live) {
        Alert.alert(t("screens:train.useBeginWorkout.workoutInProgress"), t("screens:train.useBeginWorkout.finishOrDiscardFirst", { title: live.title }), [
          { text: t("screens:train.useBeginWorkout.cancel"), style: "cancel" },
          { text: t("screens:train.useBeginWorkout.resume"), onPress: () => router.push("/logger") },
        ], { cancelable: true });
        return;
      }
      haptic.success();
      start({ day, saved: plan ?? null, ctx, programmeId });
      router.push("/logger");
    },
    [live, start, plan, ctx],
  );
}
