// First weights for a lift the member has never done, estimated from a related lift they have. Only pairs with a
// well-known strength ratio are used; anything else is left for the member to pick. Pure.
import { t } from "./i18n.ts";
import { est1RM, MAX_REPS_FOR_1RM, type LoggedSet, type WorkoutEntry } from "./programmes.ts";

/** How a source lift's one-rep max relates to the target's: target 1RM is about source 1RM × ratio. */
type Link = { from: string; ratio: number };

/** Short names for the lifts estimates come from: "Estimated from your squat". */
export const SOURCE_LABELS: Record<string, string> = {
  "back-squat": "squat",
  get "front-squat"() { return t("train:liftEstimates.frontSquat"); },
  get "box-squat"() { return t("train:liftEstimates.boxSquat"); },
  "conv-deadlift": "deadlift",
  get "sumo-deadlift"() { return t("train:liftEstimates.sumoDeadlift"); },
  get "trap-bar-deadlift"() { return t("train:liftEstimates.trapBarDeadlift"); },
  get rdl() { return t("train:liftEstimates.romanianDeadlift"); },
  get "bench-press"() { return t("train:liftEstimates.benchPress"); },
  get "incline-bb-press"() { return t("train:liftEstimates.inclinePress"); },
  get "close-grip-bench"() { return t("train:liftEstimates.closeGripBench"); },
  get ohp() { return t("train:liftEstimates.overheadPress"); },
  get "push-press"() { return t("train:liftEstimates.pushPress"); },
  get "barbell-row"() { return t("train:liftEstimates.barbellRow"); },
  get "pendlay-row"() { return t("train:liftEstimates.pendlayRow"); },
};

// Conservative ratios from common strength standards. Dumbbell targets are per dumbbell.
const LINKS: Record<string, Link[]> = {
  "conv-deadlift": [{ from: "sumo-deadlift", ratio: 1 }, { from: "trap-bar-deadlift", ratio: 0.9 }, { from: "back-squat", ratio: 1.15 }],
  "sumo-deadlift": [{ from: "conv-deadlift", ratio: 1 }, { from: "back-squat", ratio: 1.15 }],
  "trap-bar-deadlift": [{ from: "conv-deadlift", ratio: 1.05 }, { from: "back-squat", ratio: 1.2 }],
  "back-squat": [{ from: "front-squat", ratio: 1.2 }, { from: "box-squat", ratio: 1 }, { from: "conv-deadlift", ratio: 0.8 }],
  "front-squat": [{ from: "back-squat", ratio: 0.8 }],
  "box-squat": [{ from: "back-squat", ratio: 0.95 }],
  rdl: [{ from: "conv-deadlift", ratio: 0.7 }, { from: "back-squat", ratio: 0.75 }],
  "hip-thrust": [{ from: "back-squat", ratio: 1 }, { from: "conv-deadlift", ratio: 0.85 }],
  "bench-press": [{ from: "close-grip-bench", ratio: 1.1 }, { from: "incline-bb-press", ratio: 1.2 }, { from: "ohp", ratio: 1.5 }],
  "incline-bb-press": [{ from: "bench-press", ratio: 0.8 }],
  "decline-bb-press": [{ from: "bench-press", ratio: 1 }],
  "close-grip-bench": [{ from: "bench-press", ratio: 0.9 }],
  ohp: [{ from: "push-press", ratio: 0.8 }, { from: "bench-press", ratio: 0.6 }],
  "push-press": [{ from: "ohp", ratio: 1.2 }],
  "barbell-row": [{ from: "pendlay-row", ratio: 1 }, { from: "bench-press", ratio: 0.7 }],
  "pendlay-row": [{ from: "barbell-row", ratio: 0.95 }],
  "db-bench-press": [{ from: "bench-press", ratio: 0.37 }],
  "incline-db": [{ from: "incline-bb-press", ratio: 0.4 }, { from: "bench-press", ratio: 0.32 }],
  "seated-db-press": [{ from: "ohp", ratio: 0.38 }],
  "db-rdl": [{ from: "rdl", ratio: 0.42 }],
};

/** Target 1RM ÷ source 1RM where the two are linked, or null. The onboarding lift swaps use the same ratios. */
export function linkRatio(target: string, from: string): number | null {
  return LINKS[target]?.find((l) => l.from === from)?.ratio ?? null;
}

/** The lifts an exercise can be estimated from, in order of preference. */
export function relatedLifts(exerciseId: string): string[] {
  return (LINKS[exerciseId] ?? []).map((l) => l.from);
}

/** The best estimated 1RM in the most recent finished workout that has the lift. Warm-ups and sets over 10 reps do not count. */
export function recentBest1RM(history: WorkoutEntry[], exerciseId: string): number {
  const sorted = [...history].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || b.date.localeCompare(a.date));
  for (const w of sorted) {
    const sets: LoggedSet[] = w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets).filter((s) => s.done && s.setType !== "warmup" && s.reps <= MAX_REPS_FOR_1RM);
    const best = Math.max(0, ...sets.map((s) => est1RM(s.weightKg, s.reps)));
    if (best > 0) return best;
  }
  return 0;
}

export type LiftEstimate = { weightKg: number; fromId: string; from: string; text: string };

/**
 * A working weight for `reps` reps leaving `rir` in reserve, from the first related lift with history. Rounded down
 * to the weight step, so it errs light. Null when no sound estimate exists.
 */
export function estimateFromRelated(exerciseId: string, history: WorkoutEntry[], opts: { reps: number; rir: number; step: number }): LiftEstimate | null {
  for (const link of LINKS[exerciseId] ?? []) {
    const source = recentBest1RM(history, link.from);
    if (source <= 0) continue;
    const target1RM = source * link.ratio;
    const raw = target1RM / (1 + (Math.max(1, opts.reps) + Math.max(0, opts.rir)) / 30);
    const step = opts.step > 0 ? opts.step : 2.5;
    const weightKg = Math.floor(raw / step) * step;
    if (weightKg <= 0) continue;
    const from = SOURCE_LABELS[link.from] ?? link.from;
    return { weightKg, fromId: link.from, from, text: t("train:liftEstimates.estimatedFromYour", { from }) };
  }
  return null;
}

/**
 * Reps a first-time weight should allow: the target reps plus the reps to leave in reserve (2 when the plan gives
 * none), so the set lands on target. 6 reps at 2 RIR: a weight you could lift about 8 times.
 */
export function firstTimeReps(reps: number, rir: number | null | undefined): number {
  const r = Number.isFinite(reps) && reps > 0 ? Math.round(reps) : 8;
  return r + Math.max(0, Math.round(rir ?? 2));
}

/** "First time? Pick a weight you could lift about 8 times." */
export const firstTimeText = (reps: number, rir: number | null | undefined): string => t("train:liftEstimates.firstTimePickAWeight", { firstTimeReps: firstTimeReps(reps, rir) });
