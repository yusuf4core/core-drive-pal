import type { NextUp } from "@4core/core/next-up";
import { router } from "expo-router";
import { ChevronRight, Dumbbell } from "lucide-react-native";
import { View } from "react-native";
import { Card, Chip, space, Text, useColours } from "@/ui";

export function NextUpCard({ next, planName }: { next: NextUp | null; planName: string | null }) {
  const c = useColours();

  if (!planName || !next) {
    return (
      <Card onPress={() => router.push("/train")} accessibilityLabel="Build your plan">
        <Text variant="label" tone="muted">Next up</Text>
        <Text variant="heading">No plan yet</Text>
        <Text tone="muted">Build your plan in Train.</Text>
      </Card>
    );
  }

  const exercises = next.day.exercises.length;
  return (
    <Card onPress={() => router.push("/train")} accessibilityLabel={`Next up, ${next.when}: ${next.day.title}`}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text variant="label" tone="muted">Next up</Text>
        <Chip label={next.when} selected={next.isToday} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <Dumbbell size={24} color={c.accentText} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="heading" numberOfLines={1}>{next.day.title}</Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {exercises > 0 ? `${next.day.estMinutes} min, ${exercises} ${exercises === 1 ? "exercise" : "exercises"}` : `${next.day.estMinutes} min`}
          </Text>
        </View>
        <ChevronRight size={20} color={c.textMuted} />
      </View>
      <Text variant="caption" tone="muted">
        {planName}. {next.doneThisWeek} of {next.sessionsThisWeek} done this week.
      </Text>
    </Card>
  );
}
