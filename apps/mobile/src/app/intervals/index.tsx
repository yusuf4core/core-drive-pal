// The intervals timer: set up, get ready, run, finish. Opened from + Log (Intervals timer) or a planned intervals
// session (?dayId=), behind FEATURES.cardioIntervals. All the rules are packages/core/src/intervals.ts; this screen keeps
// the clock (read from Date.now(), never counted from ticks, so it is right after the background), says each change
// once and hands the minutes to Log a session, the same path as the plain session timer. However it was opened, a
// session on a day with an intervals session planned and not yet done counts for that day (todaysIntervalsDay in core).
import { t } from "@/lib/i18n";
import {
  askToFinish, awayLine, clampSetup, countdownLeft, firstPartLine, INTERVAL_DEFAULTS, keepGoing, intervalAt, intervalCue, intervalsForDay, intervalsSummary, intervalVoiceOn, isTodaysPlanDay,
  isRunDone, observeIntervals, partsPassed, pauseIntervals, planTimeLine, positionMs, READY_SEC, resumeIntervals, skipPart, startIntervals, todaysIntervalsDay,
  type IntervalMoment, type IntervalRun, type IntervalSetup, intervalsLogParams } from "@4core/core/intervals";
import { timedSessionMinutes } from "@4core/core/own-sessions";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { IntervalsCountdown } from "@/components/intervals/IntervalsCountdown";
import { IntervalsFinish } from "@/components/intervals/IntervalsFinish";
import { IntervalsLive } from "@/components/intervals/IntervalsLive";
import { IntervalsSetup } from "@/components/intervals/IntervalsSetup";
import { useAge } from "@/data/body";
import { useActivePlan, useWeekWorkouts } from "@/data/queries";
import { useCelebrationSound } from "@/lib/celebration-sound";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { useIntervalsHint, useLastIntervals } from "@/lib/intervals-hint";
import { useWeekSetting } from "@/lib/prefs";
import { speakRunCues, useRunCues } from "@/lib/run-cues";
import type { Cue } from "@/ui/spoken-cue";

export default function IntervalsScreen() {
  if (!FEATURES.cardioIntervals) return <Redirect href="/" />;
  return <IntervalsFlow />;
}

