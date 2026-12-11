import { type NextUp, sessionSummary } from "@4core/core/next-up";
import { isOwnDay } from "@4core/core/own-sessions";
import { router } from "expo-router";
import { ChevronRight, Dumbbell, Footprints, Timer } from "lucide-react-native";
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

  const summary = sessionSummary(next.day);
  const Icon = isOwnDay(next.day) ? Timer : summary.kind === "cardio" ? Footprints : Dumbbell;
  return (
    <Card onPress={() => router.push({ pathname: "/session/[dayId]", params: { dayId: next.day.id } })} accessibilityLabel={`Next up, ${next.when}: ${next.day.title}`}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text variant="label" tone="muted">Next up</Text>
        <Chip label={next.when} selected={next.isToday} />
      </View>
      {next.todayDone && !next.isToday ? <Text tone="muted">Today’s session is done.</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <Icon size={24} color={c.accentText} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="heading" numberOfLines={2}>{summary.title}</Text>
          {summary.detail ? <Text variant="caption" tone="muted">{summary.detail}</Text> : null}
        </View>
        <ChevronRight size={20} color={c.textMuted} />
      </View>
      <Text variant="caption" tone="muted">
        {planName}. {next.doneThisWeek} of {next.sessionsThisWeek} done this week.
      </Text>
    </Card>
  );
}
