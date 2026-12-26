import { listParts, t } from "@/lib/i18n";
import { isImported, sharedWithOthers } from "@4core/core/activity-sources";
import { isMinutesCardio, pastSetLabels } from "@4core/core/cardio-entry";
import { describeComparison } from "@4core/core/share";
import { prOnScreen } from "@4core/core/share-cards";
import { countedSets, workoutDateLabel } from "@4core/core/train";
import { formatClock, setText, timingSummary } from "@4core/core/workout-session";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Share2, Trophy, Users } from "lucide-react-native";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { PoweredByStrava } from "@/components/strava/StravaBrand";
import { WorkoutLookup } from "@/components/train/WorkoutLookup";
import { useOffersPostToSquad } from "@/data/squad";
import { useHistoryWorkout } from "@/data/train";
import { ZonesCard } from "@/components/intervals/ZonesCard";
import { FEATURES } from "@/lib/features";
import { zoneRows } from "@4core/core/intervals";
import { useUnits } from "@/lib/prefs";
import { formatDistance, formatTonnage } from "@4core/core/units";
import { Button, Card, EmptyState, radius, space, Text, useColours } from "@/ui";
import { locale } from "@4core/core/i18n";

const fmt = (n: number) => Math.round(n).toLocaleString(locale());

/** A past workout in full: every set, with timing where it was measured. */
export default function WorkoutScreen() {
  const units = useUnits();
  const unit = units.weight;
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const history = useHistoryWorkout(id);
  const offersPost = useOffersPostToSquad();
  const w = history.data?.workouts.find((x) => x.id === id) ?? null;

  if (!w) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: t("screens:workout.id.workout") }} />
        <WorkoutLookup state={history.state === "shown" ? "not-found" : history.state} onRetry={history.retry} />
      </View>
    );
  }

  const timing = timingSummary(w);
  // The same count as History (countedSets): blocks of minutes are time, not sets.
  const sets = countedSets(w);
  const share = () => router.push({ pathname: "/share/[id]", params: { id: w.id } });
  const source = w.cardio?.source ?? null;
  const imported = source !== null && isImported(source);
  // Strava's terms: its activities are shown only to the member. No cards, no Squad.
  const shareable = sharedWithOthers(source);
  // Heart rate zones, where the session has them (FEATURES.cardioIntervals). This screen is the member's own history.
  const zones = FEATURES.cardioIntervals ? zoneRows(w.cardio) : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: w.title }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge + insets.bottom }}>
        <Text tone="muted">{listParts([workoutDateLabel(w.date), w.autoFinished && t("screens:workout.id.finishedForYouAfter30"), imported && t("screens:workout.id.from", { source })])}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          <Stat label={t("screens:workout.id.duration")} value={t("screens:workout.id.min", { durationMin: w.durationMin })} />
          {w.cardio && w.cardio.distanceKm > 0 ? <Stat label={t("screens:workout.id.distance")} value={units.distance === "mi" ? formatDistance(w.cardio.distanceKm, "mi") : t("screens:workout.id.km", { distanceKm: w.cardio.distanceKm.toFixed(2) })} /> : null}
          {w.cardio && w.cardio.avgHr > 0 ? <Stat label={t("screens:workout.id.averageHeartRate")} value={t("screens:workout.id.bpm", { avgHr: Math.round(w.cardio.avgHr) })} /> : null}
          {/* A walk or a ride is one block of time: no "Sets" for it. */}
          {imported || (w.exercises.length > 0 && w.exercises.every((e) => isMinutesCardio(e.exerciseId))) ? null : <Stat label={t("screens:workout.id.sets")} value={String(sets)} />}
          {w.volumeKg > 0 ? <Stat label={t("screens:workout.id.volume")} value={formatTonnage(w.volumeKg, unit)} /> : null}
          {timing ? <Stat label={t("screens:workout.id.restTaken")} value={formatClock(timing.restSec)} /> : null}
        </View>

        {zones ? <ZonesCard rows={zones} /> : null}

        {w.prs.length > 0 ? (
          <Card style={{ backgroundColor: c.accentSoft, gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Trophy size={18} color={c.accentText} />
              <Text variant="label" tone="accent">{t("screens:workout.id.newPersonalBest")}</Text>
            </View>
            {w.prs.map((p) => prOnScreen(p, unit)).map((p) => <Text key={p} variant="bodyStrong">{p}</Text>)}
          </Card>
        ) : null}

        {/* An imported activity is one block of time: the stats above say it all, with no sets to list. */}
        {imported ? null : w.exercises.map((e, i) => (
          <Card key={`${e.exerciseId}-${i}`} style={{ gap: space.sm }}>
            <Text variant="subheading">{e.name}</Text>
            {e.note ? <Text variant="caption" tone="muted">{e.note}</Text> : null}
            <View style={{ gap: space.xxs, backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md }}>
              {e.sets.filter((s) => s.done).map((s, n, done) => {
                const secs = s.startedAt !== undefined && s.completedAt !== undefined ? Math.round((s.completedAt - s.startedAt) / 1000) : null;
                return (
                  <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                    {/* At least 44 wide, and as wide as the word needs: “Time” and “Set 1” never break mid-word at large text. */}
                    <Text variant="caption" tone="muted" style={{ minWidth: 44, flexShrink: 0 }}>{pastSetLabels(e.exerciseId, done.map((d) => d.setType))[n]}</Text>
                    <Text variant="data" style={{ fontSize: 14, flex: 1 }}>{setText(s, e.exerciseId, e.name, unit)}</Text>
                    {secs !== null ? <Text variant="caption" tone="muted">{formatClock(secs)}</Text> : null}
                  </View>
                );
              })}
            </View>
          </Card>
        ))}

        {shareable ? (
          <>
            <SectionLabel>{t("screens:workout.id.share")}</SectionLabel>
            {w.volumeKg > 0 || w.cardio ? <Text tone="muted">{describeComparison(w, units).text}</Text> : null}
            <Button label={t("screens:workout.id.shareWorkout")} variant="secondary" icon={<Share2 size={18} color={c.text} />} onPress={share} />
            {offersPost ? <Button label={t("screens:workout.id.postToSquad")} variant="secondary" icon={<Users size={18} color={c.text} />} onPress={() => router.push({ pathname: "/squad/new-post", params: { workoutId: w.id } })} /> : null}
          </>
        ) : (
          <Text variant="caption" tone="muted">{t("screens:workout.id.activitiesFromStravaArePrivate")}</Text>
        )}
        {source === "Strava" ? <PoweredByStrava /> : null}
        {imported ? null : <Button label={t("screens:workout.id.saveAsTemplate")} variant="secondary" onPress={() => router.push({ pathname: "/templates/save", params: { workoutId: w.id } })} />}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColours();
  return (
    <View style={{ flexGrow: 1, flexBasis: "40%", backgroundColor: c.surface, borderRadius: radius.inner, padding: space.md, gap: 2 }}>
      <Text variant="caption" tone="muted">{label}</Text>
      <Text variant="title">{value}</Text>
    </View>
  );
}
