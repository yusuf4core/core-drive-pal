// Keeps the live workout in step with everything outside the logger: loads it from the phone, saves it to the
// server as sets change, schedules the end-of-rest alert (and clears it when the workout ends), buzzes when rest ends
// in the app, asks "Finish this workout?" after 30 minutes without a set, and reopens the logger after the app was closed.
import { t as tx } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { restAlertBody } from "@4core/core/rest-announcements";
import { focused, isIdle, lastActivityAt, liveEntry, restRemainingSec, endRestCountdown } from "@4core/core/workout-session";
import { lateOutsideClear, nextSetLine, outsideClearDelayMs, restEndsInApp } from "@4core/core/outside-app";
import { router, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { Alert, AppState, Platform } from "react-native";
import { useProfile } from "@/data/queries";
import { useFinishWorkout, useTrainActions, useWorkoutHistory } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { getLive, loadLiveWorkout, updateLive, useLiveState } from "@/lib/live-workout";
import { offerOutsideAlerts } from "@/lib/outside-alerts";
import { cancelRestEnd, clearRestAlerts, restActivity, scheduleRestEnd } from "@/lib/rest-timer";

const SAVE_AFTER_MS = 600;
const IDLE_CHECK_MS = 30_000;

export function LiveWorkoutSync({ uid }: { uid: string }) {
  const { ready, live, finished } = useLiveState();
  const { saveLive } = useTrainActions();
  const finish = useFinishWorkout();
  const history = useWorkoutHistory();
  const profile = useProfile();
  const segments = useSegments();
  const onLogger = segments[0] === "logger";
  const onLoggerRef = useRef(onLogger);
  onLoggerRef.current = onLogger;

  useEffect(() => {
    void loadLiveWorkout(uid);
  }, [uid]);

  // Reopen straight into the logger after a close or crash, or onto the summary of a workout just finished.
  const reopened = useRef(false);
  useEffect(() => {
    if (!ready || reopened.current) return;
    reopened.current = true;
    if ((live || finished) && !onLogger) router.push("/logger");
  }, [ready, live, finished, onLogger]);

  // Server saves: the sets as they stand, a moment after the last change, queued while offline.
  const exercises = live?.exercises;
  const historyRef = useRef(history.data);
  historyRef.current = history.data;
  const dob = profile.data?.date_of_birth;
  const dobRef = useRef(dob);
  dobRef.current = dob;
  const saveRef = useRef(saveLive);
  saveRef.current = saveLive;
  // Only a change to the sets schedules a save. Nothing the save itself changes can start another one.
  useEffect(() => {
    if (!exercises) return;
    const t = setTimeout(() => {
      const w = getLive();
      if (!w) return;
      const past = (historyRef.current ?? []).filter((h) => h.id !== w.id);
      saveRef.current(liveEntry(w, past, ageOn(dobRef.current, Date.now())), { planId: w.planId, planSessionId: w.planSessionId });
    }, SAVE_AFTER_MS);
    return () => clearTimeout(t);
  }, [exercises]);

  // The end-of-rest alert for when the phone is in a pocket, and the countdown on the lock screen (lib/outside-app.ts).
  const endsAt = live?.rest?.endsAt ?? null;
  const title = live?.title ?? "";
  const launched = useRef(true);
  useEffect(() => {
    if (endsAt === null) {
      // Skipped or ended in the app: the alert still to come goes. Ended while the app is not active: it is left to
      // arrive, and goes when the app is active again (below).
      if (restEndsInApp(AppState.currentState)) void cancelRestEnd();
      // At launch on iOS, one left by a closed app goes once the start has settled (outsideClearDelayMs in core),
      // unless a rest has started by then (lateOutsideClear).
      const wait = outsideClearDelayMs(launched.current, Platform.OS);
      launched.current = false;
      if (wait <= 0) {
        restActivity.end();
        return;
      }
      const later = setTimeout(() => {
        if (lateOutsideClear(!!getLive()?.rest)) restActivity.end();
      }, wait);
      return () => clearTimeout(later);
    }
    launched.current = false;
    const w = getLive();
    const ex = w ? focused(w).exercise : undefined;
    const body = restAlertBody(ex ? { name: ex.name, exerciseId: ex.exerciseId } : null);
    void scheduleRestEnd(endsAt, body);
    if (w) restActivity.show(w);
    // The first rest timer is the moment the alert makes sense, so that is when we ask (once, whatever the answer).
    // Allowed: the alert and, on Android, the countdown in the shade go up for the rest already running.
    void offerOutsideAlerts("rest", { title: tx("screens:components.liveWorkoutSync.restAlerts"), body: tx("screens:components.liveWorkoutSync.soWeCanTellYou") }, () => {
      const current = getLive();
      const latest = current?.rest;
      if (!current || !latest) return;
      void scheduleRestEnd(latest.endsAt, body);
      restActivity.show(current);
    });
  }, [endsAt, title]);

  // The workout is over (finished, thrown away, or ended on another phone): a Rest over still in the shade or on the
  // lock screen goes with it.
  const hadLive = useRef(false);
  const hasWorkout = live !== null;
  useEffect(() => {
    if (!ready) return;
    if (hasWorkout) hadLive.current = true;
    else if (hadLive.current) {
      hadLive.current = false;
      void clearRestAlerts();
    }
  }, [ready, hasWorkout]);

  // Back in the app with no rest running: a Rest over still to come is late and no longer needed.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (restEndsInApp(state) && !getLive()?.rest) void cancelRestEnd();
    });
    return () => sub.remove();
  }, []);

  // A change of focus or exercise during a rest changes the next set outside the app too.
  const nextLine = live?.rest ? nextSetLine(live) : null;
  useEffect(() => {
    const w = getLive();
    if (w?.rest) restActivity.show(w);
  }, [nextLine]);

  // In the app, the logger shows the countdown; here the phone buzzes when it reaches zero.
  useEffect(() => {
    if (endsAt === null) return;
    const t = setTimeout(() => {
      const w = getLive();
      if (!w?.rest || restRemainingSec(w, Date.now()) > 0) return;
      if (restEndsInApp(AppState.currentState)) haptic.success();
      updateLive(endRestCountdown);
    }, Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(t);
  }, [endsAt]);

  // 30 minutes without a set: ask once per quiet spell.
  const askedFor = useRef<number | null>(null);
  const hasLive = live !== null;
  useEffect(() => {
    if (!hasLive) return;
    const check = () => {
      const w = getLive();
      if (!w || AppState.currentState !== "active" || !isIdle(w, Date.now())) return;
      const since = lastActivityAt(w);
      if (askedFor.current === since) return;
      askedFor.current = since;
      Alert.alert(tx("screens:components.liveWorkoutSync.finishThisWorkout"), tx("screens:components.liveWorkoutSync.noSetFor30Minutes"), [
        { text: tx("screens:components.liveWorkoutSync.keepGoing"), style: "cancel" },
        {
          text: tx("screens:components.liveWorkoutSync.finish"),
          onPress: () => {
            const result = finish({ auto: true });
            if (result === "finished" && !onLoggerRef.current) router.push("/logger");
          },
        },
      ], { cancelable: true });
    };
    check();
    const t = setInterval(check, IDLE_CHECK_MS);
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [hasLive, finish]);
  return null;
}
