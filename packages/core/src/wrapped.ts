import type { LogEntry } from "./log";
import type { WorkoutEntry } from "./programmes";
import type { CoreId } from "./cores";
import type { StreakDayStatus } from "./game";
import { canonicalExerciseId, exerciseById, exerciseLoadLabel, MUSCLE_LABELS } from "./exercises";
import { seedTwelveWeekHistory } from "./training-history";
import { emptyNutrients } from "./foods";

export type StoryCard = { firstName: string; title: string; value: string; detail: string; dateLabel: string };
export type WrappedInput = { month: string; log: LogEntry[]; workouts: WorkoutEntry[]; calendar: Record<string, StreakDayStatus>; coreHistory: Record<string, CoreId[]> };
export function previousMonth(now = new Date()): string { const d = new Date(now.getFullYear(), now.getMonth()-1, 1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; }
export function computeWrapped(input: WrappedInput) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)) throw new Error("Choose a valid month");
  const workouts = input.workouts.filter(w => w.date.startsWith(`${input.month}-`));
  const foods = input.log.filter(l => l.date.startsWith(`${input.month}-`) && l.kind === "food");
  let volumeKg = 0, distanceKm = 0, bestLift: { name: string; load: string; weight: number; reps: number } | null = null;
  const muscles: Record<string, number> = {}, foodCounts: Record<string, number> = {};
  for (const w of workouts) {
    distanceKm += w.cardio?.distanceKm ?? 0;
    for (const ex of w.exercises) {
      const meta = exerciseById(canonicalExerciseId(ex.exerciseId, ex.name));
      const sets = ex.sets.filter(st => st.done && st.setType !== "warmup");
      for (const muscle of meta?.primaryMuscles ?? []) muscles[MUSCLE_LABELS[muscle]] = (muscles[MUSCLE_LABELS[muscle]] ?? 0) + sets.length;
      for (const st of sets) {
        if (!/assisted/i.test(ex.name)) volumeKg += st.weightKg * st.reps;
        if (st.weightKg > 0 && st.reps > 0 && !/assisted/i.test(ex.name) && (!bestLift || st.weightKg > bestLift.weight)) bestLift = { name: ex.name, load: exerciseLoadLabel(st.weightKg, ex.exerciseId, ex.name), weight: st.weightKg, reps: st.reps };
      }
    }
  }
  for (const food of foods) foodCounts[food.name] = (foodCounts[food.name] ?? 0) + food.qty;
  const [year = 2026, month = 1] = input.month.split("-").map(Number), days = new Date(year, month, 0).getDate();
  let longestStreak = 0, streak = 0, coresClosed = 0, hydrationDays = 0, earlyDays = 0;
  for (let day = 1; day <= days; day++) {
    const key = `${input.month}-${String(day).padStart(2,"0")}`, status = input.calendar[key];
    if (status === "secured" || status === "perfect") streak++; else if (status !== "frozen") streak = 0;
    longestStreak = Math.max(longestStreak, streak);
    const cores = new Set(input.coreHistory[key] ?? []); coresClosed += cores.size;
    if (cores.has("hydration")) hydrationDays++;
    const firstFood = foods.filter(f => f.date === key).sort((a,b) => a.time.localeCompare(b.time))[0];
    if (firstFood && firstFood.time < "08:00") earlyDays++;
  }
  const mostMuscle = Object.entries(muscles).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "Still to come";
  const topFood = Object.entries(foodCounts).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "Not logged yet";
  const personality = earlyDays >= days * .6 ? "The Early Riser" : hydrationDays >= days * .7 ? "The Hydration Hero" : "The Consistent One";
  return { month: input.month, sessions: workouts.length, volumeKg: Math.round(volumeKg), distanceKm: Math.round(distanceKm*100)/100, mostMuscle, bestLift, longestStreak, coresClosed, topFood, personality };
}

export function wrappedCards(stats: ReturnType<typeof computeWrapped>, firstName: string): StoryCard[] {
  const dateLabel = new Date(`${stats.month}-01T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const card = (title: string, value: string, detail: string): StoryCard => ({ firstName, title, value, detail, dateLabel });
  return [card("Your sessions", String(stats.sessions), "Every session was a little vote for you."), card("You moved", stats.volumeKg ? `${(stats.volumeKg/1000).toFixed(1)} t` : `${stats.distanceKm} km`, stats.volumeKg ? `Like lifting ${Math.round(stats.volumeKg/20).toLocaleString("en-GB")} packed 20 kg suitcases. Plus ${stats.distanceKm} km covered.` : `About ${(stats.distanceKm/5).toFixed(1)} five-kilometre park loops.`), card("Your favourite muscle", stats.mostMuscle, "The group you trained most this month."), card("Your best lift", stats.bestLift?.load ?? "Next month", stats.bestLift ? `${stats.bestLift.name} · ${stats.bestLift.reps} reps` : "Your first logged lift will appear here."), card("Your longest streak", `${stats.longestStreak} days`, "One day at a time. Freezes keep the chain intact."), card("4 Cores closed", String(stats.coresClosed), "Energy, Performance, Hydration and Recovery."), card("Your go-to food", stats.topFood, "The food you logged most often."), card("Your 4Core personality", stats.personality, "Your habits made this month yours.")];
}

export function demoNovemberWrapped(): WrappedInput {
  const workouts = seedTwelveWeekHistory(new Date("2026-12-16T12:00:00Z")).filter(w => w.date.startsWith("2026-11"));
  const log: LogEntry[] = [], calendar: Record<string, StreakDayStatus> = {}, coreHistory: Record<string, CoreId[]> = {};
  for (let day=1; day<=30; day++) { const date = `2026-11-${String(day).padStart(2,"0")}`; calendar[date] = day===12 ? "frozen" : "secured"; coreHistory[date] = day%4===0 ? ["performance","hydration"] : ["energy","performance","hydration","recovery"]; log.push({ id: `nov-breakfast-${day}`, date, time:"06:40", meal:"breakfast", kind:"food", name: day%5===0 ? "Greek yoghurt" : "Porridge oats", servingLabel:"1 bowl", qty:1, nutrients:{...emptyNutrients(),kcal:320,protein:22,carbs:40,fat:8}, source:"recipe",pts:0 }); }
  return { month:"2026-11",workouts,log,calendar,coreHistory };
}