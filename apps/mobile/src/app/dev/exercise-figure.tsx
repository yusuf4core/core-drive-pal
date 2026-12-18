// Development only: an exercise's figure and muscles as the exercise screen shows them, to check light, dark, the
// largest text size and Reduce Motion without an account. Open fourcore://dev/exercise-figure?id=back-squat&body=female
// in a development build. Without stills (try id=run-minutes) only the muscles show, as on the exercise screen.
import { t } from "@/lib/i18n";
import { exerciseById } from "@4core/core/exercises";
import { musclesWorked } from "@4core/core/exercise-library";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { ExerciseFigure, hasExerciseFigure } from "@/components/library/ExerciseFigure";
import { Card, space, Text, useColours } from "@/ui";

export default function ExerciseFigurePreview() {
  const c = useColours();
  const { id, body } = useLocalSearchParams<{ id?: string; body?: string }>();
  const ex = exerciseById(id ?? "back-squat");
  if (!__DEV__ || !ex) return <Redirect href="/" />;
  const muscles = musclesWorked(ex);
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
      <Stack.Screen options={{ title: ex.name, headerShown: true }} />
      {hasExerciseFigure(ex.id) ? (
        <Card style={{ gap: space.sm }}>
          <ExerciseFigure exerciseId={ex.id} name={ex.name} body={body === "female" ? "female" : body === "male" ? "male" : undefined} />
        </Card>
      ) : null}
      <Card style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:library.id.musclesWorked")}</SectionLabel>
        <Text variant="bodyStrong">{muscles.primary.join(", ") || t("screens:library.id.fullBody")}</Text>
        {muscles.secondary.length ? <Text tone="muted">{t("screens:library.id.also", { secondary: muscles.secondary.join(", ") })}</Text> : null}
      </Card>
    </ScrollView>
  );
}
