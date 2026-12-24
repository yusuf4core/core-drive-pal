// How long a planned session really takes: its lifting and its measured work (minutes, metres, calories, rounds) added
// up. One sum for the plan editor’s time line, its under-18 check and its 90-minute note, coach Apply’s under-18 check
// (and so what the coach function offers), the minutes a saved plan keeps (finalisePlan, which the session screen
// shows) and the coach’s view of the plan. Pure. Edge functions import it (coach.ts): explicit `.ts` paths only.
import { exerciseById } from "./exercises.ts";
import { t } from "./i18n.ts";
import type { ExerciseTemplate, ProgrammeDay } from "./programmes.ts";
import { estimateSessionMinutes } from "./training-plan.ts";

type Item = Pick<ExerciseTemplate, "id" | "sets" | "reps" | "restSec">;
type Day = Pick<ProgrammeDay, "estMinutes"> & { exercises: ExerciseTemplate[] };

// ---------------------------------------------------------------- Paces

/** Minutes per metre by kind of work, and calories a minute. */
export type Paces = { run: number; erg: number; other: number; caloriesPerMinute: number };

/** The paces event plans are built with (goal-plans.ts): runs at 5:48 a km, rowing and SkiErg at 2:18 a 500 m. */
export const PLAN_PACES: Paces = { run: 0.0058, erg: 0.0046, other: 0.025, caloriesPerMinute: 12 };

/**
 * The paces a session’s length is counted with: slower than the event plans’ (runs at 7:00 a km, rowing and SkiErg at
 * 2:45 a 500 m, 10 calories a minute), so a distance or calorie target errs long, as the under-18 limit needs.
 */
export const COUNT_PACES: Paces = { run: 0.007, erg: 0.0055, other: 0.025, caloriesPerMinute: 10 };

/** Minutes for a distance: runs and shuttles, rowing and SkiErg, and anything else (sled, carry, lunge, broad jump). */
export function metresMinutes(id: string, metres: number, paces: Paces = PLAN_PACES): number {
  if (id === "bench-row-10") return 10;
  return metres * (/run|shuttle/.test(id) ? paces.run : /row|ski/.test(id) ? paces.erg : paces.other);
}

/** Minutes for a calorie target on a rower or bike. */
export const caloriesMinutes = (calories: number, paces: Paces = PLAN_PACES): number => calories / paces.caloriesPerMinute;

/** Minutes for one round of a benchmark counted in rounds. */
export const roundsMinutes = (id: string): number => (id === "bench-thruster-8" ? 8 : 12);

// ---------------------------------------------------------------- Reading an item

/** What one round of an item asks for: lifting (the lifting estimate counts it), minutes of work, or a form not read. */
export type Round = { kind: "lift" } | { kind: "timed"; minutes: number } | { kind: "unreadable" };

const LIFT: Round = { kind: "lift" };
const UNREADABLE: Round = { kind: "unreadable" };
const timed = (minutes: number): Round => ({ kind: "timed", minutes });

/** The word the plan engine writes after a number of minutes in the language in use (“min” in English). */
function minuteWord(): string {
  return t("plan:planEngine.min", { min: 1 }).replace(/^\s*1\s*/, "").trim().toLowerCase();
}

const MINUTE_WORDS = new Set(["min", "mins", "minute", "minutes"]);
const HOUR_WORDS = new Set(["h", "hr", "hrs", "hour", "hours"]);
const SECOND_WORDS = new Set(["s", "sec", "secs", "second", "seconds"]);
const KM_WORDS = new Set(["km", "kms"]);
const METRE_WORDS = new Set(["m", "metre", "metres", "meter", "meters"]);
const CALORIE_WORDS = new Set(["cal", "cals", "kcal", "calorie", "calories"]);
const REP_WORDS = new Set(["rep", "reps"]);
/** A time written into a lift’s reps (“AMRAP 12”, “EMOM 10”, “10 min x 3”): read as unreadable, never as one set. */
const TIME_HINT = /amrap|emom|\d\s*(?:min|h\b|hr|hour|sec\b|s\b)|\d:\d/;

/**
 * Whether an item is measured work: an exercise counted in minutes, metres, calories or rounds (its `unit`), or one
 * tracked as cardio or intervals. Its reps are a target of time or distance, not a number of lifts.
 */
