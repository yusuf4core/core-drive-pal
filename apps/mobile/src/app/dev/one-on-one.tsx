// Development only: the 1v1 card in each state (an invite, one on, a win, a draw), with made-up members, so it can be
// checked in light and dark without signing in. Open fourcore://dev/one-on-one in a development build.
import { Redirect, Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import type { OneOnOne } from "@4core/api";
import { ukDate } from "@4core/core/time-zones";
import { OneOnOneCard } from "@/components/squad/OneOnOneCard";
import { Text, useColours } from "@/ui";

const day = 864e5;
const now = Date.now();
const on = (days: number) => ukDate(now + days * day);
const base: OneOnOne = {
  id: "preview",
  metric: "workouts",
  status: "live",
  sent: true,
  them: { id: "sam", firstName: "Sam", avatarPath: null },
  createdAt: now - 3 * day,
  expiresAt: now - day,
  acceptedAt: now - 2 * day,
  startsOn: on(-2),
  endsOn: on(4),
  settledAt: null,
  myScore: 3,
  theirScore: 2,
  outcome: null,
};

const states: { label: string; item: OneOnOne }[] = [
  { label: "Invite received", item: { ...base, status: "invited", sent: false, metric: "cores", createdAt: now - 5 * 3_600_000, expiresAt: now + 43 * 3_600_000, acceptedAt: null, startsOn: null, endsOn: null, myScore: 0, theirScore: 0 } },
  { label: "Invite sent", item: { ...base, status: "invited", sent: true, createdAt: now - 30 * 3_600_000, expiresAt: now + 18 * 3_600_000, acceptedAt: null, startsOn: null, endsOn: null, myScore: 0, theirScore: 0 } },
  { label: "On", item: base },
  { label: "Won", item: { ...base, status: "settled", metric: "cores", startsOn: on(-9), endsOn: on(-3), settledAt: now - day, myScore: 21, theirScore: 17, outcome: "win" } },
  { label: "Drawn", item: { ...base, status: "settled", metric: "perfect-days", startsOn: on(-9), endsOn: on(-3), settledAt: now - day, myScore: 4, theirScore: 4, outcome: "draw" } },
];

export default function OneOnOnePreview() {
  const c = useColours();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 64, paddingBottom: 40, gap: 12 }} style={{ backgroundColor: c.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      {states.map((s) => (
        <View key={s.label} style={{ gap: 6 }}>
          <Text variant="caption" tone="muted">{s.label}</Text>
          <OneOnOneCard item={s.item} />
        </View>
      ))}
    </ScrollView>
  );
}
