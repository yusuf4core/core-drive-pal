import { nextUpSession } from "@4core/core/next-up";
import { Stack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CORE_ORDER, CoreRings } from "@/components/CoreRings";
import { NextUpCard } from "@/components/NextUpCard";
import { StreakBadge } from "@/components/StreakBadge";
import { HeaderActions } from "@/components/TabStack";
import { useActivePlan, useDailyProgress, useGameState, useProfile, useWeekWorkouts } from "@/data/queries";
import { Card, radius, Screen, space, Text, useColours, useToast, type CoreKey } from "@/ui";

function todayLabel(now = new Date()) {
  return now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

export default function TodayScreen() {
  const c = useColours();
  const toast = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const profile = useProfile();
  const progress = useDailyProgress();
  const game = useGameState();
  const plan = useActivePlan();
  const workouts = useWeekWorkouts();

  const row = progress.data;
  const values: Record<CoreKey, number> = {
    energy: row?.energy_pct ?? 0,
    performance: row?.performance_pct ?? 0,
    hydration: row?.hydration_pct ?? 0,
    recovery: row?.recovery_pct ?? 0,
  };
  const next = plan.data ? nextUpSession(plan.data.programme, workouts.data ?? []) : null;

  const refresh = async () => {
    setRefreshing(true);
    const results = await Promise.allSettled([progress.refetch(), game.refetch(), plan.refetch(), workouts.refetch(), profile.refetch()]);
    setRefreshing(false);
    if (results.some((r) => r.status === "rejected" || r.value.isError)) toast("Could not refresh. Check your connection.", "error");
  };

  const firstName = profile.data?.first_name;
  return (
    <Screen nativeHeader refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen
        options={{
          title: firstName ? `Hi ${firstName}` : "Today",
          headerRight: () => (
            <HeaderActions>
              <StreakBadge days={game.data?.streak_days ?? 0} bare />
            </HeaderActions>
          ),
        }}
      />
      <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>{todayLabel()}</Text>
      <Card style={{ alignItems: "stretch", gap: space.xl, borderRadius: radius.hero }}>
        <Text variant="heading">4 Cores</Text>
        <CoreRings values={values} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.md }}>
          {CORE_ORDER.map(({ key, name }) => (
            <View key={key} style={{ width: "50%", flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.core[key] }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="data" style={{ fontSize: 20, lineHeight: 24 }}>{Math.round(values[key])}%</Text>
                <Text variant="caption" tone="muted" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{name}</Text>
              </View>
            </View>
          ))}
        </View>
        {!row && !progress.isPending ? <Text variant="caption" tone="muted">Log food, water or a workout to fill your Cores.</Text> : null}
      </Card>
      <NextUpCard next={next} planName={plan.data?.plan.name ?? null} />
    </Screen>
  );
}
