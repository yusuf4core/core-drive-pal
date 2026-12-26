import { t } from "@/lib/i18n";
import { EQUIPMENT_TYPES, exerciseById, MOVEMENT_PATTERNS } from "@4core/core/exercises";
import { exerciseKindLabel, exercisePageCloses, exerciseStats, historyLines, howTo, lastDoneText, musclesWorked } from "@4core/core/exercise-library";
import { localDateKey } from "@4core/core/data";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { SafetyNote } from "@/components/train/SafetyNote";
import { useAge } from "@/data/body";
import { useCustomExercises, useDeleteCustomExercise } from "@/data/library";
import { useWorkoutHistory } from "@/data/train";
import { FEATURES } from "@/lib/features";
import { useFormat } from "@/lib/units";
import { Button, Card, EmptyState, IconButton, space, Text, useColours, useToast } from "@/ui";
import { X } from "lucide-react-native";
import { ExerciseSheetPage } from "@/components/exercise-sheet/ExerciseSheetScreen";

const label = (list: ReadonlyArray<{ id: string; label: string }>, id: string) => list.find((x) => x.id === id)?.label ?? t("exercises:equipment.other");

/** One exercise: the muscles it works, how to do it, and your history with it. */
function ExerciseScreen() {
  const fmt = useFormat();
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  // Over the workout it is a sheet with no back button: one Close, as the Fuel sheets have.
  const close = exercisePageCloses(from) ? { headerRight: () => <IconButton icon={<X size={20} color={c.text} />} label={t("screens:library.id.closeBackToWorkout")} size={36} onPress={() => router.back()} /> } : {};
  // Opened from a collection (FEATURES.collections): the back button shows only its arrow, since back goes to the
  // collection, not to Exercises.
  const back = FEATURES.collections && from === "collection" ? ({ headerBackButtonDisplayMode: "minimal" } as const) : {};
  const custom = useCustomExercises();
  const history = useWorkoutHistory();
  // Under 18s see no estimated 1RM (exerciseStats leaves it out).
  const age = useAge();
  const remove = useDeleteCustomExercise();
  // custom.data: a member's own exercise is in the registry once it loads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ex = useMemo(() => exerciseById(id ?? ""), [id, custom.data]);
  const unit = fmt.units.weight;
  const stats = useMemo(() => (ex ? exerciseStats(ex, history.data ?? [], age, unit) : null), [ex, history.data, age, unit]);

  if (!ex) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: t("screens:library.id.exercise"), ...back, ...close }} />
        {custom.isPending ? null : <EmptyState title={t("screens:library.id.exerciseNotFound")} body={t("screens:library.id.itMayHaveBeenDeleted")} action={{ label: t("screens:library.id.back"), onPress: () => router.back() }} />}
      </View>
    );
  }
  const muscles = musclesWorked(ex);
  const how = howTo(ex);
  const kind = exerciseKindLabel(ex);

  const confirmDelete = () =>
    Alert.alert(t("screens:library.id.delete", { name: ex.name }), t("screens:library.id.pastWorkoutsKeepTheirSets"), [
      { text: t("screens:library.id.cancel"), style: "cancel" },
      {
        text: t("screens:library.id.delete2"),
        style: "destructive",
        onPress: () =>
          remove.mutate(ex.id, {
            onSuccess: () => {
              toast(t("screens:library.id.exerciseDeleted"));
              router.back();
            },
            onError: () => toast(t("errors:library.id.couldNotDeleteCheckYour"), "error"),
          }),
      },
    ], { cancelable: true });

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: ex.name, ...back, ...close }} />
      <Text variant="caption" tone="muted">{[ex.custom ? t("screens:library.id.yourExercise") : null, label(EQUIPMENT_TYPES, ex.equipment), label(MOVEMENT_PATTERNS, ex.movementPattern), kind].filter(Boolean).join(" · ")}</Text>

      <Card style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:library.id.yourHistory")}</SectionLabel>
        {stats ? (
          <>
            <Stat label={historyLines(ex, age).best} value={stats.bestSet} />
            {stats.est1RM ? <Stat label={t("screens:library.id.estimated1rm")} value={fmt.weight(stats.est1RM, 0)} /> : null}
            <Stat label={t("screens:library.id.sessions")} value={String(stats.sessions)} />
            <Text variant="caption" tone="muted">{lastDoneText(stats.lastDone, localDateKey())}</Text>
          </>
        ) : (
          <Text tone="muted">{historyLines(ex, age).empty}</Text>
        )}
      </Card>

      <Card style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:library.id.musclesWorked")}</SectionLabel>
        <Text variant="bodyStrong">{muscles.primary.join(", ") || t("screens:library.id.fullBody")}</Text>
        {muscles.secondary.length ? <Text tone="muted">{t("screens:library.id.also", { secondary: muscles.secondary.join(", ") })}</Text> : null}
      </Card>

      {/* Core withholds general lines that do not fit: with nothing left to show, there is no "How to do it" card. */}
      {how.safety || how.cues.length || how.mistakes.length || how.own ? (
        <Card style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:library.id.howToDoIt")}</SectionLabel>
          {/* Read first, before the cues: one calm note, heard as one stop. */}
          {how.safety ? <SafetyNote note={how.safety} /> : null}
          {how.general ? <Text variant="caption" tone="muted">{t("screens:library.id.generalCuesForThisKind")}</Text> : null}
          {how.cues.map((cue) => <Text key={cue}>{cue}</Text>)}
          {how.own && how.cues.length === 0 ? (
            <Button label={t("screens:library.id.addYourOwnCues")} variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { id: ex.id } })} />
          ) : null}
          {how.mistakes.length ? (
            <>
              <Text variant="label" tone="muted" style={{ marginTop: space.sm }}>{t("screens:library.id.watchOutFor")}</Text>
              {how.mistakes.map((m) => <Text key={m} tone="muted">{m}</Text>)}
            </>
          ) : null}
        </Card>
      ) : null}

      {ex.custom ? (
        <View style={{ gap: space.sm }}>
          <Button label={t("screens:library.id.editExercise")} variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { id: ex.id } })} />
          <Button label={t("screens:library.id.deleteExercise")} variant="ghost" loading={remove.isPending} onPress={confirmDelete} />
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

/** With the exercise sheet on (FEATURES.exerciseSheet), the page draws the sheet's own view; off, it is exactly as before. */
export default function ExerciseRoute() {
  if (!FEATURES.exerciseSheet) return <ExerciseScreen />;
  return <ExerciseSheetPage fallback={<ExerciseScreen />} />;
}
