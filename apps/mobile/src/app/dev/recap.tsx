// Development only: the weekly recap with made-up numbers, so every state can be checked in light and dark without
// signing in. Open fourcore://dev/recap?state=full (or sparse, empty), and add &age=16 for an under 18 or &age=15 for
// no name on pictures, &strava=1 for a Strava run in the totals. fourcore://dev/wrapped takes the same for a month.
// The cards are worked out by packages/core from these rows, exactly as from a member's own.
import type { WorkoutEntry } from "@4core/core/programmes";
import { recapToday, recapWeek, weeklyRecap, type PeriodInput, type Story } from "@4core/core/recap";
import { monthRange, previousMonth, wrappedStats, wrappedStory } from "@4core/core/wrapped";
import { addDays } from "@4core/core/goal-phases";
import { emptyNutrients } from "@4core/core/foods";
import type { LogEntry } from "@4core/core/log";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useUnits, useWeekSetting } from "@/lib/prefs";
import { StoryViewer } from "@/components/recap/StoryViewer";

type State = "full" | "sparse" | "empty";

const set = (weightKg: number, reps: number) => ({ weightKg, reps, rpe: 8, done: true, setType: "working" as const });
const lift = (date: string, exerciseId: string, name: string, kg: number, reps = 6): WorkoutEntry => ({ id: `${date}-${exerciseId}`, date, week: 1, programmeId: "p", dayId: "d", title: "Upper A", durationMin: 52, volumeKg: 0, prs: [], exercises: [{ exerciseId, name, isLower: false, sets: [set(kg - 10, reps + 2), set(kg, reps), set(kg, reps)] }] });
const run = (date: string, km: number, source: "GPS" | "Strava"): WorkoutEntry => ({ id: `${date}-run-${source}`, date, week: 1, programmeId: "", dayId: "", title: "Run", durationMin: 30, volumeKg: 0, prs: [], exercises: [], cardio: { trackingType: "cardio", distanceKm: km, durationSec: km * 330, avgPaceSecKm: 330, avgHr: 0, maxHr: 0, heartRateZones: [], steps: 0, calories: 0, splits: [], route: [], source } });
const food = (date: string, time: string, name: string): LogEntry => ({ id: `${date}-${time}`, date, time, meal: "breakfast", kind: "food", name, servingLabel: "1 bowl", qty: 1, nutrients: emptyNutrients(), source: "manual", pts: 0 });

/** Rows for a period: every day for full, one day for sparse, nothing for empty. */
function rows(from: string, to: string, state: State, strava: boolean): Omit<PeriodInput, "from" | "to"> & { foods: LogEntry[] } {
  if (state === "empty") return { workouts: [], earlier: [], xp: [], cores: [], foods: [] };
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const used = state === "sparse" ? days.slice(1, 2) : days;
  const workouts: WorkoutEntry[] = used.flatMap((d, i) => (i % 7 === 0 ? [lift(d, "bench-press", "Barbell bench press", 80 + i)] : i % 7 === 2 ? [lift(d, "back-squat", "Back squat", 110 + i)] : i % 7 === 4 ? [run(d, 5.2, "GPS")] : []));
  if (strava && state === "full") workouts.push(run(used[5] ?? used[0]!, 12.4, "Strava"));
  return {
    workouts,
    earlier: [lift(addDays(from, -7), "bench-press", "Barbell bench press", 75), lift(addDays(from, -6), "back-squat", "Back squat", 105)],
    xp: used.flatMap((d, i) => [{ event_on: d, xp: 40 + (i % 3) * 15, type: "meal_logged" }]),
    cores: used.map((d, i) => ({ day: d, energy_pct: 100, performance_pct: i % 2 ? 100 : 60, hydration_pct: i % 3 ? 100 : 70, recovery_pct: i % 4 ? 100 : 50 })),
    foods: used.flatMap((d, i) => [food(d, i % 5 ? "07:20" : "08:30", i % 4 ? "Porridge oats" : "Greek yoghurt")]),
  };
}

export function StoryPreview({ kind }: { kind: "week" | "month" }) {
  const params = useLocalSearchParams<{ state?: State; age?: string; strava?: string }>();
  const units = useUnits();
  const setting = useWeekSetting();
  if (!__DEV__) return <Redirect href="/" />;
  const state: State = params.state === "sparse" || params.state === "empty" ? params.state : "full";
  const age = Number(params.age) || 30;
  const strava = params.strava === "1";
  const who = { firstName: "Jake Smith", age, units };
  const today = recapToday(Date.now());
  let story: Story;
  if (kind === "week") {
    const { from, to } = recapWeek(today, setting);
    story = weeklyRecap({ ...rows(from, to, state, strava), from, to, who, streakDays: state === "empty" ? 0 : state === "sparse" ? 1 : 23, plannedDays: 4 });
  } else {
    const month = previousMonth(today);
    const { from, to } = monthRange(month);
    story = wrappedStory(wrappedStats({ ...rows(from, to, state, strava), month }), who);
  }
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <StoryViewer story={story} kind={kind} strava={strava} onClose={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
    </>
  );
}

export default function RecapPreview() {
  return <StoryPreview kind="week" />;
}
