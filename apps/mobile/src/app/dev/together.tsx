// Development only: Training together with made-up members, so each screen can be checked in light and dark without
// signing in. Open fourcore://dev/together?view=start (or strip, ride, pool, mixed, share) in a development build. The
// strip takes people=2 to 8, and settings=1 opens its settings.
import { togetherShare } from "@4core/core/share-cards";
import { trainedWithLabel, type SummaryRow } from "@4core/core/together";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnits } from "@/lib/prefs";
import { togetherScene } from "@/components/share/scene";
import { ShareCardView } from "@/components/share/ShareCardView";
import { ActivityPicker, TogetherCode } from "@/components/together/Pieces";
import { StripView, type StripMember } from "@/components/together/TogetherStrip";
import { SummaryCard } from "@/components/together/SummaryCard";
import { Button, immersive, ListGroup, ListRow, radius, space, Text, useColours, useScheme } from "@/ui";

type View_ = "start" | "strip" | "ride" | "pool" | "mixed" | "share";
const member = (userId: string, firstName: string, activity: string, more: Partial<StripMember> = {}): StripMember => ({
  userId, firstName, activity, exercise: null, sets: 0, weight: null, elapsedSec: 0, distanceM: 0, left: false, finished: false, avatarPath: null, me: false, ...more,
});
const row = (firstName: string, me: boolean, activity: string, sec: number, distanceM: number, source = "GPS"): SummaryRow => ({ firstName, me, activity, sec, distanceM, source, finished: true });

const STRIP: StripMember[] = [
  member("me", "Jake", "strength", { me: true, exercise: "Barbell bench press", sets: 7, weight: "80 kg" }),
  member("sam", "Sam", "strength", { exercise: "Incline dumbbell press", sets: 6 }),
  member("alex", "Alexandra", "strength", { exercise: "Barbell bench press", sets: 8, weight: "65 kg" }),
  member("kit", "Kit", "row", { elapsedSec: 1260, distanceM: 4820 }),
  member("lou", "Lou", "strength", { exercise: "Single-arm dumbbell row", sets: 5 }),
  member("uma", "Uma", "run", { elapsedSec: 1534, distanceM: 4210 }),
  member("vic", "Vic", "strength", { exercise: "Overhead press", sets: 9, weight: "45 kg" }),
  member("wes", "Wes", "yoga", { elapsedSec: 980, left: true }),
];
const RIDE = [row("Jake", true, "ride", 5412, 42300), row("Sam", false, "ride", 5340, 41900), row("Alex", false, "ride", 5510, 42100, "Strava")];
const POOL = [row("Jake", true, "swim-pool", 1830, 1500, "Manual"), row("Sam", false, "swim-pool", 1795, 1600, "Manual")];
const MIXED = [row("Jake", true, "strength", 3300, 0, "Manual"), row("Sam", false, "run", 1910, 5200), row("Alex", false, "row", 1260, 5000, "Manual"), row("Kit", false, "swim-open", 1500, 1250)];
const others = (rows: SummaryRow[]) => trainedWithLabel(rows.filter((r) => !r.me).map((r) => r.firstName), rows.length - 1);

export default function TogetherPreview() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const scheme = useScheme();
  const params = useLocalSearchParams<{ view?: View_; people?: string; settings?: string }>();
  const unit = useUnits().distance;
  const [activity, setActivity] = useState("strength");
  const [weights, setWeights] = useState(true);
  if (!__DEV__) return <Redirect href="/" />;
  const view = params.view ?? "start";
  const frame = (title: string, body: React.ReactNode) => (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.lg, paddingBottom: 40, gap: space.lg }} style={{ backgroundColor: c.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <Text variant="title">{title}</Text>
      {body}
    </ScrollView>
  );
  if (view === "start")
    return frame("Train together", (
      <>
        <TogetherCode code="K7QM4X" />
        <Button label="Invite friends" variant="secondary" onPress={() => {}} />
        <ActivityPicker value={activity} onChange={setActivity} />
        <ListGroup title="Options">
          <ListRow label="Follow my workout" detail="Everyone gets Upper A, with their own weights and reps" toggle={{ value: true, onChange: () => {} }} />
          <ListRow label="Shared rest timer" detail="One rest timer for everyone" toggle={{ value: true, onChange: () => {} }} />
        </ListGroup>
      </>
    ));
  if (view === "strip") {
    // As in the logger: its always-dark header, then the strip at the top of the themed body.
    const people = STRIP.slice(0, Math.min(8, Math.max(2, Number(params.people) || 4)));
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Stack.Screen options={{ headerShown: false, statusBarStyle: "light" }} />
        <View style={{ backgroundColor: immersive.bg, paddingTop: insets.top + space.xs, paddingBottom: space.md, paddingHorizontal: space.lg, gap: 2 }}>
          <Text variant="subheading" style={{ color: immersive.text }}>Upper A</Text>
          <Text variant="data" style={{ color: immersive.muted, fontSize: 14 }}>24:18 · 7 sets</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
          <StripView members={people} restUntil={Date.now() + 74_000} onPress={() => {}} settings={{ showWeights: weights, onShowWeights: setWeights }} {...(params.settings ? { startOpen: true } : {})} />
          <Text variant="caption" tone="muted">The logger carries on below as normal.</Text>
        </ScrollView>
      </View>
    );
  }
  if (view === "ride") return frame("Session summary", <SummaryCard rows={RIDE} label={others(RIDE)} />);
  if (view === "pool") return frame("Session summary", <SummaryCard rows={POOL} label={others(POOL)} />);
  if (view === "mixed") return frame("Session summary", <SummaryCard rows={MIXED} label={others(MIXED)} />);
  const words = togetherShare({ rows: MIXED, date: "2026-12-20", unit }, { firstName: "Jake Smith", age: 30 });
  const style = scheme === "light" ? "light" : "dark";
  const width = Math.min(window.width - space.lg * 2, (window.height - insets.top - 160) * (1080 / 1920));
  return frame("Share session", (
    <View style={{ alignSelf: "center", width, borderRadius: radius.inner, overflow: "hidden", borderWidth: 1, borderColor: c.border }}>
      <ShareCardView scene={togetherScene(words, { style, size: "story" })} width={width} body="male" name="dev-together" label={words.title} />
    </View>
  ));
}
