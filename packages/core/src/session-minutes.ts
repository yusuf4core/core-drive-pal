// How long a planned session really takes: its lifting and its measured work (minutes, metres, calories, rounds, and
// seconds of cardio) added up, with the warm-up around rounds of hard work. One sum for the plan editor’s time line,
// its under-18 check, coach Apply’s under-18 check (and so what the coach function offers), the minutes a saved plan
// keeps (finalisePlan, which the session screen shows) and the coach’s view of the plan. Pure. Edge functions import
// it (coach.ts): explicit `.ts` paths only.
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

/**
 * What a plain number in an exercise’s reps counts, for every exercise in the library: its own unit (minutes, metres,
 * calories, rounds); seconds for cardio and intervals with no unit (a Zone 2 run, hill sprints, the rowing erg), as
 * the plan and the logger show them (“30-45 sec”); otherwise lifting, reps or a hold, which the lifting estimate
 * counts. Null for an exercise not in the library.
 */
export type RoundUnit = "minutes" | "metres" | "calories" | "rounds" | "seconds" | "lifting";

export function roundUnit(id: string): RoundUnit | null {
  const ex = exerciseById(id);
  if (!ex) return null;
  if (ex.unit) return ex.unit;
  return ex.trackingType === "cardio" || ex.trackingType === "intervals" || SECONDS_ROUNDS.has(id) ? "seconds" : "lifting";
}

/** Rounds of cardio tracked as time, not as a hold: a conditioning round of “120” is two minutes of work. */
const SECONDS_ROUNDS = new Set(["conditioning-round"]);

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
/** Hours and minutes: “1h30”, “1 h 30”, “1 hr 30 min”, “1h30m”. */
const HOURS_MINUTES = /^(\d+)\s*(?:h|hr|hrs|hour|hours)\s*([0-5]?\d)\s*(?:m|min|mins|minutes?)?$/;

/** Whether an item is measured work: its reps are a target of time or distance, not a number of lifts. */
function measured(id: string): boolean {
  const unit = roundUnit(id);
  return unit !== null && unit !== "lifting";
}

/**
 * Reads one round of an item. A plain number counts in the exercise’s own unit (roundUnit), so “45” on a run counted
 * in minutes is 45 minutes and “30-45” on hill sprints is 45 seconds, in any language. A word after the number says it
 * outright: “45 min” (or the word in the language in use), “45m” on a minutes exercise, “1 h”, “1h30”, “1:30”,
 * “12km”, “1000m”, “30 s”, “20 cal”. A range counts its top (“30-40 min” and “30 to 40 min” are 40). A distance or
 * calorie target is counted at COUNT_PACES.
 *
 * Still read by the word, as no structured field says it: a shuttle run written in minutes (a metres exercise with “2
 * min”) and a conditioning round (no unit, “1 min”). A form the app never writes and the count cannot read (“20 min x
 * 3”, “1,5 min”, “5 laps”), on measured work or as a time in a lift’s reps, is unreadable: see youthSessionBlock.
 */
