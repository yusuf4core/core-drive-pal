// One muscle: its level, the lifts behind it, what the next level needs, sets this week and exercises to try.
import { formatRatio, suggestedExercises, VOLUME_BASIS_NOTE } from "@4core/core/muscle-map";
import { MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion } from "@4core/core/muscle-regions";
import { LEVEL_LABELS } from "@4core/core/strength-standards";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useMuscleMap } from "@/data/progress";
import { radius, space, Text, useColours } from "@/ui";

const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function MuscleDetail() {
  const c = useColours();
  const { region: raw } = useLocalSearchParams<{ region: string }>();
  const region = (MUSCLE_REGIONS as readonly string[]).includes(raw ?? "") ? (raw as MuscleRegion) : null;
  const map = useMuscleMap();
  if (!region) return <SheetScreen title="Muscle"><Text tone="muted">This muscle is not on the map.</Text></SheetScreen>;
  const r = map.regions?.find((x) => x.region === region);
  const week = map.week?.find((x) => x.region === region);
  const suggestions = suggestedExercises(region, map.input?.sets ?? []);
  const levelText = r?.level ? LEVEL_LABELS[r.level] : r?.status === "needs-lift" ? "No level yet" : "Not enough data yet";

  return (
    <SheetScreen title={REGION_LABELS[region]} subtitle={r?.basis === "volume" ? VOLUME_BASIS_NOTE : "From your best lifts in the last 90 days"}>
      <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.inner, padding: space.lg, gap: space.xs }}>
        <Text variant="label" tone="muted">Level</Text>
        <Text variant="title" tone="accent">{levelText}</Text>
        {r ? <Text>{r.next}</Text> : null}
        {r?.typedInOnly ? <Text variant="caption" tone="muted">From the best lifts you added. Log the lift to earn XP for it.</Text> : null}
      </View>

      {r && r.basis === "strength" && r.lifts.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>The lifts behind it</SectionLabel>
          {r.lifts.map((l) => (
            <View key={l.lift} style={{ backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md, gap: 2 }}>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>{l.label}</Text>
                <Text tone="accent">{LEVEL_LABELS[l.level]}</Text>
              </View>
              <Text variant="caption" tone="muted">Est. 1RM {Math.round(l.e1rmKg)} kg, {formatRatio(l.ratio)} x bodyweight. {l.typedIn ? "Added by you" : shortDate(l.date)}.</Text>
            </View>
          ))}
        </View>
      ) : null}

      {r && r.basis === "volume" ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Training</SectionLabel>
          <Text>{formatRatio(r.weeklySets)} sets a week on average over the last 4 weeks.</Text>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionLabel>This week</SectionLabel>
        {week && week.target > 0 ? (
          <>
            <Text>{week.done} of {week.target} sets in your plan.{week.undertrained ? " Behind the plan so far." : ""}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: "hidden" }}>
              <View style={{ width: `${Math.min(100, (week.done / week.target) * 100)}%`, height: 6, backgroundColor: week.undertrained ? c.core.energy : c.accentText }} />
            </View>
          </>
        ) : (
          <Text tone="muted">{week?.done ? `${week.done} sets so far. Your plan has none for this muscle.` : "Your plan has no sets for this muscle this week."}</Text>
        )}
      </View>

      {suggestions.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Exercises to try</SectionLabel>
          {suggestions.map((ex) => (
            <Pressable key={ex.id} onPress={() => router.push({ pathname: "/library/[id]", params: { id: ex.id } })} accessibilityRole="button" style={({ pressed }) => [{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: c.surface2, borderRadius: radius.inner, paddingHorizontal: space.md }, pressed && { opacity: 0.7 }]}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>{ex.name}</Text>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </SheetScreen>
  );
}
