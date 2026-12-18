import { t as tx } from "@/lib/i18n";
import { EMPTY_DAY, FREE_PROGRAMME, templateSummary } from "@4core/core/workout-templates";
import { router, Stack } from "expo-router";
import { LayoutTemplate } from "lucide-react-native";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { useTemplates } from "@/data/library";
import { Button, Card, ChevronRight, EmptyState, space, Text, useColours } from "@/ui";

/** Your templates, and the empty workout. */
export default function TemplatesScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const templates = useTemplates();
  const begin = useBeginWorkout();
  const list = templates.data ?? [];
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: tx("screens:templates.index.templates") }} />
      <Card style={{ gap: space.sm }}>
        <Text variant="heading">{tx("screens:templates.index.startAnEmptyWorkout")}</Text>
        <Text tone="muted">{tx("screens:templates.index.addExercisesAsYouGo")}</Text>
        <Button label={tx("screens:templates.index.startEmptyWorkout")} onPress={() => begin(EMPTY_DAY, FREE_PROGRAMME)} />
      </Card>

      <SectionLabel right={<Text variant="caption" tone="muted">{list.length || ""}</Text>}>{tx("screens:templates.index.yourTemplates")}</SectionLabel>
      {list.length === 0 && !templates.isPending ? (
        <EmptyState icon={<LayoutTemplate size={40} color={c.accentText} />} title={tx("screens:templates.index.noTemplatesYet")} body={tx("screens:templates.index.saveAnyWorkoutAsA")} />
      ) : null}
      {list.map((t) => (
        <Card key={t.id} onPress={() => router.push({ pathname: "/templates/[id]", params: { id: t.id } })} accessibilityLabel={`${t.name}, ${templateSummary(t)}`} style={{ padding: space.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="subheading">{t.name}</Text>
              <Text variant="caption" tone="muted">{templateSummary(t)}</Text>
            </View>
            <ChevronRight size={18} color={c.textMuted} />
          </View>
        </Card>
      ))}
      <Button label={tx("screens:templates.index.newTemplate")} variant="secondary" onPress={() => router.push({ pathname: "/templates/[id]", params: { id: "new" } })} />
    </ScrollView>
  );
}
