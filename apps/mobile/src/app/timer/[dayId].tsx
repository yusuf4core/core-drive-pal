import { t as tx } from "@/lib/i18n";
import { pauseTimer, resumeTimer, startTimer, timerMinutes, timerSeconds, timerShare, type SessionTimer } from "@4core/core/session-timer";
import { formatClock, targetHint, targetText } from "@4core/core/workout-session";
import { restDurationWords } from "@4core/core/rest-announcements";
import { useKeepAwake } from "expo-keep-awake";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Pause, Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HexRing } from "@/components/HexRing";
import { useActivePlan } from "@/data/queries";
import { useTrainingView } from "@/lib/advanced-mode";
import { haptic } from "@/lib/haptics";
import { Button, Card, EmptyState, space, Text, useColours } from "@/ui";

/** A timer for a planned cardio session with no GPS: a row, a swim, a mobility flow. Finish logs it. */
export default function SessionTimerScreen() {
  useKeepAwake();
  const c = useColours();
  const view = useTrainingView();
  const insets = useSafeAreaInsets();
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  const day = useActivePlan().data?.programme.days.find((d) => d.id === dayId) ?? null;
  const [timer, setTimer] = useState<SessionTimer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!timer || timer.pausedAt !== null) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [timer]);

  if (!day) return <EmptyState title={tx("screens:timer.dayId.sessionNotFound")} body={tx("screens:timer.dayId.itMayHaveChangedWith")} action={{ label: tx("screens:timer.dayId.back"), onPress: () => router.back() }} />;
  const seconds = timer ? timerSeconds(timer, now) : 0;
  const paused = timer !== null && timer.pausedAt !== null;
  const finish = () =>
    Alert.alert(tx("screens:timer.dayId.finishSession"), tx("screens:timer.dayId.minYouCanCheckIt", { timerMinutes: timerMinutes(seconds) }), [
      { text: tx("screens:timer.dayId.keepGoing"), style: "cancel" },
      { text: tx("screens:timer.dayId.finish"), onPress: () => router.replace({ pathname: "/log/session", params: { dayId: day.id, minutes: String(timerMinutes(seconds)) } }) },
    ], { cancelable: true });
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.lg }}>
      <Stack.Screen options={{ title: day.title }} />
      <Card style={{ gap: space.xs }}>
        {day.exercises.map((e, i) => (
          <Text key={i} variant="bodyStrong">{e.name} · {targetText(e.reps, e.id, e.name)}{targetHint(e, view) ? ` · ${targetHint(e, view)}` : ""}</Text>
        ))}
      </Card>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.md }}>
        {/* A clock, read in words when focused. Never a live region: that would read it out every second. */}
        <View accessible accessibilityRole="timer" accessibilityLabel={tx("screens:timer.dayId.elapsedOfAbout", { elapsed: restDurationWords(seconds), count: day.estMinutes })}>
          <HexRing
            colour={c.core.performance}
            value={timerShare(seconds, day.estMinutes)}
            size={240}
            stroke={14}
            lines={[{ text: formatClock(seconds), variant: "display" }, { text: tx("screens:timer.dayId.ofAboutMin", { estMinutes: day.estMinutes }), variant: "caption", tone: "muted" }]}
          />
        </View>
        {paused ? <Text tone="muted">{tx("screens:timer.dayId.paused")}</Text> : null}
      </View>
      {timer ? (
        <View style={{ gap: space.sm }}>
          <Button
            label={paused ? tx("screens:timer.dayId.resume") : tx("screens:timer.dayId.pause")}
            variant="secondary"
            icon={paused ? <Play size={18} color={c.text} /> : <Pause size={18} color={c.text} />}
            onPress={() => {
              haptic.selection();
              setTimer((t) => (t ? (t.pausedAt === null ? pauseTimer(t, Date.now()) : resumeTimer(t, Date.now())) : t));
              setNow(Date.now());
            }}
          />
          <Button label={tx("screens:timer.dayId.finish")} onPress={finish} />
        </View>
      ) : (
        <Button
          label={tx("screens:timer.dayId.start")}
          icon={<Play size={18} color={c.onAccent} />}
          onPress={() => {
            haptic.success();
            const t = Date.now();
            setTimer(startTimer(t));
            setNow(t);
          }}
        />
      )}
    </View>
  );
}
