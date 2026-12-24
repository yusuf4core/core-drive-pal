// How long a planned session really takes: its lifting and its timed work added up. One sum for the plan editor’s time
// line and under-18 check, coach Apply’s under-18 check, the minutes a saved plan keeps (finalisePlan, which the
// session screen shows) and the coach’s view of the plan. Pure. Edge functions import it (coach.ts): explicit `.ts`
// paths only.
import { exerciseById } from "./exercises.ts";
import type { ExerciseTemplate, ProgrammeDay } from "./programmes.ts";
import { estimateSessionMinutes } from "./training-plan.ts";

type Item = Pick<ExerciseTemplate, "id" | "sets" | "reps" | "restSec">;
type Day = Pick<ProgrammeDay, "estMinutes"> & { exercises: ExerciseTemplate[] };

/**
 * The minutes one round of a timed item asks for: “45 min” (as the plan engine writes a run, ride, swim or hike), or a
 * plain number on an exercise counted in minutes (a range counts its top: “20-30” on a run is up to 30 minutes). Null
 * for anything counted in reps or metres.
 */
export function timedItemMinutes(e: Pick<Item, "id" | "reps">): number | null {
  const reps = e.reps.trim().toLowerCase();
  const named = /(\d+(?:\.\d+)?)\s*min/.exec(reps);
  if (named) return Number(named[1]);
  const plain = /^(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?$/.exec(reps);
  if (plain && exerciseById(e.id)?.unit === "minutes") return Number(plain[2] ?? plain[1]);
  return null;
}

/** The items’ minutes before rounding up: the lifting estimate (whole minutes) and the timed work as it adds up. */
function rawItemMinutes(exercises: readonly ExerciseTemplate[]): number {
  const lifts: ExerciseTemplate[] = [];
  let timed = 0;
  for (const e of exercises) {
    const m = timedItemMinutes(e);
    if (m === null) lifts.push(e);
    else timed += Math.max(1, e.sets) * m + (Math.max(1, e.sets) - 1) * (e.restSec / 60);
  }
  // A session of timed work only has no lifting warm-up, as the plan engine counts it. An empty one stays the estimate.
  return (lifts.length || !exercises.length ? estimateSessionMinutes(lifts) : 0) + timed;
}

const wholeMinutes = (m: number) => Math.max(0, Math.ceil(m - 1e-9));

/**
 * The minutes a session’s items add up to: the lifting estimate for what is lifted (estimateSessionMinutes, its warm-up
 * included; none when every item is timed), plus every timed item read as its minutes: each round, and the rest
 * between rounds. A “Full body + Easy run” of 38 minutes’ lifting and a “20 min” run is 58.
 */
export function itemMinutes(exercises: readonly ExerciseTemplate[]): number {
  return wholeMinutes(rawItemMinutes(exercises));
}

/**
 * A session’s real length, in minutes. `before` is the same session as it was saved (the plan the editor opened, the
 * plan the coach saw), and the day itself when it has not changed.
 *
 * The saved minutes are what the session screen shows, and can differ from what the items add up to: the plan engine
 * counts the warm-up around intervals or a tempo ride, and an event plan (goal-plans.ts) or a class has its own figure.
 * So the length is what the items add up to now, moved by however far the saved session was from its own items: an
 * unchanged session is exactly its saved minutes, and a change counts in full (one lift raised to 4 sets takes a
 * 58-minute “Full body + Easy run” to 65).
 *
 * One exception: a plan saved by the editor before this sum (finalisePlan) holds estimateSessionMinutes of all its
 * items, which reads a “45 min” run as about 2 minutes. Saved minutes equal to that figure are not trusted, so such a
 * session counts what its items add up to.
 */
export function sessionTotalMinutes(day: Day, before: Day | null | undefined = day): number {
  const now = rawItemMinutes(day.exercises);
  if (!before || before.estMinutes <= 0 || before.estMinutes === estimateSessionMinutes(before.exercises)) return wholeMinutes(now);
  return wholeMinutes(now + before.estMinutes - rawItemMinutes(before.exercises));
}
