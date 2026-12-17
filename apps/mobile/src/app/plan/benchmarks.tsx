import { t } from "@/lib/i18n";
import { benchmarkCards, benchmarkDay } from "@4core/core/benchmarks";
import { exerciseById } from "@4core/core/exercises";
import { shortDate } from "@4core/core/goal-phases";
import { unitAmount } from "@4core/core/tracking";
import { Stack } from "expo-router";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { useActivePlan } from "@/data/queries";
import { useWorkoutHistory } from "@/data/train";
import { Button, Card, space, Text, useColours } from "@/ui";

/** Benchmarks: the same tests, repeated, so progress shows. */
export default function BenchmarksScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const history = useWorkoutHistory();
  const plan = useActivePlan();
  const begin = useBeginWorkout();
  const cards = useMemo(() => benchmarkCards(history.data ?? []), [history.data]);
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: t("screens:plan.benchmarks.benchmarks") }} />
      {cards.map((b) => (
        <Card key={b.id} style={{ gap: space.sm }}>
          <Text variant="heading">{b.name}</Text>
          <Text tone="muted">{b.how}</Text>
          {b.latest ? (
            <View style={{ gap: space.xs }}>
              <Text variant="bodyStrong">{t("screens:plan.benchmarks.lastBest", { latest: b.latest, best: b.best })}</Text>
              {b.change ? <Text variant="caption" tone="accent">{b.change}</Text> : null}
              {b.results.slice(-4).reverse().map((r, i) => <Text key={i} variant="caption" tone="muted">{shortDate(r.date)}: {unitAmount(r.score, exerciseById(b.id)!.unit!)}</Text>)}
            </View>
          ) : <Text variant="caption" tone="muted">{t("screens:plan.benchmarks.notDoneYet")}</Text>}
          <Button label={b.latest ? t("screens:plan.benchmarks.doItAgain") : t("screens:plan.benchmarks.doIt")} variant="secondary" onPress={() => begin(benchmarkDay(b.id, b.results.at(-1)?.score ?? null), plan.data?.programme.id ?? "free")} />
        </Card>
      ))}
    </ScrollView>
  );
}
