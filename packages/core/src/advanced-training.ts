// Advanced mode (Settings, off by default): the numbers behind a plan, each with an explanation. Off, the app says
// the same things in plain words (plainRir in workout-session.ts). PLAN_ENGINE.md, Advanced mode. Pure.
import { canonicalExerciseId } from "./exercises.ts";
import { weightsForExercise } from "./muscle-map.ts";
import { REGION_LABELS, type MuscleRegion } from "./muscle-regions.ts";
import { DELOAD_SUMMARY } from "./plan-engine.ts";
import { est1RM, MAX_REPS_FOR_1RM, type Programme, type WorkoutEntry } from "./programmes.ts";
import { countsReps, rirFor } from "./workout-session.ts";

export type TermId = "rir" | "rpe" | "pct1rm" | "e1rm" | "weekly-sets" | "deload" | "failure";

/** What each number means, for the (i) beside it. */
export const ADVANCED_TERMS: Record<TermId, { title: string; body: string }> = {
  rir: {
    title: "Reps in reserve (RIR)",
    body: "How many more good reps you could have done when you stopped. 2 RIR means you stop with 2 reps left. Most of your sets sit at 1 to 3 RIR: hard enough to grow, with fewer bad reps.",
  },
  rpe: {
    title: "Rate of perceived exertion (RPE)",
    body: "How hard a set felt, out of 10. RPE 10 is nothing left, RPE 8 is 2 reps left, RPE 6 is 4 left. It is RIR counted the other way: RPE = 10 - RIR.",
  },
  pct1rm: {
    title: "Percentage of 1RM",
    body: "The weight as a share of the most you could lift once. It comes from the reps and RIR, so it is a guide: pick the weight that gives the target RIR on the day.",
  },
  e1rm: {
    title: "Estimated 1RM (e1RM)",
    body: "The most you could lift once, worked out from your best set of 10 reps or fewer (the Epley formula). The trend compares your best in the last 4 weeks with the 4 weeks before. It is an estimate, not a test.",
  },
  "weekly-sets": {
    title: "Weekly sets per muscle",
    body: "Hard sets (within about 3 reps of failure) a muscle gets in a week, with half a set for muscles that only help. Around 10 to 20 a week suits most people. More is not always better if you cannot recover from it.",
  },
  deload: {
    title: "Deload week",
    body: "A planned lighter week: fewer sets, same weights, every few weeks. It lets tiredness fade so you come back stronger. It is part of the plan, not a step back.",
  },
  failure: {
    title: "Training to failure",
    body: "Going until you cannot do another good rep. Only on the last set of smaller exercises, never on big barbell lifts, and not under 18. Stop the moment your form breaks.",
  },
};

/** The first number of a rep target: "8-12" is 8. Null for none. */
const firstReps = (reps: string): number | null => {
  const n = parseInt(reps, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** The share of 1RM a set of these reps at this RIR is (Epley), to the nearest 5%. Null where reps are not counted or too many. */
export function pct1rmFor(t: { id: string; name: string; reps: string; targetRpe: number }): number | null {
  const rir = countsReps(t.id, t.name) ? rirFor(t.targetRpe) : null;
  const reps = firstReps(t.reps);
  if (rir === null || reps === null || reps + rir > 15) return null;
  return Math.round(100 / (1 + (reps + rir) / 30) / 5) * 5;
}

const dayNum = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

/** Best e1RM for an exercise in the last 4 weeks, and the change on the 4 weeks before. Null with no set to go on. */
export function e1rmTrend(history: readonly WorkoutEntry[], exerciseId: string, today: string): { kg: number; changeKg: number | null } | null {
  const id = canonicalExerciseId(exerciseId, "");
  const t = dayNum(today);
  let now = 0;
  let before = 0;
  for (const w of history) {
    const ago = t - dayNum(w.date);
    if (ago < 0 || ago >= 56) continue;
    for (const e of w.exercises) {
      if (canonicalExerciseId(e.exerciseId, e.name) !== id) continue;
      for (const s of e.sets) {
        if (!s.done || s.setType === "warmup" || s.reps > MAX_REPS_FOR_1RM || s.weightKg <= 0) continue;
        const kg = est1RM(s.weightKg, s.reps);
        if (ago < 28) now = Math.max(now, kg);
        else before = Math.max(before, kg);
      }
    }
  }
  if (!now) return null;
  return { kg: now, changeKg: before ? now - before : null };
}

/** "e1RM 102 kg, up 4 kg on the 4 weeks before". */
export function e1rmLine(trend: { kg: number; changeKg: number | null }): string {
  const c = trend.changeKg;
  const change = c === null ? "" : c === 0 ? ", the same as the 4 weeks before" : `, ${c > 0 ? "up" : "down"} ${Math.abs(c)} kg on the 4 weeks before`;
  return `e1RM ${trend.kg} kg${change}`;
}

/** Hard sets a week per muscle in a plan's sessions, most first. Muscles that only help count half (weightsForExercise). */
export function weeklySetsByMuscle(programme: Pick<Programme, "days">): Array<{ region: MuscleRegion; label: string; sets: number }> {
  const out = new Map<MuscleRegion, number>();
  for (const d of programme.days) {
    for (const e of d.exercises) {
      if (!countsReps(e.id, e.name)) continue;
      for (const w of weightsForExercise(e.id, e.name)) out.set(w.region, (out.get(w.region) ?? 0) + w.weight * e.sets);
    }
  }
  return [...out]
    .map(([region, sets]) => ({ region, label: REGION_LABELS[region], sets: Math.round(sets * 2) / 2 }))
    .filter((r) => r.sets >= 1)
    .sort((a, b) => b.sets - a.sets || a.label.localeCompare(b.label));
}

/** "12 sets", "about 7 sets" for half sets. */
export const weeklySetsText = (sets: number): string => `${Number.isInteger(sets) ? "" : "about "}${Math.round(sets)} ${Math.round(sets) === 1 ? "set" : "sets"}`;

/** Whether this week's plan is a deload week. */
export const isDeloadWeek = (programme: Pick<Programme, "summary">): boolean => programme.summary === DELOAD_SUMMARY;

/** Guidance for a set planned to failure (0 RIR), in either mode. Null for any other set. */
export function failureGuidance(t: { id: string; name: string; targetRpe: number }, view: "plain" | "advanced"): string | null {
  if (!countsReps(t.id, t.name) || rirFor(t.targetRpe) !== 0) return null;
  return view === "advanced" ? "Last set to failure. Stop when form breaks." : "Last set: as many good reps as you can. Stop when your form slips.";
}
