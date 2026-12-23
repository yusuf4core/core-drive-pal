// The intervals timer: set up, run, finish. Opened from + Log (Intervals timer) or a planned intervals session
// (?dayId=), behind FEATURES.cardioIntervals. All the rules are packages/core/src/intervals.ts; this screen keeps the
// clock (read from Date.now(), never counted from ticks, so it is right after the background), says each change once
// and hands the minutes to Log a session, the same path as the plain session timer.
import { t } from "@/lib/i18n";
import {
  askToFinish, clampSetup, INTERVAL_DEFAULTS, keepGoing, intervalAt, intervalCue, intervalsForDay, intervalsSummary, intervalVoiceOn, isRunDone, observeIntervals,
  pauseIntervals, positionMs, resumeIntervals, skipPart, startIntervals, type IntervalMoment, type IntervalRun, type IntervalSetup,
} from "@4core/core/intervals";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { IntervalsFinish } from "@/components/intervals/IntervalsFinish";
import { IntervalsLive } from "@/components/intervals/IntervalsLive";
import { IntervalsSetup } from "@/components/intervals/IntervalsSetup";
import { useAge } from "@/data/body";
import { useActivePlan } from "@/data/queries";
import { useCelebrationSound } from "@/lib/celebration-sound";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { useIntervalsHint } from "@/lib/intervals-hint";
import { speakRunCues, useRunCues } from "@/lib/run-cues";
import type { Cue } from "@/ui/spoken-cue";

export default function IntervalsScreen() {
  if (!FEATURES.cardioIntervals) return <Redirect href="/" />;
  return <IntervalsFlow />;
}

function IntervalsFlow() {
  const { dayId } = useLocalSearchParams<{ dayId?: string }>();
  const plan = useActivePlan();
  const day = dayId ? (plan.data?.programme.days.find((d) => d.id === dayId) ?? null) : null;
  const age = useAge();
  const [hint, hintSeen] = useIntervalsHint();
  const voice = intervalVoiceOn({ spokenSplits: useRunCues(), sounds: useCelebrationSound() });

  const [edited, setEdited] = useState<IntervalSetup | null>(null);
  // Fixed when Start is tapped: a plan refetch or the age loading later never changes a session that is going.
  const [started, setStarted] = useState<IntervalSetup | null>(null);
  const setup = started ?? clampSetup(edited ?? (day && intervalsForDay(day)) ?? INTERVAL_DEFAULTS, age);
  const [run, setRun] = useState<IntervalRun | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [cue, setCue] = useState<Cue | null>(null);
  const last = useRef<IntervalMoment | null>(null);

  const running = run !== null && endedAt === null;
  const paused = run?.pausedAt != null;
  // Look at the clock a few times a second while going, and at once when the app comes back to the front.
  useEffect(() => {
    if (!running || paused) return;
    const look = () => {
      const at = Date.now();
      setNow(at);
      setRun((r) => (r ? observeIntervals(r, at) : r));
    };
    const id = setInterval(look, 250);
    const sub = AppState.addEventListener("change", (s) => s === "active" && look());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [running, paused]);

  const moment = run ? intervalAt(setup, positionMs(run, endedAt ?? now)) : null;
  // Each change, once: a haptic, a line for the screen reader and, only with both switches on, the voice.
  useEffect(() => {
    if (!running || !moment) return;
    const said = intervalCue(last.current, moment, run ? intervalsSummary(setup, run, now).roundsDone : undefined);
    last.current = moment;
    if (!said) return;
    if (said.kind === "done") haptic.success();
    else haptic.change();
    setCue({ text: said.text, id: Date.now() });
    if (voice) speakRunCues([said.text]);
    if (said.kind === "done" && run) {
      const at = Date.now();
      setRun(observeIntervals(run, at));
      setEndedAt(at);
    }
  });

  const start = () => {
    hintSeen();
    const at = Date.now();
    last.current = null;
    setStarted(setup);
    setRun(startIntervals(at));
    setNow(at);
  };
  const togglePause = () => {
    haptic.selection();
    const at = Date.now();
    setRun((r) => (r ? (r.pausedAt === null ? pauseIntervals(r, at) : resumeIntervals(r, at)) : r));
    setNow(at);
  };
  const skip = () => {
    const at = Date.now();
    setRun((r) => (r ? skipPart(r, setup, at) : r));
    setNow(at);
  };
  const finishEarly = () => {
    if (!run) return;
    // Paused at the tap (askToFinish in core): the time the question is open is never counted, and Finish ends it there.
    const asked = Date.now();
    const question = askToFinish(run, asked);
    setRun(question.run);
    setNow(asked);
    const done = intervalsSummary(setup, question.run, asked).roundsDone;
    Alert.alert(t("intervals:run.finishTitle"), t("intervals:run.finishBody", { count: done }), [
      {
        text: t("intervals:run.keepGoing"),
        style: "cancel",
        onPress: () => {
          const at = Date.now();
          setRun(keepGoing(question, at));
          setNow(at);
        },
      },
      {
        text: t("intervals:run.finish"),
        onPress: () => {
          setEndedAt(asked);
          haptic.success();
        },
      },
    ]);
  };

  const finished = run !== null && (endedAt !== null || isRunDone(setup, run, now));
  const summary = run && finished ? intervalsSummary(setup, run, endedAt ?? now) : null;
  const save = () => {
    if (!summary) return;
    // The same hand-over as the session timer: Log a session, with the minutes counted and the planned day if any. It
    // starts at Hard and, with no planned day, as “Something else” titled Intervals (sessionPrefill in core). The XP is
    // the same as for any session of those minutes.
    router.replace({ pathname: "/log/session", params: { ...(day ? { dayId: day.id } : { kind: "other", title: "intervals" }), effort: "hard", minutes: String(summary.minutes) } });
  };
  const close = () =>
    Alert.alert(t("intervals:finish.closeTitle"), t("intervals:finish.closeBody"), [
      { text: t("intervals:finish.closeKeep"), style: "cancel" },
      { text: t("intervals:finish.closeConfirm"), style: "destructive", onPress: () => router.back() },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: summary ? t("intervals:finish.title") : (day?.title ?? t("intervals:setup.title")), headerBackVisible: !run, gestureEnabled: !run }} />
      {summary ? (
        // Zones need a live heart rate, which no watch gives yet: null, so nothing is drawn.
        <IntervalsFinish summary={summary} zones={null} onSave={save} onClose={close} />
      ) : run && moment ? (
        <IntervalsLive moment={moment} paused={paused} cue={cue} onPause={togglePause} onSkip={skip} onFinish={finishEarly} />
      ) : (
        <IntervalsSetup setup={setup} age={age} planTitle={day?.title ?? null} hint={hint} onHintSeen={hintSeen} onChange={setEdited} onStart={start} />
      )}
    </>
  );
}
