// Benchmark workouts: the same test each time, so a member can see progress. More is always better. Pure.
import { t } from "./i18n.ts";
import { exerciseById } from "./exercises.ts";
import type { ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { unitAmount } from "./tracking.ts";

export const BENCHMARKS = [
  { id: "bench-rounds-12", get name() { return t("plan:benchmarks.twelveMinuteRounds"); }, get how() { return t("plan:benchmarks.n5PullUpsOrRows"); }, minutes: 12 },
  { id: "bench-thruster-8", get name() { return t("plan:benchmarks.eightMinuteThrusters"); }, get how() { return t("plan:benchmarks.n6DumbbellThrusters6Burpees"); }, minutes: 8 },
  { id: "bench-row-10", get name() { return t("plan:benchmarks.tenMinuteRow"); }, get how() { return t("plan:benchmarks.asFarAsYouCan"); }, minutes: 10 },
  { id: "bench-bike-5", get name() { return t("plan:benchmarks.fiveMinuteBike"); }, get how() { return t("plan:benchmarks.asManyCaloriesAsYou"); }, minutes: 5 },
] as const;
export type BenchmarkId = (typeof BENCHMARKS)[number]["id"];

/**
 * How long one go at a benchmark lasts, in minutes, whatever its reps say (a score to beat, not an amount to do), or
 * null for any other exercise. Session lengths count it so (readRound in session-minutes.ts).
 */
export function benchmarkMinutes(id: string): number | null {
  return BENCHMARKS.find((b) => b.id === id)?.minutes ?? null;
}

/** A benchmark’s own name (“Five-minute bike”), without the “Benchmark:” the library puts before it, or null. */
export function benchmarkName(id: string): string | null {
  return BENCHMARKS.find((b) => b.id === id)?.name ?? null;
}

/** The score a first go is set at: 2,000 m on the rower, 60 calories on the bike, 6 rounds. */
function firstScore(id: string): number {
  const unit = exerciseById(id)?.unit;
  return unit === "metres" ? 2000 : unit === "calories" ? 60 : 6;
}

/**
 * What a benchmark is set at when a coach swap puts it in a plan: one go at its first score, with no rest, as a
 * benchmark day has it, never the old exercise’s sets and amount (8 shuttles of a minute are not 8 ten-minute rows).
 * Null for any other exercise.
 */
export function benchmarkPrescription(id: string): { sets: number; reps: string; restSec: number; targetRpe: number } | null {
  if (benchmarkMinutes(id) === null) return null;
  return { sets: 1, reps: String(firstScore(id)), restSec: 0, targetRpe: 8 };
}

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
      change: results.length < 2 ? null : diff === 0 ? t("plan:benchmarks.sameAsYourFirst") : (diff > 0 ? t("plan:benchmarks.sinceYourFirstUp", { unitAmount: unitAmount(Math.abs(diff), unit) }) : t("plan:benchmarks.sinceYourFirstDown", { unitAmount: unitAmount(Math.abs(diff), unit) })),
    };
  });
}

/** A benchmark as a session the logger can start, prefilled with the last score. */
export function benchmarkDay(id: BenchmarkId, last: number | null): ProgrammeDay {
  const b = BENCHMARKS.find((x) => x.id === id)!;
  const ex = exerciseById(id)!;
  const reps = last ?? firstScore(id);
  return { id, dayLabel: "Mon", title: b.name, estMinutes: b.minutes + 10, load: "high", exercises: [{ id, name: ex.name, sets: 1, reps: String(reps), targetRpe: 8, restSec: 0, isLower: false, alternatives: [] }] };
}
