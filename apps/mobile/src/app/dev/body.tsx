// Development only: Body metrics, the weekly check-in and the plan change card with sample readings, to check light,
// dark and large text before the tables are live. Open fourcore://dev/body?view=body (or today, target, add, train),
// with &age=16 for the under-18 view. view=session opens Train with workout history that gives each adaptive reason:
// bench press missed twice (a little lighter), barbell row missed once (same weight) and a heavy back day yesterday
// (one set fewer). It fills the cache on this phone for a minute and saves nothing.
import type { BodyEntry } from "@4core/core/body-metrics";
import type { LoggedSet, WorkoutEntry } from "@4core/core/programmes";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { bodyKeys } from "@/data/body";
import { historyCacheOf, trainKeys } from "@/data/train";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { Screen } from "@/ui";

const PATHS = { body: "/body", today: "/", target: "/body/target", add: "/body/add", train: "/train", session: "/train" } as const;

const sets = (kg: number, reps: number[]): LoggedSet[] => reps.map((r) => ({ weightKg: kg, reps: r, rpe: 9, done: true, setType: "working" }));
/** Bench press missed 6 reps twice running, barbell row once, then a lot of back work yesterday. */
function workouts(today: string): WorkoutEntry[] {
  const at = (back: number) => Date.parse(`${previousDay(today, back)}T18:00:00Z`);
  const entry = (back: number, exercises: WorkoutEntry["exercises"]): WorkoutEntry => ({ id: `preview-${back}`, date: previousDay(today, back), week: 1, programmeId: "preview", dayId: "preview", title: "Preview", durationMin: 60, volumeKg: 0, prs: [], exercises, startedAt: at(back) - 3_600_000, finishedAt: at(back) });
  return [
    entry(1, [{ exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: sets(50, Array(10).fill(10)) }]),
    entry(3, [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: sets(80, [5, 5, 5, 4]) }, { exerciseId: "barbell-row", name: "Barbell row", isLower: false, sets: sets(60, [7, 6, 5]) }]),
    entry(5, [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: sets(80, [6, 5, 5, 5]) }, { exerciseId: "barbell-row", name: "Barbell row", isLower: false, sets: sets(60, [8, 8, 8]) }]),
  ];
}

/** Six weeks of readings, a little down each week, as a home scale gives them. */
function sample(today: string, youth: boolean): BodyEntry[] {
  const out: BodyEntry[] = [];
  for (let back = 42; back >= 0; back -= 2) {
    const wobble = [0.4, -0.3, 0.2, -0.1, 0.5, -0.4][back % 6]!;
    const date = previousDay(today, back);
    out.push({ date, source: "manual", weightKg: Math.round((82 - ((42 - back) / 7) * 0.45 + wobble) * 10) / 10 });
    if (back % 6 === 0) out.push({ date, source: "manual", musclePct: 38 + (42 - back) / 42, ...(youth ? {} : { bodyFatPct: Math.round((22 - (42 - back) / 21) * 10) / 10, waistCm: 88 - (42 - back) / 14 }) });
  }
  return out;
}

export default function BodyPreview() {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  const profile = useProfile();
  const params = useLocalSearchParams<{ view?: keyof typeof PATHS; age?: string }>();
  const youth = params.age !== undefined && Number(params.age) < 18;

  useEffect(() => {
    if (!__DEV__ || !uid || !profile.data) return;
    const today = localDateKey();
    client.setQueryData(bodyKeys.entries(uid), sample(today, youth));
    client.setQueryData(bodyKeys.checkIns(uid), []);
    client.setQueryData(bodyKeys.changes(uid), []);
    client.setQueryData(bodyKeys.intake(uid), Array.from({ length: 14 }, (_, i) => ({ date: previousDay(today, i + 1), kcal: 2150 + (i % 3) * 60 })));
    client.setQueryData(queryKeys.profile(uid), {
      ...profile.data,
      goal: youth ? "build" : "lose",
      sex: "male",
      height_cm: 180,
      ...(youth ? { date_of_birth: `${new Date().getFullYear() - 16}-03-01`, target_weight_kg: null, target_date: null } : { target_weight_kg: 78, target_date: previousDay(today, -16 * 7) }),
    });
    if (params.view === "session") {
      const seeded = historyCacheOf(workouts(today));
      client.setQueryData(trainKeys.recent(uid), seeded.recent);
      client.setQueryData(trainKeys.history(uid), seeded.list);
      client.setQueryData(trainKeys.feedback(uid), []);
    }
    router.replace(PATHS[params.view ?? "body"]);
  }, [uid, profile.data, client, youth, params.view]);

  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