export function readRound(e: Pick<Item, "id" | "reps">): Round {
  const unit = roundUnit(e.id);
  const isMeasured = measured(e.id);
  const reps = e.reps
    .trim()
    .toLowerCase()
    .replace(/[\u2012-\u2015]/g, "-")
    .replace(/^(?:about|approx\.?|~)\s*/, "")
    .replace(/(\d)\s+to\s+(\d)/, "$1-$2");
  const clock = /^(\d+)\s*:\s*([0-5]\d)$/.exec(reps);
  if (clock) return timed(Number(clock[1]) + Number(clock[2]) / 60);
  const hm = HOURS_MINUTES.exec(reps);
  if (hm) return timed(Number(hm[1]) * 60 + Number(hm[2]));
  const m = /^(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*([\p{L}.]*)$/u.exec(reps);
  if (!m) return isMeasured || TIME_HINT.test(reps) ? UNREADABLE : LIFT;
  const n = Number(m[2] ?? m[1]);
  const word = m[3]!.replace(/\.$/, "");
  if (word === "" || REP_WORDS.has(word)) {
    switch (unit) {
      case "minutes": return timed(n);
      case "metres": return timed(metresMinutes(e.id, n, COUNT_PACES));
      case "calories": return timed(caloriesMinutes(n, COUNT_PACES));
      case "rounds": return timed(roundsMinutes(e.id));
      case "seconds": return timed(n / 60);
      default: return LIFT;
    }
  }
  if (MINUTE_WORDS.has(word) || word === minuteWord()) return timed(n);
  if (HOUR_WORDS.has(word)) return timed(n * 60);
  // “45m” on an exercise counted in minutes is 45 minutes, not 45 metres.
  if (word === "m" && unit === "minutes") return timed(n);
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

// ---------------------------------------------------------------- The warm-up
// A session keeps the warm-up it was planned with, by one rule: however far its saved minutes are above what its items
// add up to (sessionTotalMinutes). A change never takes it away, whether lifting is added or rounds are cut, and a copy
// keeps its source’s. Only where the saved minutes say nothing (a session saved with the old lifting estimate, or one
// built in the editor) is it worked out from the items, as the plan engine and the event plans plan it (warmUpMinutes).

/** The longest round the engine plans as intervals (a tempo ride’s steady block). Two 40-minute runs are not intervals. */
export const INTERVAL_MAX_MINUTES = 20;

/**
 * The warm-up the plan engine plans around one item’s rounds of hard work, which the items do not show (the engine
 * also counts a rest after the last round): run intervals 15 and hill runs (1-minute efforts) 20; on a bike, tempo
 * (5-minute rests) 15, climbs (3-minute rests) 20, intervals 15, and 1-minute efforts 20 (a hill run, or conditioning,
 * which is 10: the longer); swim, row, walk and conditioning rounds 10; 4 or more shuttles 15; and 4 or more carries
 * 20 (Grip and carry’s 30 minutes). Each with one more rest and half a minute. None for anything else, for one round,
 * or for rounds over INTERVAL_MAX_MINUTES.
 */
export function roundsWarmUp(e: Item): number {
  const r = readRound(e);
  if (r.kind !== "timed" || e.sets < 2 || r.minutes > INTERVAL_MAX_MINUTES) return 0;
  // The engine rounds its rounds’ minutes to the nearest whole minute: up to half a minute more than they add up to.
  const rest = e.restSec / 60 + 0.5;
  switch (e.id) {
    case "run-minutes": return (r.minutes <= 1 ? 20 : 15) + rest;
    case "ride-minutes": return (e.restSec >= 300 ? 15 : e.restSec >= 180 || r.minutes <= 1 ? 20 : 15) + rest;
    case "swim-minutes": case "row-minutes": case "walk-minutes": case "conditioning-round": return 10 + rest;
    case "shuttle-run": return e.sets >= 4 ? 15 + rest : 0;
    case "farmers-carry-distance": case "backpack-carry": return e.sets >= 4 ? 20 + rest : 0;
    default: return 0;
  }
}

/** Work counted in metres, calories or rounds: race stations, benchmarks and distance efforts, as event plans write them. */
const EVENT_UNITS = new Set<RoundUnit | null>(["metres", "calories", "rounds"]);

/**
 * A session’s warm-up worked out from its items: the longest of its rounds’ (roundsWarmUp), or the set-up event plans
 * count (goalSessionMinutes in goal-plans.ts) for work in metres, calories or rounds, if more: 7 minutes a session
 * (none with lifting, whose estimate has its own), a minute an item, and long sets of reps at 6 seconds a rep.
 * under-18-edit-cap.test.mjs checks that no
 * session the engine or an event plan builds counts less than it was planned with this way.
 */
export function warmUpMinutes(exercises: readonly Item[]): number {
  let rounds = 0;
  let event = 0;
  let lifting = false;
  let longSets = 0;
  for (const e of exercises) {
    rounds = Math.max(rounds, roundsWarmUp(e));
    const timed = readRound(e).kind === "timed";
    if (timed && EVENT_UNITS.has(roundUnit(e.id))) event++;
    if (timed) continue;
    lifting = true;
    // Event plans count 6 seconds a rep, so a set of 30 wall balls is longer than the lifting estimate’s set.
    const reps = Number(/(\d+)\D*$/.exec(e.reps)?.[1] ?? 0);
    longSets += e.sets * Math.max(0, reps * 0.06 - LIFT_SET_MINUTES);
  }
  return Math.max(rounds, event ? (lifting ? 0 : 7) + event + longSets : 0);
}

/** The minutes the lifting estimate gives a set (estimateSessionMinutes in training-plan.ts). */
const LIFT_SET_MINUTES = 0.65;

// ---------------------------------------------------------------- Adding up

/** The items’ minutes before rounding up, with no warm-up: the lifting estimate (whole minutes) and the measured work. */
function rawItemMinutes(exercises: readonly ExerciseTemplate[]): number {
  const lifts: ExerciseTemplate[] = [];
  let work = 0;
  for (const e of exercises) {
    const r = readRound(e);
    const rounds = Math.max(1, e.sets);
    if (r.kind === "timed") work += rounds * r.minutes + (rounds - 1) * (e.restSec / 60);
    // A form not read is counted as a lifting set; under 18 it also stops the session getting longer (youthSessionBlock).
    else lifts.push(e);
  }
  // A session of measured work only has no lifting warm-up, as the plan engine counts it. An empty one stays the estimate.
  return (lifts.length || !exercises.length ? estimateSessionMinutes(lifts) : 0) + work;
}

const wholeMinutes = (m: number) => Math.max(0, Math.ceil(m - 1e-9));

/**
 * The minutes a session’s items add up to on their own: the lifting estimate for what is lifted (estimateSessionMinutes,
 * its warm-up included; none when every item is measured work), plus every measured item read as its minutes
 * (readRound), each round and the rest between rounds, plus the warm-up worked out from the items (warmUpMinutes). A
 * “Full body + Easy run” of 38 minutes’ lifting and a “20 min” run is 58.
 */
export function itemMinutes(exercises: readonly ExerciseTemplate[]): number {
  return wholeMinutes(rawItemMinutes(exercises) + warmUpMinutes(exercises));
}

const sameItem = (a: Item, b: Item) => a.id === b.id && a.sets === b.sets && a.reps === b.reps && a.restSec === b.restSec;
const sameItems = (a: readonly Item[], b: readonly Item[]) => a.length === b.length && a.every((e, i) => sameItem(e, b[i]!));

/**
 * Whether a session’s saved minutes are the lifting estimate of all its items, as the editor saved every session
 * before this sum (and two plan-engine sessions are saved): such a figure reads a “45 min” run as about 2 minutes and
 * leaves out the warm-up around rounds, so it says nothing.
 */
const oldEstimate = (d: Day) => d.estMinutes === estimateSessionMinutes(d.exercises);

/**
 * The warm-up a session keeps through any change: however far `before`’s saved minutes are above its items (never
 * less than none), or, where they say nothing, the warm-up its items as saved were planned with (warmUpMinutes). Null
 * for a session with no saved minutes.
 */
function keptWarmUp(before: Day | null | undefined): number | null {
  if (!before || before.estMinutes <= 0) return null;
  if (oldEstimate(before)) return warmUpMinutes(before.exercises);
  return Math.max(0, before.estMinutes - rawItemMinutes(before.exercises));
}

/**
 * A session’s real length, in minutes. `before` is the same session as it was saved (the plan the editor opened, the
 * plan the coach saw, or for a copy the session it was copied from), and the day itself when it has not changed; null
 * for a session added in the editor.
 *
 * The saved minutes are what the session screen shows, and can differ from what the items add up to: the plan engine
 * counts a warm-up around intervals, and an event plan (goal-plans.ts) or a class has its own figure. So an unchanged
 * session is exactly its saved minutes, and a changed one is what its items add up to now plus the warm-up it keeps
 * (keptWarmUp). One lift raised to 4 sets takes a 58-minute “Full body + Easy run” to 65; adding a lift to a 51-minute
 * “Intervals” adds the lift, and the 16 minutes around the intervals stay.
 */
export function sessionTotalMinutes(day: Day, before: Day | null | undefined = day): number {
  const kept = keptWarmUp(before);
  if (kept === null) return itemMinutes(day.exercises);
  if (before && !oldEstimate(before) && sameItems(day.exercises, before.exercises)) return before.estMinutes;
  return wholeMinutes(rawItemMinutes(day.exercises) + kept);
}

// ---------------------------------------------------------------- Under 18

/** The under-18 limit on a session’s length, in minutes (YOUTH_MAX_MINUTES in plan-engine.ts, YOUTH_SESSION_MAX_MIN in coach.ts). */
export const YOUTH_SESSION_MINUTES = 60;

/**
 * Why an under 18 may not keep a change to a session, or null when they may.
 * - `long`: the session would run over 60 minutes, and longer than it was. `minutes` is its length; `changed` the
 *   items added or changed since it was saved (by name), to say what to undo, and empty for a new session.
 * - `untimed`: the session would get longer, and it holds an item whose amount cannot be read (`names`), so it cannot
 *   be shown to stay within 60. The app never writes such an amount: only one stored some other way.
 *
 * A session that has not changed never stops anything, whatever its length (one an older engine saved over 60, or one
 * counted long), and nor does a change that leaves a session no longer than it was. So a member is never stuck: any
 * other session can be changed, and this one made shorter.
 *
 * `before` is the session as saved, as for sessionTotalMinutes. A new session (`fresh`: a copy, counted from the
 * session it copies) or one with no `before` counts as longer than nothing.
 */
export type YouthBlock = { kind: "long"; minutes: number; changed: string[] } | { kind: "untimed"; names: string[] };

export function youthSessionBlock(day: Day, before: Day | null | undefined, fresh = false): YouthBlock | null {
  const was = fresh ? null : before;
  if (was && sameItems(day.exercises, was.exercises)) return null;
  const longer = rawItemMinutes(day.exercises) > (was ? rawItemMinutes(was.exercises) : 0) + 1e-9;
  if (!longer) return null;
  const untimed = day.exercises.filter((e) => readRound(e).kind === "unreadable").map((e) => e.name);
  if (untimed.length) return { kind: "untimed", names: [...new Set(untimed)] };
  const minutes = sessionTotalMinutes(day, before ?? null);
  if (minutes <= YOUTH_SESSION_MINUTES) return null;
  // What was added or changed: each item with no unchanged match in the session as it was.
  const left = [...(was?.exercises ?? [])];
  const changed: string[] = [];
  for (const e of was ? day.exercises : []) {
    const i = left.findIndex((b) => sameItem(b, e));
    if (i >= 0) left.splice(i, 1);
    else changed.push(e.name);
  }
  return { kind: "long", minutes, changed: [...new Set(changed)] };
}
