import { formatGpsDistance, gpsKind } from "@4core/core/gps-run";
import { router, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { useFinishRun } from "@/data/run";
import { endGpsSession, loadGpsSession, useGpsSession } from "@/lib/gps-recorder";

/**
 * Loads the GPS session kept on the phone. One still recording (the app was in the background) reopens its screen.
 * One found after the app was closed is paused where it stopped, and the member chooses: resume, save or discard.
 */
export function GpsSessionSync({ uid }: { uid: string }) {
  const { ready, run, recovered } = useGpsSession();
  const finishRun = useFinishRun();
  const segments = useSegments();
  const onRunScreen = segments[0] === "run";
  // Until the sign-in guard has moved off (auth), a push here would be replaced by its redirect.
  const settled = segments.length > 0 && segments[0] !== "(auth)";
  const asked = useRef<string | null>(null);

  useEffect(() => {
    void loadGpsSession(uid);
  }, [uid]);

  useEffect(() => {
    if (!ready || !settled || !run || onRunScreen || asked.current === run.id) return;
    asked.current = run.id;
    if (!recovered) {
      router.push("/run");
      return;
    }
    const what = gpsKind(run.kind).label.toLowerCase();
    Alert.alert(`Unfinished ${what}`, `4Core was closed during your ${formatGpsDistance(run.distanceM, run.unit)} ${run.unit} ${what}. Resume it, or save what was recorded.`, [
      {
        text: "Discard",
        style: "destructive",
        onPress: () => Alert.alert(`Discard this ${what}?`, "It can’t be brought back.", [
          { text: "Keep it", style: "cancel", onPress: () => { asked.current = null; } },
          { text: "Discard", style: "destructive", onPress: () => void endGpsSession(null) },
        ]),
      },
      { text: "Save", onPress: () => void finishRun(run).then((r) => (r === "finished" ? router.push("/run") : Alert.alert("Too short to save", "Sessions under a minute or 100 m are not kept."))) },
      { text: "Resume", style: "cancel", onPress: () => router.push("/run") },
    ]);
  }, [ready, settled, run, recovered, onRunScreen, finishRun]);

  return null;
}
