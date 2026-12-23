import { t } from "@/lib/i18n";
import { ActivityIndicator, View } from "react-native";
import type { WorkoutLookup as State } from "@/lib/history-refresh";
import { EmptyState, space, useColours } from "@/ui";

/**
 * What a screen for one past workout shows before it has the workout: loading, a failed read with Try again (never
 * “not found” for a phone that is offline), or not found. `notFound` replaces the not-found words where a screen has
 * its own.
 */
export function WorkoutLookup({ state, onRetry, notFound }: { state: Exclude<State, "shown">; onRetry: () => void; notFound?: { title: string; body: string } }) {
  const c = useColours();
  if (state === "loading") {
    return (
      <View style={{ paddingVertical: space.huge, alignItems: "center" }} accessible accessibilityLabel={t("train:workoutLookup.loading")}>
        <ActivityIndicator color={c.accentText} />
      </View>
    );
  }
  if (state === "error") {
    return <EmptyState title={t("train:workoutLookup.couldNotLoad")} body={t("train:workoutLookup.checkConnection")} action={{ label: t("train:workoutLookup.tryAgain"), onPress: onRetry }} />;
  }
  return <EmptyState title={notFound?.title ?? t("train:workoutLookup.notFound")} body={notFound?.body ?? t("train:workoutLookup.mayBeDeleted")} />;
}
