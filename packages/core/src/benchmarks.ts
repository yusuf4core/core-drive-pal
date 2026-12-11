// Benchmark workouts: the same test each time, so a member can see progress. More is always better. Pure.
import { exerciseById } from "./exercises.ts";
import type { ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { unitAmount } from "./tracking.ts";

export const BENCHMARKS = [
  { id: "bench-rounds-12", name: "Twelve-minute rounds", how: "5 pull-ups or rows, 10 push-ups, 15 squats. As many rounds as you can in 12 minutes.", minutes: 12 },
  { id: "bench-thruster-8", name: "Eight-minute thrusters", how: "6 dumbbell thrusters, 6 burpees. As many rounds as you can in 8 minutes.", minutes: 8 },
  { id: "bench-row-10", name: "Ten-minute row", how: "As far as you can in 10 minutes.", minutes: 10 },
  { id: "bench-bike-5", name: "Five-minute bike", how: "As many calories as you can in 5 minutes.", minutes: 5 },
] as const;
export type BenchmarkId = (typeof BENCHMARKS)[number]["id"];

export type BenchmarkResult = { date: string; score: number };
export type BenchmarkCard = { id: BenchmarkId; name: string; how: string; results: BenchmarkResult[]; latest: string | null; best: string | null; change: string | null };

/** Each benchmark with its results, oldest first, and how far the latest has moved from the first. */
export function benchmarkCards(history: readonly WorkoutEntry[]): BenchmarkCard[] {
  return BENCHMARKS.map((b) => {
    const unit = exerciseById(b.id)!.unit!;
    const results = history
      .flatMap((w) => {
        const scores = w.exercises.filter((e) => e.exerciseId === b.id).flatMap((e) => e.sets).filter((s) => s.done && s.setType !== "warmup" && s.reps > 0).map((s) => s.reps);
        return scores.length ? [{ date: w.date, score: Math.max(...scores), at: w.finishedAt ?? 0 }] : [];
      })
      .sort((x, y) => x.date.localeCompare(y.date) || x.at - y.at)
      .map(({ date, score }) => ({ date, score }));
    const last = results.at(-1);
    const diff = results.length > 1 ? last!.score - results[0]!.score : 0;
    return {
      id: b.id,
      name: b.name,
      how: b.how,
      results,
      latest: last ? unitAmount(last.score, unit) : null,
      best: last ? unitAmount(Math.max(...results.map((r) => r.score)), unit) : null,
      change: results.length < 2 ? null : diff === 0 ? "Same as your first" : `${diff > 0 ? "Up" : "Down"} ${unitAmount(Math.abs(diff), unit)} since your first`,
    };
  });
}

/** A benchmark as a session the logger can start, prefilled with the last score. */
export function benchmarkDay(id: BenchmarkId, last: number | null): ProgrammeDay {
  const b = BENCHMARKS.find((x) => x.id === id)!;
  const ex = exerciseById(id)!;
  const reps = last ?? (ex.unit === "metres" ? 2000 : ex.unit === "calories" ? 60 : 6);
  return { id, dayLabel: "Mon", title: b.name, estMinutes: b.minutes + 10, load: "high", exercises: [{ id, name: ex.name, sets: 1, reps: String(reps), targetRpe: 8, restSec: 0, isLower: false, alternatives: [] }] };
}
