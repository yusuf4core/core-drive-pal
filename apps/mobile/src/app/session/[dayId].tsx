import { t as tx } from "@/lib/i18n";
import { exercisePageFor, showsOneRepMax } from "@4core/core/exercise-library";
import { nameOpensSheet } from "@4core/core/exercise-sheet-view";
import { e1rmLine, e1rmTrend, failureGuidance, isDeloadWeek, pct1rmFor, weeklySetsByMuscle, weeklySetsText } from "@4core/core/advanced-training";
import { isCardioDay } from "@4core/core/cardio-entry";
import { intervalsForDay, plannedRoundsLine } from "@4core/core/intervals";
import { readySession } from "@4core/core/collections";
import { localDateKey } from "@4core/core/data";
import { gpsKindForDay } from "@4core/core/gps-run";
import { sessionTypeFor } from "@4core/core/music";
import { isOwnDay } from "@4core/core/own-sessions";
import { loadLabel } from "@4core/core/simple";
import { weekItemDetail } from "@4core/core/train";
import { sessionDayText, weekSchedule } from "@4core/core/week-schedule";
import { exerciseTitle, plannedExerciseLine, restText, sessionDetail, setText, targetHintSpoken, targetSummaryParts, targetText, targetWithAim } from "@4core/core/workout-session";
import { DotLine } from "@/ui/DotLine";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Play } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { SafetyNote } from "@/components/train/SafetyNote";
import { TermInfo } from "@/components/train/TermInfo";
import { MusicButton, MusicPanel } from "@/components/music/MusicPlayer";
import { useAge } from "@/data/body";
import { useWeekWorkouts } from "@/data/queries";
import { usePrefill, useStartWorkout } from "@/data/train";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { haptic } from "@/lib/haptics";
import { useTrainingView } from "@/lib/advanced-mode";
import { useLive } from "@/lib/live-workout";
import { FEATURES } from "@/lib/features";
import { openExercise } from "@/lib/open-exercise";
import { InfoMark } from "@/components/exercise-sheet/InfoMark";
import { useWeekSetting, useUnits } from "@/lib/prefs";
import { formatWeight } from "@4core/core/units";
import { Button, Card, ChevronRight, EmptyState, radius, space, Text, useColours } from "@/ui";
import { dayLabelName } from "@4core/core/i18n";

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
  // A collection's ready session: not in the plan, so it starts as a free workout. Nothing with the flag off, so a
  // link to one shows “Session not found”, as before collections.
  const age = useAge();
  const quick = useMemo(() => readySession(dayId, { enabled: FEATURES.collections, age }), [dayId, age]);
  const beginFree = useBeginWorkout();
  const day = quick?.day ?? plan?.programme.days.find((d) => d.id === dayId) ?? null;
  const detail = useMemo(() => (day && ready ? sessionDetail(day, ctx) : null), [day, ready, ctx]);
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const view = useTrainingView();
  const advanced = view === "advanced";
  const today = localDateKey();
  const muscles = useMemo(() => (advanced && plan && !quick ? weeklySetsByMuscle(plan.programme).slice(0, 6) : []), [advanced, plan, quick]);
  // "Today", or the day it is planned for this week, after any move forward.
  const scheduled = useMemo(() => {
    if (!plan || !day || quick) return null;
    return weekSchedule(plan.programme, week.data ?? [], new Date(), plan.plan.created_at, weekSetting).find((i) => i.day.id === day.id) ?? null;
  }, [plan, day, week.data, quick]);
  const when = quick ? tx("collections:item.sessionTitle") : scheduled ? sessionDayText(scheduled) : null;
  const isToday = scheduled?.status === "today";

  const begin = () => {
    if (quick) return live?.dayId === quick.day.id ? router.push("/logger") : beginFree(quick.day, quick.programmeId);
    if (!day || !plan) return;
    if (live) {
      if (live.dayId === day.id) return router.push("/logger");
      Alert.alert(tx("screens:session.dayId.workoutInProgress"), tx("screens:session.dayId.finishOrDiscardFirst", { title: live.title }), [
        { text: tx("screens:session.dayId.cancel"), style: "cancel" },
        { text: tx("screens:session.dayId.resume"), onPress: () => router.push("/logger") },
      ], { cancelable: true });
      return;
    }
    haptic.success();
    start({ day, saved: plan, ctx });
    router.push("/logger");
  };

  if (!day) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: tx("screens:session.dayId.session") }} />
        {plan === undefined ? null : <EmptyState title={tx("screens:session.dayId.sessionNotFound")} body={tx("screens:session.dayId.itMayHaveChangedWith")} action={{ label: tx("screens:session.dayId.backToTrain"), onPress: () => router.back() }} />}
      </View>
    );
  }

  // A ready session is logged set by set, timed moves included.
  const cardio = !quick && isCardioDay(day);
  const gps = gpsKindForDay(day);
  const doneId = plan && !quick ? (weekSchedule(plan.programme, week.data ?? [], new Date(), plan.plan.created_at, weekSetting).find((i) => i.day.id === day.id)?.workoutId ?? null) : null;
  const resuming = live?.dayId === day.id;
  // The intervals timer, for a planned session of rounds (FEATURES.cardioIntervals, off: exactly as before).
  const intervals = FEATURES.cardioIntervals && cardio && !isOwnDay(day) && intervalsForDay(day) !== null;
  const openIntervals = () => router.push({ pathname: "/intervals", params: { dayId: day.id } });
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* A cardio day has no logger yet, so its music button is here. */}
      <Stack.Screen options={{ title: day.title, ...(cardio ? { headerRight: () => <MusicButton open={music} onPress={() => setMusic((x) => !x)} size={36} /> } : {}) }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 120 + insets.bottom }}>
        {cardio && music ? <MusicPanel sessionType={sessionTypeFor(day)} /> : null}
        <View style={{ gap: space.xs }}>
          <Text variant="label" tone={isToday ? "accent" : "muted"}>{when ?? dayLabelName(day.dayLabel, "long")}</Text>
          <Text variant="caption" tone="muted">
            {/* A walk or a ride is timed, not counted in sets or exercises. */}
            {intervals && detail ? plannedRoundsLine(day, detail.estMinutes, loadLabel(day.load, true)) : detail && !isOwnDay(day) && cardio ? tx("screens:session.dayId.aboutMinLoad", { estMinutes: detail.estMinutes, loadLabel: loadLabel(day.load, true) }) : detail && !isOwnDay(day) ? (detail.totalSets === 1 ? tx("screens:session.dayId.aboutMinExerciseSet", { count: detail.exercises.length, estMinutes: detail.estMinutes, totalSets: detail.totalSets, loadLabel: loadLabel(day.load, true) }) : tx("screens:session.dayId.aboutMinExerciseSets", { count: detail.exercises.length, estMinutes: detail.estMinutes, totalSets: detail.totalSets, loadLabel: loadLabel(day.load, true) })) : weekItemDetail(day)}
          </Text>
        </View>

        {plan && !quick && isDeloadWeek(plan.programme) ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Text variant="bodyStrong" style={{ flex: 1 }}>{advanced ? tx("screens:session.dayId.deloadWeekAbout30Fewer") : tx("screens:session.dayId.lighterWeekFewerSetsSame")}</Text>
            {advanced ? <TermInfo term="deload" /> : null}
          </View>
        ) : null}

        {!cardio && muscles.length ? (
          <Card style={{ gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Text variant="subheading" style={{ flex: 1 }}>{tx("screens:session.dayId.weeklySetsPerMuscle")}</Text>
              <TermInfo term="weekly-sets" />
            </View>
            <Text variant="caption" tone="muted">{tx("screens:session.dayId.hardSetsYourPlanGives")}</Text>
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
            {isOwnDay(day) ? <Text tone="muted">{weekItemDetail(day)}</Text> : null}
            {isOwnDay(day) ? <Text tone="muted">{tx("screens:session.dayId.trainWithYourClubOr")}</Text> : day.exercises.map((e, i) => (
              <Text key={i} variant="bodyStrong">{plannedExerciseLine(e, view, { sets: true })}</Text>
            ))}
          </Card>
        ) : (
          detail?.exercises.map((e, i) => {
            const spoken = tx("screens:session.dayId.setOf", { count: e.sets, name: e.name, targetText: targetWithAim(e.reps, e.exerciseId, e.name, Array.from(e.plannedSets, (s) => s.reps)), restText: restText(e.restSec), targetHintSpoken: targetHintSpoken({ id: e.exerciseId, name: e.name, targetRpe: e.targetRpe }, view) });
            // The name opens the exercise page (how to do it), or with FEATURES.exerciseSheet the exercise sheet
            // (exerciseOpenTarget in core), and a move with a note shows it before the targets.
            const page = exercisePageFor(e.exerciseId, e.name);
            return (
            <Card key={`${e.exerciseId}-${i}`} style={{ gap: space.sm }} accessibilityLabel={spoken}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
                <Pressable onPress={() => page && openExercise(page.id)} accessibilityRole={page ? "button" : "text"} accessibilityLabel={spoken} accessibilityHint={page ? tx("screens:session.dayId.opensHowToDoIt") : undefined} style={({ pressed }) => [{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: space.md }, pressed && page && { opacity: 0.7 }]}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
                    <Text variant="label" tone="accent">{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="subheading">
                      {exerciseTitle(e.exerciseId, e.name, e.reps)}
                      {nameOpensSheet(e.exerciseId, e.name, FEATURES.exerciseSheet) ? <InfoMark size={14} /> : null}
                    </Text>
                    <DotLine parts={targetSummaryParts({ id: e.exerciseId, name: e.name, reps: e.reps, sets: e.sets, restSec: e.restSec, targetRpe: e.targetRpe }, view, Array.from(e.plannedSets, (s) => s.reps))} />
                  </View>
                  {page ? <ChevronRight size={18} color={c.textMuted} /> : null}
                </Pressable>
                {advanced && e.targetRir !== null ? <TermInfo term="rir" /> : null}
              </View>
              {page?.safety ? <SafetyNote note={page.safety} /> : null}
              {advanced ? <AdvancedLines e={e} history={ctx.history} today={today} /> : null}
              {!advanced && failureGuidance({ id: e.exerciseId, name: e.name, targetRpe: e.targetRpe }, "plain") ? <Text variant="caption">{failureGuidance({ id: e.exerciseId, name: e.name, targetRpe: e.targetRpe }, "plain")}</Text> : null}
              <View style={{ gap: space.xxs, backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md }}>
                <SectionLabel spoken={isToday ? tx("screens:session.dayId.todayFor", { name: exerciseTitle(e.exerciseId, e.name, e.reps) }) : tx("screens:session.dayId.targetsFor", { name: exerciseTitle(e.exerciseId, e.name, e.reps) })}>{isToday ? tx("screens:session.dayId.today") : tx("screens:session.dayId.targets")}</SectionLabel>
                {e.plannedSets.map((s, n) => {
                  const target = e.pickWeight ? targetText(String(s.reps), e.exerciseId, e.name) : setText(s, e.exerciseId, e.name, unit);
                  // One element a set, so the number and its target are read together.
                  return (
                    <View key={n} accessible accessibilityLabel={tx("screens:session.dayId.setRow", { n: n + 1, target })} style={{ flexDirection: "row", gap: space.md }}>
                      <Text variant="caption" tone="muted" style={{ width: 44 }}>{tx("screens:session.dayId.setN", { n: n + 1 })}</Text>
                      <Text variant="data" style={{ fontSize: 14 }}>{target}</Text>
                    </View>
                  );
                })}
              </View>
              {e.suggestion ? <Text variant="caption" tone="accent">{e.suggestion}</Text> : null}
            </Card>
            );
          })
        )}
      </ScrollView>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.border }}>
          {cardio && gps && !doneId ? (
            <View style={{ gap: space.sm }}>
              <Button label={gps === "ride" ? tx("screens:session.dayId.recordRide") : gps === "walk" ? tx("screens:session.dayId.recordWalk") : tx("screens:session.dayId.recordRun")} icon={<Play size={18} color={c.onAccent} />} onPress={() => router.push({ pathname: "/run", params: { dayId: day.id, kind: gps } })} />
              {intervals ? <Button label={tx("intervals:entry.usePlanned")} variant="secondary" onPress={openIntervals} /> : null}
              {intervals ? <Text variant="caption" tone="muted">{tx(gps === "ride" ? "intervals:entry.gpsChoiceRide" : gps === "walk" ? "intervals:entry.gpsChoiceWalk" : "intervals:entry.gpsChoiceRun")}</Text> : null}
              <Button label={tx("screens:session.dayId.logItInstead")} variant="ghost" onPress={() => router.push({ pathname: "/log/session", params: { dayId: day.id } })} />
            </View>
          ) : cardio && !doneId && !isOwnDay(day) ? (
            // No GPS for this one (a row, a swim, mobility): a timer counts it, then it is logged.
            <View style={{ gap: space.sm }}>
              {intervals ? (
                <Button label={tx("intervals:entry.startPlanned")} icon={<Play size={18} color={c.onAccent} />} onPress={openIntervals} />
              ) : (
                <Button label={tx("screens:session.dayId.startTimer")} icon={<Play size={18} color={c.onAccent} />} onPress={() => router.push({ pathname: "/timer/[dayId]", params: { dayId: day.id } })} />
              )}
              <Button label={tx("screens:session.dayId.logItInstead")} variant="ghost" onPress={() => router.push({ pathname: "/log/session", params: { dayId: day.id } })} />
            </View>
          ) : cardio ? <Button label={doneId ? tx("screens:session.dayId.viewSession") : tx("screens:session.dayId.logSession")} onPress={() => (doneId ? router.push({ pathname: "/workout/[id]", params: { id: doneId } }) : router.push({ pathname: "/log/session", params: { dayId: day.id } }))} /> : <Button label={resuming ? (quick?.stretch ? tx("collections:item.resumeSession") : tx("screens:session.dayId.resumeWorkout")) : quick?.stretch ? tx("collections:item.startSession") : tx("screens:session.dayId.startWorkout")} icon={<Play size={18} color={c.onAccent} />} onPress={begin} disabled={!detail} />}
        </View>
    </View>
  );
}

/** Advanced mode, under an exercise: %1RM, the e1RM trend and failure guidance, each with its (i). */
function AdvancedLines({ e, history, today }: { e: { exerciseId: string; name: string; reps: string; targetRpe: number }; history: Parameters<typeof e1rmTrend>[0]; today: string }) {
  const unit = useUnits().weight;
  const age = useAge();
  const t = { id: e.exerciseId, name: e.name, reps: e.reps, targetRpe: e.targetRpe };
  // Under 18s get no max lifts: no % of 1RM and no e1RM, only the failure guidance.
  const pct = showsOneRepMax(age) ? pct1rmFor(t) : null;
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
      {pct !== null ? line((trend ? tx("screens:session.dayId.aboutOf1rmAbout", { pct, part1: formatWeight(Math.round((trend.kg * pct) / 100 / 2.5) * 2.5, unit, 0) }) : tx("screens:session.dayId.aboutOf1rmNone", { pct })), "pct1rm") : null}
      {pct !== null ? line(trend ? e1rmLine(trend, unit) : tx("screens:session.dayId.e1rmLogASetOf"), "e1rm") : null}
      {failure ? line(failure, "failure") : null}
    </View>
  );
}
