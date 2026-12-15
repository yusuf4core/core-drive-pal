import { e1rmLine, e1rmTrend, failureGuidance, isDeloadWeek, pct1rmFor, weeklySetsByMuscle, weeklySetsText } from "@4core/core/advanced-training";
import { isCardioDay } from "@4core/core/cardio-entry";
import { localDateKey } from "@4core/core/data";
import { gpsKindForDay } from "@4core/core/gps-run";
import { sessionTypeFor } from "@4core/core/music";
import { isOwnDay } from "@4core/core/own-sessions";
import { loadLabel } from "@4core/core/simple";
import { weekItemDetail } from "@4core/core/train";
import { sessionDayText, weekSchedule } from "@4core/core/week-schedule";
import { exerciseTitle, restText, sessionDetail, setText, targetHint, targetHintSpoken, targetSummary, targetText } from "@4core/core/workout-session";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Play } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { TermInfo } from "@/components/train/TermInfo";
import { MusicButton, MusicPanel } from "@/components/music/MusicPlayer";
import { useWeekWorkouts } from "@/data/queries";
import { usePrefill, useStartWorkout } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { useTrainingView } from "@/lib/advanced-mode";
import { useLive } from "@/lib/live-workout";
import { useWeekSetting, useUnits } from "@/lib/prefs";
import { formatWeight } from "@4core/core/units";
import { Button, Card, EmptyState, radius, space, Text, useColours } from "@/ui";