function IntervalsFlow() {
  const { dayId } = useLocalSearchParams<{ dayId?: string }>();
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const planned = dayId ? (plan.data?.programme.days.find((d) => d.id === dayId) ?? null) : null;
  // Opened from + Log: today's planned intervals, if there is one not done yet, so it counts for the plan's day.
  const today = !dayId && plan.data ? todaysIntervalsDay(plan.data.programme, week.data ?? [], new Date(), plan.data.plan.created_at, weekSetting) : null;
  const day = planned ?? today;
  // Called today's on the finish screen only when it is: a later day's session done early is named without it.
  const dayIsToday = !!day && !!plan.data && isTodaysPlanDay(plan.data.programme, week.data ?? [], day.id, new Date(), plan.data.plan.created_at, weekSetting);
  const age = useAge();
  const [hint, hintSeen] = useIntervalsHint();
  const [lastSetup, rememberSetup] = useLastIntervals();
  const voice = intervalVoiceOn({ spokenSplits: useRunCues(), sounds: useCelebrationSound() });

  const [edited, setEdited] = useState<IntervalSetup | null>(null);
  // Fixed when Start is tapped: a plan refetch or the age loading later never changes a session that is going.
  const [started, setStarted] = useState<IntervalSetup | null>(null);
  const setup = started ?? clampSetup(edited ?? (day && intervalsForDay(day)) ?? lastSetup ?? INTERVAL_DEFAULTS, age);
  // Start opens 3, 2, 1 (READY_SEC); the session itself starts at readyAt, from the clock.
  const [readyAt, setReadyAt] = useState<number | null>(null);
  const [run, setRun] = useState<IntervalRun | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [cue, setCue] = useState<Cue | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const last = useRef<IntervalMoment | null>(null);

  const counting = readyAt !== null && run === null;
  const running = run !== null && endedAt === null;
  const paused = run?.pausedAt != null;
  // Look at the clock a few times a second while getting ready or going, and at once when the app comes back.
  useEffect(() => {
    if (!counting && (!running || paused)) return;
    const look = () => {
      const at = Date.now();
      setNow(at);
      setRun((r) => (r ? observeIntervals(r, at) : readyAt !== null && at >= readyAt ? startIntervals(readyAt) : r));
    };
    const id = setInterval(look, 250);
    const sub = AppState.addEventListener("change", (s) => s === "active" && look());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [counting, running, paused, readyAt]);

  // A tap each second of the countdown (the first came with Start).
  const left = readyAt !== null && run === null ? countdownLeft(readyAt, now) : null;
  useEffect(() => {
    if (left !== null && left > 0 && left < READY_SEC) haptic.selection();
  }, [left]);

  const moment = run ? intervalAt(setup, positionMs(run, endedAt ?? now)) : null;
  // Each change, once: a haptic, a line for the screen reader and, only with both switches on, the voice. Coming back
  // to more than one change missed also shows how many went by.
  useEffect(() => {
    if (!running || !moment) return;
    const said = intervalCue(last.current, moment, run ? intervalsSummary(setup, run, now).roundsDone : undefined);
    const passed = partsPassed(last.current, moment);
    last.current = moment;
    if (!said) return;
    setNotice(awayLine(passed, moment));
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
    rememberSetup(setup);
    const at = Date.now();
    last.current = null;
    setStarted(setup);
    setReadyAt(at + READY_SEC * 1000);
    setNow(at);
    setCue({ text: t("intervals:ready.cue"), id: at });
    haptic.selection();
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
    const resume = () => {
      const at = Date.now();
      setRun(keepGoing(question, at));
      setNow(at);
    };
    Alert.alert(t("intervals:run.finishTitle"), t("intervals:run.finishBody", { count: done }), [
      { text: t("intervals:run.keepGoing"), style: "cancel", onPress: resume },
      {
        text: t("intervals:run.finish"),
        onPress: () => {
          setEndedAt(asked);
          haptic.success();
        },
      },
      // Android: Back or a tap outside is Keep going, as the cancel button is.
    ], { cancelable: true, onDismiss: resume });
  };

  const finished = run !== null && (endedAt !== null || isRunDone(setup, run, now));
  const summary = run && finished ? intervalsSummary(setup, run, endedAt ?? now) : null;
  // The minutes as Log a session will save them (never under the shortest session logged), said before saving.
  const logged = summary ? timedSessionMinutes(summary.minutes) : null;
  const save = () => {
    if (!summary) return;
    // The same hand-over as the session timer: Log a session, with the minutes counted. With a planned day (opened from
    // it, or today's open intervals) it is that day, at the plan's own effort; with none, “Something else” titled
    // Intervals, at Hard (intervalsLogParams in core). The XP is the same as for any session of those minutes.
    router.replace({ pathname: "/log/session", params: intervalsLogParams(day ? day.id : null, summary.minutes) });
  };
  const close = () =>
    Alert.alert(t("intervals:finish.closeTitle"), t("intervals:finish.closeBody"), [
      { text: t("intervals:finish.closeKeep"), style: "cancel" },
      { text: t("intervals:finish.closeConfirm"), style: "destructive", onPress: () => router.back() },
    ], { cancelable: true });

  const going = run !== null || readyAt !== null;
  return (
    <>
      <Stack.Screen options={{ title: summary ? t("intervals:finish.title") : (day?.title ?? t("intervals:setup.title")), headerBackVisible: !going, gestureEnabled: !going }} />
      {summary ? (
        // Zones need a live heart rate, which no watch gives yet: null, so nothing is drawn.
        <IntervalsFinish summary={summary} zones={null} planTitle={day?.title ?? null} planToday={dayIsToday} logsAs={logged?.raised ? t("intervals:finish.logsAs", { minutes: logged.minutes }) : null} onSave={save} onClose={close} />
      ) : run && moment ? (
        <IntervalsLive moment={moment} paused={paused} cue={cue} notice={notice} onPause={togglePause} onSkip={skip} onFinish={finishEarly} />
      ) : left !== null ? (
        <IntervalsCountdown left={Math.max(1, left)} firstLine={firstPartLine(setup)} cue={cue} />
      ) : (
        <IntervalsSetup setup={setup} age={age} planTitle={day?.title ?? null} planNote={day ? planTimeLine(day, setup) : null} hint={hint} onHintSeen={hintSeen} onChange={setEdited} onStart={start} />
      )}
    </>
  );
}
