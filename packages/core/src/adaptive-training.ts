// Adaptive training: the plan moves with what was actually logged. Pure. Every change says why.
//
// - Loads: up when the targets were hit with reps to spare (double progression in workout-session.ts), held after
//   one session that missed the bottom of the range, and one step lighter after two in a row.
// - Lighter sessions: a lighter week after 2 hard weeks running (“How did that feel?”), lighter today when Recovery
//   is low or after 10 or more days off, and one set fewer for a muscle the muscle map says did a lot in 2 days.
// - Big changes (fewer training days) are only ever suggested: nothing changes until the member taps Apply.
import { t } from "./i18n.ts";
import { dayNumber } from "./days.ts";
import { canonicalExerciseId, exerciseById, type MuscleZone } from "./exercises.ts";
import type { LoggedSet, WorkoutEntry } from "./programmes.ts";
import type { SessionFeedback } from "./session-feedback.ts";

// ---------------------------------------------------------------- Missed reps

/**
 * How many of the most recent sessions of an exercise in a row missed the bottom of the rep range on a working set.
 * 0 when the last one did not.
 */
export function missedStreak(history: readonly WorkoutEntry[], exerciseId: string, bottom: number): number {
  const sorted = [...history].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || b.date.localeCompare(a.date));
  let streak = 0;
  for (const w of sorted) {
    const sets = w.exercises.filter((e) => canonicalExerciseId(e.exerciseId, e.name) === exerciseId).flatMap((e) => e.sets).filter((s: LoggedSet) => s.done && s.setType !== "warmup");
    if (!sets.length) continue;
    if (sets.some((s) => s.reps < bottom)) streak++;
    else break;
  }
  return streak;
}

/** After this many missed sessions in a row the weight comes down a step. */
export const REDUCE_AFTER_MISSES = 2;
/** A reduction is a step or 5% of the weight, whichever is more. */
export const REDUCE_SHARE = 0.05;

// ---------------------------------------------------------------- Lighter sessions

export type Lighter = { kind: "week" | "today"; share: number; reason: string };

/** Recovery under this today, or on average over the last 3 days, makes the session lighter. */
export const LOW_RECOVERY = 40;
/** Days without a workout before the first one back is lighter. */
export const BREAK_DAYS = 10;
/** How much lighter: weights times this. */
export const LIGHTER_SHARE = 0.9;
/** A week is hard when at least this share of its sessions felt hard, with at least 2 answers. */
const HARD_WEEK_SHARE = 0.5;

const weekIndex = (date: string, today: string) => {
  const d = dayNumber(date);
  const now = dayNumber(today);
  const monday = now - ((now + 3) % 7);
  return d >= monday ? 0 : Math.floor((monday - 1 - d) / 7) + 1;
};

export type LighterInput = {
  today: string;
  /** All session feedback, any order. */
  feedback: readonly SessionFeedback[];
  /** Recovery core %, by date (0 to 100). Days without a reading are left out. */
  recovery: ReadonlyArray<{ date: string; pct: number }>;
  /** Finished workouts. */
  history: readonly WorkoutEntry[];
};

/** Whether today’s session should be lighter, and why. A planned deload week is handled on its own. */
export function lighterSession(i: LighterInput): Lighter | null {
  // Two hard weeks running: the last two full weeks, each with at least half its answers “hard”.
  const hard = [1, 2].map((w) => {
    const answers = i.feedback.filter((f) => weekIndex(f.date, i.today) === w);
    return answers.length >= 2 && answers.filter((f) => f.feeling === "hard").length / answers.length >= HARD_WEEK_SHARE;
  });
  if (hard.every(Boolean)) return { kind: "week", share: LIGHTER_SHARE, reason: t("plan:adaptive.lighterWeekHard") };

  const now = dayNumber(i.today);
  const todays = i.recovery.find((r) => r.date === i.today);
  const recent = i.recovery.filter((r) => { const d = dayNumber(r.date); return d <= now && d > now - 3; });
  const avg = recent.length >= 2 ? recent.reduce((a, r) => a + r.pct, 0) / recent.length : null;
  if ((todays && todays.pct < LOW_RECOVERY) || (avg !== null && avg < LOW_RECOVERY)) return { kind: "today", share: LIGHTER_SHARE, reason: t("plan:adaptive.lighterRecovery") };

  const last = i.history.filter((w) => w.exercises.length > 0).reduce((m, w) => Math.max(m, dayNumber(w.date)), -Infinity);
  if (Number.isFinite(last) && now - last >= BREAK_DAYS) return { kind: "today", share: LIGHTER_SHARE, reason: t("plan:adaptive.lighterBreak", { days: now - last }) };
  return null;
}