/** A planned session: every exercise with its sets, reps, rest and target RIR, and Start workout. */
export default function SessionScreen() {
  const unit = useUnits().weight;
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  const { ctx, plan, ready } = usePrefill(dayId ?? null);
  const live = useLive();
  const [music, setMusic] = useState(false);
  const start = useStartWorkout();
  const day = plan?.programme.days.find((d) => d.id === dayId) ?? null;
  const detail = useMemo(() => (day && ready ? sessionDetail(day, ctx) : null), [day, ready, ctx]);
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const view = useTrainingView();
  const advanced = view === "advanced";
  const today = localDateKey();
  const muscles = useMemo(() => (advanced && plan ? weeklySetsByMuscle(plan.programme).slice(0, 6) : []), [advanced, plan]);
  // "Today", or the day it is planned for this week, after any move forward.
  const when = useMemo(() => {
    if (!plan || !day) return null;
    const item = weekSchedule(plan.programme, week.data ?? [], new Date(), plan.plan.created_at, weekSetting).find((i) => i.day.id === day.id);
    return item ? sessionDayText(item) : null;
  }, [plan, day, week.data]);

  const begin = () => {
    if (!day || !plan) return;
    if (live) {
      if (live.dayId === day.id) return router.push("/logger");
      Alert.alert("Workout in progress", `Finish or discard ${live.title} first.`, [
        { text: "Cancel", style: "cancel" },
        { text: "Resume", onPress: () => router.push("/logger") },
      ]);
      return;
    }
    haptic.success();
    start({ day, saved: plan, ctx });
    router.push("/logger");
  };

  if (!day) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: "Session" }} />
        {plan === undefined ? null : <EmptyState title="Session not found" body="It may have changed with your plan." action={{ label: "Back to Train", onPress: () => router.back() }} />}
      </View>
    );
  }

  const cardio = isCardioDay(day);
  const gps = gpsKindForDay(day);
  const doneId = plan ? (weekSchedule(plan.programme, week.data ?? [], new Date(), plan.plan.created_at, weekSetting).find((i) => i.day.id === day.id)?.workoutId ?? null) : null;
  const resuming = live?.dayId === day.id;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* A cardio day has no logger yet, so its music button is here. */}
      <Stack.Screen options={{ title: day.title, ...(cardio ? { headerRight: () => <MusicButton open={music} onPress={() => setMusic((x) => !x)} size={36} /> } : {}) }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 120 + insets.bottom }}>
        {cardio && music ? <MusicPanel sessionType={sessionTypeFor(day)} /> : null}
        <View style={{ gap: space.xs }}>
          <Text variant="label" tone={when === "Today" ? "accent" : "muted"}>{when ?? day.dayLabel}</Text>
          <Text variant="caption" tone="muted">
            {detail && !isOwnDay(day) ? `About ${detail.estMinutes} min · ${detail.exercises.length} ${detail.exercises.length === 1 ? "exercise" : "exercises"} · ${detail.totalSets} ${detail.totalSets === 1 ? "set" : "sets"} · ${loadLabel(day.load, true)}` : weekItemDetail(day)}
          </Text>
        </View>

        {plan && isDeloadWeek(plan.programme) ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Text variant="bodyStrong" style={{ flex: 1 }}>{advanced ? "Deload week: about 30% fewer sets, same weights, RPE 7 at most." : "Lighter week: fewer sets, same weights."}</Text>
            {advanced ? <TermInfo term="deload" /> : null}
          </View>
        ) : null}

        {!cardio && muscles.length ? (
          <Card style={{ gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Text variant="subheading" style={{ flex: 1 }}>Weekly sets per muscle</Text>
              <TermInfo term="weekly-sets" />
            </View>
            <Text variant="caption" tone="muted">Hard sets your plan gives each muscle this week.</Text>
            {muscles.map((m) => (
              <View key={m.muscle} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text variant="body">{m.label}</Text>
                <Text variant="data" style={{ fontSize: 14 }}>{weeklySetsText(m.sets)}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        {cardio ? (
          <Card>
            <Text variant="heading">{day.title}</Text>
            <Text tone="muted">{weekItemDetail(day)}</Text>
            {isOwnDay(day) ? <Text tone="muted">Train with your club or coach, then log it here.</Text> : day.exercises.map((e, i) => (
              <Text key={i} variant="bodyStrong">{e.name} · {e.sets > 1 ? `${e.sets} × ` : ""}{targetText(e.reps, e.id, e.name)} · {targetHint(e, view)}{e.sets > 1 && e.restSec > 0 ? ` · ${restText(e.restSec)}` : ""}</Text>
            ))}
          </Card>
        ) : (
          detail?.exercises.map((e, i) => (
            <Card key={`${e.exerciseId}-${i}`} style={{ gap: space.sm }} accessibilityLabel={`${e.name}. ${e.sets} ${e.sets === 1 ? "set" : "sets"} of ${targetText(e.reps, e.exerciseId, e.name)}. ${restText(e.restSec)}. ${targetHintSpoken({ id: e.exerciseId, name: e.name, targetRpe: e.targetRpe }, view)}`}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
                  <Text variant="label" tone="accent">{i + 1}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text variant="subheading">{exerciseTitle(e.exerciseId, e.name, e.reps)}</Text>
                  <Text variant="caption" tone="muted">{targetSummary({ id: e.exerciseId, name: e.name, reps: e.reps, sets: e.sets, restSec: e.restSec, targetRpe: e.targetRpe }, view)}</Text>
                </View>
                {advanced && e.targetRir !== null ? <TermInfo term="rir" /> : null}
              </View>
              {advanced ? <AdvancedLines e={e} history={ctx.history} today={today} /> : null}
              {!advanced && failureGuidance({ id: e.exerciseId, name: e.name, targetRpe: e.targetRpe }, "plain") ? <Text variant="caption">{failureGuidance({ id: e.exerciseId, name: e.name, targetRpe: e.targetRpe }, "plain")}</Text> : null}
              <View style={{ gap: space.xxs, backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md }}>
                <SectionLabel>{when === "Today" ? "Today" : "Targets"}</SectionLabel>
                {e.plannedSets.map((s, n) => (
                  <View key={n} style={{ flexDirection: "row", gap: space.md }}>
                    <Text variant="caption" tone="muted" style={{ width: 44 }}>Set {n + 1}</Text>
                    <Text variant="data" style={{ fontSize: 14 }}>{e.pickWeight ? targetText(String(s.reps), e.exerciseId, e.name) : setText(s, e.exerciseId, e.name, unit)}</Text>
                  </View>
                ))}
              </View>
              {e.suggestion ? <Text variant="caption" tone="accent">{e.suggestion}</Text> : null}
            </Card>
          ))
        )}
      </ScrollView>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.border }}>
          {cardio && gps && !doneId ? (
            <View style={{ gap: space.sm }}>
              <Button label={gps === "ride" ? "Record ride" : gps === "walk" ? "Record walk" : "Record run"} icon={<Play size={18} color={c.onAccent} />} onPress={() => router.push({ pathname: "/run", params: { dayId: day.id, kind: gps } })} />
              <Button label="Log it instead" variant="ghost" onPress={() => router.push({ pathname: "/log/session", params: { dayId: day.id } })} />
            </View>
          ) : cardio && !doneId && !isOwnDay(day) ? (
            // No GPS for this one (a row, a swim, mobility): a timer counts it, then it is logged.
            <View style={{ gap: space.sm }}>
              <Button label="Start timer" icon={<Play size={18} color={c.onAccent} />} onPress={() => router.push({ pathname: "/timer/[dayId]", params: { dayId: day.id } })} />
              <Button label="Log it instead" variant="ghost" onPress={() => router.push({ pathname: "/log/session", params: { dayId: day.id } })} />
            </View>
          ) : cardio ? <Button label={doneId ? "View session" : "Log session"} onPress={() => (doneId ? router.push({ pathname: "/workout/[id]", params: { id: doneId } }) : router.push({ pathname: "/log/session", params: { dayId: day.id } }))} /> : <Button label={resuming ? "Resume workout" : "Start workout"} icon={<Play size={18} color={c.onAccent} />} onPress={begin} disabled={!detail} />}
        </View>
    </View>
  );
}

/** Advanced mode, under an exercise: %1RM, the e1RM trend and failure guidance, each with its (i). */
function AdvancedLines({ e, history, today }: { e: { exerciseId: string; name: string; reps: string; targetRpe: number }; history: Parameters<typeof e1rmTrend>[0]; today: string }) {
  const unit = useUnits().weight;
  const t = { id: e.exerciseId, name: e.name, reps: e.reps, targetRpe: e.targetRpe };
  const pct = pct1rmFor(t);
  const trend = pct === null ? null : e1rmTrend(history, e.exerciseId, today);
  const failure = failureGuidance(t, "advanced");
  if (pct === null && !failure) return null;
  const line = (text: string, term: "pct1rm" | "e1rm" | "failure") => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <Text variant="caption" style={{ flex: 1 }}>{text}</Text>
      <TermInfo term={term} size={14} />
    </View>
  );
  return (
    <View style={{ gap: space.xxs }}>
      {pct !== null ? line(`About ${pct}% of 1RM${trend ? `: about ${formatWeight(Math.round((trend.kg * pct) / 100 / 2.5) * 2.5, unit, 0)}` : ""}`, "pct1rm") : null}
      {pct !== null ? line(trend ? e1rmLine(trend) : "e1RM: log a set of 10 reps or fewer to see it", "e1rm") : null}
      {failure ? line(failure, "failure") : null}
    </View>
  );
}
