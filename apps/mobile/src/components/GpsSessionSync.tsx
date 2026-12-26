import { t } from "@/lib/i18n";
import { formatGpsDistance, gpsKind } from "@4core/core/gps-run";
import { router, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { useFinishRun } from "@/data/run";
import { endGpsSession, getGpsRun, loadGpsSession, pauseGpsSession, useGpsSession } from "@/lib/gps-recorder";
import { onRunNotificationPause } from "@/lib/outside-app";
import { useCoachPauseWhileRunning } from "@/lib/coach-pause";

/**
 * Loads the GPS session kept on the phone. One still recording (the app was in the background) reopens its screen.
 * One found after the app was closed is paused where it stopped, and the member chooses: resume, save or discard.
 */
export function GpsSessionSync({ uid }: { uid: string }) {
  const { ready, run, recovered, uid: owner } = useGpsSession();
  const finishRun = useFinishRun();
  const segments = useSegments();
  const onRunScreen = segments[0] === "run";
  // Until the sign-in guard has moved off (auth), a push here would be replaced by its redirect.
  const settled = segments.length > 0 && segments[0] !== "(auth)";
  const asked = useRef<string | null>(null);
  // No coach pushes while a session records (the server cannot see it).
  useCoachPauseWhileRunning(ready, run?.id ?? null);

  useEffect(() => {
    void loadGpsSession(uid);
  }, [uid]);

  // Pause from the Android notification: the same pause as the run screen's button, with or without 4Core in front.
  useEffect(
    () =>
      onRunNotificationPause(() => {
        const r = getGpsRun();
        if (r && r.status !== "paused") void pauseGpsSession();
      }),
    [],
  );

  useEffect(() => {
    // Only the member's own: another member's session is dropped by loadGpsSession, and never opened meanwhile.
    if (!ready || !settled || !run || owner !== uid || onRunScreen || asked.current === run.id) return;
    asked.current = run.id;
    if (!recovered) {
      router.push("/run");
      return;
    }
    const what = gpsKind(run.kind).label.toLowerCase();
    // Not cancelable on Android on purpose: a recovered session needs a choice (Discard, Save or Resume), so Back does
    // not close it. Discard's own check can be closed with Back, as Keep it.
    Alert.alert(t("screens:components.gpsSessionSync.unfinished", { what }), t("screens:components.gpsSessionSync.n4coreWasClosedDuringYour", { gpsDistance: formatGpsDistance(run.distanceM, run.unit), unit: run.unit, what }), [
      {
        text: t("screens:components.gpsSessionSync.discard"),
        style: "destructive",
        onPress: () => Alert.alert(t("screens:components.gpsSessionSync.discardThis", { what }), t("screens:components.gpsSessionSync.itCanTBeBrought"), [
          { text: t("screens:components.gpsSessionSync.keepIt"), style: "cancel", onPress: () => { asked.current = null; } },
          { text: t("screens:components.gpsSessionSync.discard"), style: "destructive", onPress: () => void endGpsSession(null) },
        ], { cancelable: true, onDismiss: () => { asked.current = null; } }),
      },
      { text: t("screens:components.gpsSessionSync.save"), onPress: () => void finishRun(run).then((r) => (r === "finished" ? router.push("/run") : Alert.alert(t("screens:components.gpsSessionSync.tooShortToSave"), t("screens:components.gpsSessionSync.sessionsUnderAMinuteOr")))) },
      { text: t("screens:components.gpsSessionSync.resume"), style: "cancel", onPress: () => router.push("/run") },
    ]);
  }, [ready, settled, run, recovered, owner, uid, onRunScreen, finishRun]);

  return null;
}