// ---------------------------------------------------------------- Muscle map

/** Working sets with a muscle as a main mover, in the 2 days before today. */
export function recentMuscleSets(history: readonly WorkoutEntry[], today: string): Map<MuscleZone, number> {
  const now = dayNumber(today);
  const out = new Map<MuscleZone, number>();
  for (const w of history) {
    const d = dayNumber(w.date);
    if (!(d < now && d >= now - 2)) continue;
    for (const e of w.exercises) {
      const zones = exerciseById(canonicalExerciseId(e.exerciseId, e.name))?.primaryMuscles ?? [];
      const sets = e.sets.filter((s) => s.done && s.setType !== "warmup").length;
      for (const z of zones) out.set(z, (out.get(z) ?? 0) + sets);
    }
  }
  return out;
}

/** A muscle with this many sets in the last 2 days does one set fewer today. */
export const BUSY_MUSCLE_SETS = 10;

/** One set fewer, never under 2, when an exercise’s main muscle did a lot in the last 2 days. Null otherwise. */
export function muscleMapTrim(exerciseId: string, sets: number, recent: ReadonlyMap<MuscleZone, number>): { sets: number; reason: string } | null {
  const zones = exerciseById(exerciseId)?.primaryMuscles ?? [];
  const busy = zones.find((z) => (recent.get(z) ?? 0) >= BUSY_MUSCLE_SETS);
  if (!busy || sets <= 2) return null;
  return { sets: sets - 1, reason: t("plan:adaptive.muscleBusy") };
}

// ---------------------------------------------------------------- Big changes

export type BigChange = { kind: "fewer-days"; from: number; to: number; reason: string };

/** Weeks looked at before suggesting fewer days. */
export const FEWER_DAYS_WEEKS = 3;

/**
 * Fewer training days, when each of the last 3 full weeks was at least one session short of the plan. Only a
 * suggestion: the member taps Apply or Not now. Never under 2 days.
 *
 * Only weeks the member could have trained on this plan count: `since` is the day the plan was made (null when not
 * known), and every week looked at must start on or after it. A member who joined today, or part way through those
 * weeks, gets no suggestion. Nothing logged at all gets none either: the app cannot tell a break from training it
 * did not see.
 */
export function bigChange(i: { today: string; planDays: number; history: readonly WorkoutEntry[]; /** The day this plan was made (YYYY-MM-DD). */ since: string | null; /** Weeks already answered with Not now (their Monday). */ dismissed?: readonly string[]; /** The training days the member chose, when known. A plan with a cardio day added has more days than this, and Apply sets this number, so a suggestion is only made when it is fewer. */ trainingDays?: number }): BigChange | null {
  if (i.planDays <= 2) return null;
  const now = dayNumber(i.today);
  const thisMonday = now - ((now + 3) % 7);
  const firstLookedAt = thisMonday - 7 * FEWER_DAYS_WEEKS;
  // Unknown or unreadable start: no suggestion.
  const since = i.since ? dayNumber(i.since) : Number.NaN;
  if (!Number.isFinite(since) || since > firstLookedAt) return null;
  const done = Array.from({ length: FEWER_DAYS_WEEKS }, (_, w) => new Set(i.history.filter((x) => weekIndex(x.date, i.today) === w + 1).map((x) => x.date)).size);
  if (!done.every((n) => n <= i.planDays - 1)) return null;
  const total = done.reduce((a, n) => a + n, 0);
  if (total === 0) return null;
  const average = Math.round(total / done.length);
  const to = Math.max(2, average);
  if (to >= i.planDays) return null;
  if (i.trainingDays !== undefined && i.trainingDays > 0 && to >= i.trainingDays) return null;
  const monday = new Date(thisMonday * 86_400_000).toISOString().slice(0, 10);
  if (i.dismissed?.includes(monday)) return null;
  // “About n days” only when n is what they did. Under 2 a week, the words say fewer than planned instead.
  const reason = average === to
    ? t("plan:adaptive.fewerDays", { count: to, planned: i.planDays })
    : t("plan:adaptive.fewerDaysFewer", { count: to, planned: i.planDays });
  return { kind: "fewer-days", from: i.planDays, to, reason };
}
