import { EQUIPMENT_TYPES, exerciseById, MOVEMENT_PATTERNS } from "@4core/core/exercises";
import { exerciseStats, howTo, lastDoneText, musclesWorked } from "@4core/core/exercise-library";
import { localDateKey } from "@4core/core/data";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useCustomExercises, useDeleteCustomExercise } from "@/data/library";
import { useWorkoutHistory } from "@/data/train";
import { useFormat } from "@/lib/units";
import { Button, Card, EmptyState, space, Text, useColours, useToast } from "@/ui";

const label = (list: ReadonlyArray<{ id: string; label: string }>, id: string) => list.find((x) => x.id === id)?.label ?? "Other";

/** One exercise: the muscles it works, how to do it, and your history with it. */
export default function ExerciseScreen() {
  const fmt = useFormat();
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const custom = useCustomExercises();
  const history = useWorkoutHistory();
  const remove = useDeleteCustomExercise();
  // custom.data: a member's own exercise is in the registry once it loads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ex = useMemo(() => exerciseById(id ?? ""), [id, custom.data]);
  const stats = useMemo(() => (ex ? exerciseStats(ex, history.data ?? []) : null), [ex, history.data]);

  if (!ex) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: "Exercise" }} />
        {custom.isPending ? null : <EmptyState title="Exercise not found" body="It may have been deleted." action={{ label: "Back", onPress: () => router.back() }} />}
      </View>
    );
  }
  const muscles = musclesWorked(ex);
  const how = howTo(ex);
  const kind = ex.unit ? { metres: "Distance", minutes: "Minutes", rounds: "Rounds", calories: "Calories" }[ex.unit] : ex.assisted ? "Assisted" : ex.trackingType === "bodyweight" ? "Bodyweight" : ex.trackingType === "time" ? "Time" : ex.type === "cardio" ? "Cardio" : "Weight and reps";

  const confirmDelete = () =>
    Alert.alert(`Delete ${ex.name}?`, "Past workouts keep their sets. Plans and templates that use it show its name.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          remove.mutate(ex.id, {
            onSuccess: () => {
              toast("Exercise deleted.");
              router.back();
            },
            onError: () => toast("Could not delete. Check your connection.", "error"),
          }),
      },
    ]);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: ex.name }} />
      <Text variant="caption" tone="muted">{[ex.custom ? "Your exercise" : null, label(EQUIPMENT_TYPES, ex.equipment), label(MOVEMENT_PATTERNS, ex.movementPattern), kind].filter(Boolean).join(" · ")}</Text>

      <Card style={{ gap: space.sm }}>
        <SectionLabel>Your history</SectionLabel>
        {stats ? (
          <>
            <Stat label="Best set" value={stats.bestSet} />
            {stats.est1RM ? <Stat label="Estimated 1RM" value={fmt.weight(stats.est1RM, 0)} /> : null}
            <Stat label="Sessions" value={String(stats.sessions)} />
            <Text variant="caption" tone="muted">{lastDoneText(stats.lastDone, localDateKey())}</Text>
          </>
        ) : (
          <Text tone="muted">Not done yet. Your best set and estimated 1RM show here once you log it.</Text>
        )}
      </Card>

      <Card style={{ gap: space.sm }}>
        <SectionLabel>Muscles worked</SectionLabel>
        <Text variant="bodyStrong">{muscles.primary.join(", ") || "Full body"}</Text>
        {muscles.secondary.length ? <Text tone="muted">Also: {muscles.secondary.join(", ")}</Text> : null}
      </Card>

      <Card style={{ gap: space.sm }}>
        <SectionLabel>How to do it</SectionLabel>
        {how.general ? <Text variant="caption" tone="muted">General cues for this kind of movement.</Text> : null}
        {how.cues.map((cue) => <Text key={cue}>{cue}</Text>)}
        {how.own && how.cues.length === 0 ? (
          <Button label="Add your own cues" variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { id: ex.id } })} />
        ) : null}
        {how.mistakes.length ? (
          <>
            <Text variant="label" tone="muted" style={{ marginTop: space.sm }}>Watch out for</Text>
            {how.mistakes.map((m) => <Text key={m} tone="muted">{m}</Text>)}
          </>
        ) : null}
      </Card>

      {ex.custom ? (
        <View style={{ gap: space.sm }}>
          <Button label="Edit exercise" variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { id: ex.id } })} />
          <Button label="Delete exercise" variant="ghost" loading={remove.isPending} onPress={confirmDelete} />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm }}>
      <Text tone="muted">{label}</Text>
      <Text variant="data">{value}</Text>
    </View>
  );
}