function measured(id: string): boolean {
  const ex = exerciseById(id);
  return !!ex && (ex.unit !== undefined || ex.trackingType === "cardio" || ex.trackingType === "intervals");
}

/**
 * Reads one round of an item. The exercise’s own unit (minutes, metres, calories, rounds) says what a bare number is,
 * so “45” on a run counted in minutes is 45 minutes, in any language. A word after the number says it outright: “45
 * min” (or the word in the language in use), “1 h”, “1:30”, “12km”, “1000m”, “30 s”, “20 cal”. A range counts its top
 * (“30-40 min” is 40). A distance or calorie target is counted at COUNT_PACES.
 *
 * Still read by the word, as no structured field says it: a shuttle run written in minutes (a metres exercise with “2
 * min”) and a conditioning round (no unit, “1 min”). A form not read on measured work, or a time written into a lift’s
 * reps, is unreadable: the under-18 count takes it as over 60, never as a two-minute lifting set.
 */
export function readRound(e: Pick<Item, "id" | "reps">): Round {
  const ex = exerciseById(e.id);
  const isMeasured = measured(e.id);
  const reps = e.reps.trim().toLowerCase().replace(/[\u2012-\u2015]/g, "-").replace(/^(?:about|approx\.?|~)\s*/, "");
  const clock = /^(\d+)\s*:\s*([0-5]\d)$/.exec(reps);
  if (clock) return timed(Number(clock[1]) + Number(clock[2]) / 60);
  const m = /^(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*([\p{L}.]*)$/u.exec(reps);
  if (!m) return isMeasured || TIME_HINT.test(reps) ? UNREADABLE : LIFT;
  const n = Number(m[2] ?? m[1]);
  const word = m[3]!.replace(/\.$/, "");
  if (word === "" || REP_WORDS.has(word)) {
    switch (ex?.unit) {
      case "minutes": return timed(n);
      case "metres": return timed(metresMinutes(e.id, n, COUNT_PACES));
      case "calories": return timed(caloriesMinutes(n, COUNT_PACES));
      case "rounds": return timed(roundsMinutes(e.id));
      default: return ex?.trackingType === "cardio" || ex?.trackingType === "intervals" ? UNREADABLE : LIFT;
    }
  }
  if (MINUTE_WORDS.has(word) || word === minuteWord()) return timed(n);
  if (HOUR_WORDS.has(word)) return timed(n * 60);
  if (KM_WORDS.has(word)) return timed(metresMinutes(e.id, n * 1000, COUNT_PACES));
  if (METRE_WORDS.has(word)) return timed(metresMinutes(e.id, n, COUNT_PACES));
  if (CALORIE_WORDS.has(word)) return timed(caloriesMinutes(n, COUNT_PACES));
  // Seconds: a hold or a carry for time is a lifting set, as before; seconds of cardio are minutes of work.
  if (SECOND_WORDS.has(word)) return isMeasured ? timed(n / 60) : LIFT;
  return isMeasured || TIME_HINT.test(reps) ? UNREADABLE : LIFT;
}

/** The minutes one round of an item asks for, or null when it is lifting or a form not read. */
export function timedItemMinutes(e: Pick<Item, "id" | "reps">): number | null {
  const r = readRound(e);
  return r.kind === "timed" ? r.minutes : null;
}

// ---------------------------------------------------------------- Adding up

/** How the sum is counted. `youth`: an unreadable item counts as over the under-18 limit on its own. */
export type CountOptions = { youth?: boolean };

/** More than the under-18 limit (60), so one changed item the count cannot read stops an under-18 change. */
export const UNREADABLE_YOUTH_MINUTES = 61;

/** The items’ minutes before rounding up: the lifting estimate (whole minutes) and the measured work as it adds up. */
function rawItemMinutes(exercises: readonly ExerciseTemplate[], opts: CountOptions = {}): number {
  const lifts: ExerciseTemplate[] = [];
  let work = 0;
  for (const e of exercises) {
    const r = readRound(e);
    const rounds = Math.max(1, e.sets);
    if (r.kind === "timed") work += rounds * r.minutes + (rounds - 1) * (e.restSec / 60);
    else if (r.kind === "unreadable" && opts.youth) work += UNREADABLE_YOUTH_MINUTES;
    else lifts.push(e);
  }
  // A session of measured work only has no lifting warm-up, as the plan engine counts it. An empty one stays the estimate.
  return (lifts.length || !exercises.length ? estimateSessionMinutes(lifts) : 0) + work;
}

const wholeMinutes = (m: number) => Math.max(0, Math.ceil(m - 1e-9));

/**
 * The minutes a session’s items add up to: the lifting estimate for what is lifted (estimateSessionMinutes, its warm-up
 * included; none when every item is measured work), plus every measured item read as its minutes (readRound): each
 * round, and the rest between rounds. A “Full body + Easy run” of 38 minutes’ lifting and a “20 min” run is 58.
 */
export function itemMinutes(exercises: readonly ExerciseTemplate[], opts: CountOptions = {}): number {
  return wholeMinutes(rawItemMinutes(exercises, opts));
}

/**
 * The warm-up the plan engine counts around rounds of hard work, which the items do not show: the most it gives for
 * each kind (intervals and hill runs up to 22, ride intervals and tempo up to 23, shuttles 16, conditioning rounds 11,
 * swim intervals 10). under-18-edit-cap.test.mjs checks it covers every session the engine builds.
 */
const ROUNDS_WARM_UP: Record<string, number> = { "run-minutes": 22, "ride-minutes": 23, "shuttle-run": 16, "conditioning-round": 11, "swim-minutes": 10 };
/** For rounds of another kind: the longest of them. */
const OTHER_ROUNDS_WARM_UP = 23;

/**
 * The warm-up a session of measured work only would have been planned with, for a session whose saved minutes are not
 * trusted (see sessionTotalMinutes): the longest the engine gives any of its rounds (an item of more than one round).
 * None for a session with lifting (its estimate has its own warm-up) or with no rounds.
 */
export function roundsWarmUp(exercises: readonly ExerciseTemplate[]): number {
  let warm = 0;
  for (const e of exercises) {
    const r = readRound(e);
    if (r.kind === "lift") return 0;
    if (e.sets > 1) warm = Math.max(warm, ROUNDS_WARM_UP[e.id] ?? OTHER_ROUNDS_WARM_UP);
  }
  return warm;
}

const sameItems = (a: readonly ExerciseTemplate[], b: readonly ExerciseTemplate[]) =>
  a.length === b.length && a.every((e, i) => e.id === b[i]!.id && e.sets === b[i]!.sets && e.reps === b[i]!.reps && e.restSec === b[i]!.restSec);

/**
 * A session’s real length, in minutes. `before` is the same session as it was saved (the plan the editor opened, the
 * plan the coach saw), and the day itself when it has not changed.
 *
 * The saved minutes are what the session screen shows, and can differ from what the items add up to: the plan engine
 * counts the warm-up around intervals or a tempo ride, and an event plan (goal-plans.ts) or a class has its own figure.
 * So an unchanged session is exactly its saved minutes. A changed one is what its items add up to now, plus however
 * far the saved session was above its own items (its warm-up), never less: a saved figure below the items (an event
 * plan’s own estimate) does not pull a change down. One lift raised to 4 sets takes a 58-minute “Full body + Easy run”
 * to 65.
 *
 * One exception: a plan saved by the editor before this sum (finalisePlan) holds estimateSessionMinutes of all its
 * items, which reads a “45 min” run as about 2 minutes and drops the warm-up around rounds. Saved minutes equal to
 * that figure are not trusted: such a session counts what its items add up to, plus the warm-up the engine gives its
 * rounds (roundsWarmUp), or however far its saved figure was above them, if more: never less than it was saved with. Two plan-engine sessions are saved that way too
 * (functional fitness “Mixed conditioning”, its row calories counted: 36, not 34; hybrid race “Station practice” keeps
 * its 24).
 */
export function sessionTotalMinutes(day: Day, before: Day | null | undefined = day, opts: CountOptions = {}): number {
  const now = rawItemMinutes(day.exercises, opts);
  if (!before || before.estMinutes <= 0) return wholeMinutes(now);
  const above = before.estMinutes - rawItemMinutes(before.exercises, opts);
  // Not trusted: the items, plus the warm-up of their rounds or however far the saved figure was above them, if more.
  if (before.estMinutes === estimateSessionMinutes(before.exercises)) return wholeMinutes(now + Math.max(roundsWarmUp(day.exercises), above));
  if (sameItems(day.exercises, before.exercises)) return before.estMinutes;
  return wholeMinutes(now + Math.max(0, above));
}
