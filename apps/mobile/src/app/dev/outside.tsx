// Development only: the rest timer and a run outside the app (Live Activities on iPhone, the ongoing notification on
// Android) with sample figures, to check them on a simulator without an account. Open fourcore://dev/outside?view=rest
// (90 s left), rest-over (ends in 5 s), run (10 minutes, about 2 km, recording), paused, or end (removes both), then go
// to the home screen or lock it. Saves nothing.
import { addFix, pauseRun, startRun, type GpsRun } from "@4core/core/gps-run";
import type { LiveWorkout } from "@4core/core/workout-session";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { endRest, endRun, showRest, syncRun } from "@/lib/outside-app";
import { Screen } from "@/ui";

type View = "rest" | "rest-over" | "run" | "paused" | "end";

function workout(now: number, leftSec: number): LiveWorkout {
  const set = (id: string, done: boolean) => ({ id, setType: "working", done, reps: 8, weightKg: 60 });
  return {
    title: "Upper A",
    exercises: [{ key: "bench", name: "Barbell bench press", sets: [set("s1", true), set("s2", false), set("s3", false), set("s4", false)] }],
    focus: { exIdx: 0, setIdx: 1 },
    rest: { afterSetId: "s1", startedAt: now - (90 - leftSec) * 1000, endsAt: now + leftSec * 1000, totalSec: 90 },
  } as unknown as LiveWorkout;
}

function run(now: number): GpsRun {
  const start = now - 10 * 60_000;
  let r = startRun({ id: "dev-run", kind: "run", unit: "km", now: start });
  for (let s = 1; s <= 600; s++) r = addFix(r, { lat: 51.5 + s * 0.00003, lng: -0.12, t: start + s * 1000, accuracy: 5, altitude: null });
  return r;
}

export default function OutsidePreview() {
  const { view = "rest" } = useLocalSearchParams<{ view?: View }>();
  useEffect(() => {
    if (!__DEV__) return;
    const now = Date.now();
    if (view === "end") {
      endRest();
      endRun();
    } else if (view === "rest" || view === "rest-over") showRest(workout(now, view === "rest" ? 90 : 5));
    else syncRun(view === "paused" ? pauseRun(run(now), now) : run(now), now, true);
  }, [view]);
  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
