// How long a planned session really takes: its lifting and its measured work (minutes, metres, calories, rounds, and
// seconds of cardio) added up, with the warm-up around rounds of hard work. One sum for the plan editor’s time line,
// its under-18 check, coach Apply’s under-18 check (and so what the coach function offers), the minutes a saved plan
// keeps (finalisePlan, which the session screen shows) and the coach’s view of the plan. Pure. Edge functions import
// it (coach.ts): explicit `.ts` paths only.
import { benchmarkMinutes, benchmarkName } from "./benchmarks.ts";
import { exerciseById } from "./exercises.ts";
import { t } from "./i18n.ts";
import type { ExerciseTemplate, ProgrammeDay } from "./programmes.ts";
import { showsRepsInput } from "./tracking.ts";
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

/**
 * Minutes for a distance: runs and shuttles, rowing and SkiErg, and anything else (sled, carry, lunge, broad jump). A
 * benchmark (the ten-minute row) lasts its own minutes, however far it goes.
 */
export function metresMinutes(id: string, metres: number, paces: Paces = PLAN_PACES): number {
  const fixed = benchmarkMinutes(id);
  if (fixed !== null) return fixed;
  return metres * (/run|shuttle/.test(id) ? paces.run : /row|ski/.test(id) ? paces.erg : paces.other);
}

/** Minutes for a calorie target on a rower or bike. */
export const caloriesMinutes = (calories: number, paces: Paces = PLAN_PACES): number => calories / paces.caloriesPerMinute;

/** Minutes for one go at work counted in rounds: only benchmarks are, each its own length (benchmarks.ts). */
export const roundsMinutes = (id: string): number => benchmarkMinutes(id) ?? 12;

// ---------------------------------------------------------------- Reading an item

/**
 * What a plain number in an exercise’s reps counts, for every exercise in the library: its own unit (minutes, metres,
 * calories, rounds); seconds for cardio and intervals with no unit (a Zone 2 run, hill sprints, the rowing erg), as
 * the plan and the logger show them (“30-45 sec”); `hold`, seconds too, for the other exercises the plan shows in
 * seconds (planks, carries, stretches, skipping: no reps to log); otherwise lifting, counted in reps by the lifting
 * estimate. Null for an exercise not in the library.
 */
export type RoundUnit = "minutes" | "metres" | "calories" | "rounds" | "seconds" | "hold" | "lifting";

export function roundUnit(id: string): RoundUnit | null {
  const ex = exerciseById(id);
  if (!ex) return null;
  if (ex.unit) return ex.unit;
  if (ex.trackingType === "cardio" || ex.trackingType === "intervals" || SECONDS_ROUNDS.has(id)) return "seconds";
  return showsRepsInput(ex.trackingType) ? "lifting" : "hold";
}

/**
 * What an amount in an exercise’s reps means: reps of a lift, or a length of time, distance, calories or rounds. A
 * hold and cardio in seconds mean the same. A coach swap between two kinds does not keep the amount (applyPlanChange).
 */
export function amountKind(id: string): RoundUnit | null {
  const unit = roundUnit(id);
  return unit === "hold" ? "seconds" : unit;
}

/** Rounds of cardio tracked as time, not as a hold: a conditioning round of “120” is two minutes of work. */
const SECONDS_ROUNDS = new Set(["conditioning-round"]);

/**
 * What one round of an item asks for: lifting (the lifting estimate counts it, and for a hold `minutes` is how long
 * it is held), minutes of work, or a form not read.
 */
export type Round = { kind: "lift"; minutes?: number } | { kind: "timed"; minutes: number } | { kind: "unreadable" };

const LIFT: Round = { kind: "lift" };
const UNREADABLE: Round = { kind: "unreadable" };
const timed = (minutes: number): Round => ({ kind: "timed", minutes });
const hold = (minutes: number): Round => ({ kind: "lift", minutes });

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
  return unit !== null && unit !== "lifting" && unit !== "hold";
}

/**
 * Reads one round of an item. A plain number counts in the exercise’s own unit (roundUnit), so “45” on a run counted
 * in minutes is 45 minutes and “30-45” on hill sprints is 45 seconds, in any language. A word after the number says it
 * outright: “45 min” (or the word in the language in use), “45m” on a minutes exercise, “1 h”, “1h30”, “1:30”,
 * “12km”, “1000m”, “30 s”, “20 cal”. A range counts its top (“30-40 min” and “30 to 40 min” are 40). A distance or
 * calorie target is counted at COUNT_PACES.
 *
 * A benchmark (benchmarks.ts) is one go of its own fixed minutes, whatever its reps say: they are a score to beat (2,000
 * m, 60 calories, 6 rounds), not how long it lasts. So the five-minute bike is 5 minutes, not its calories, and the
 * ten-minute row written “1 min” is still 10.
 *
 * Still read by the word, as no structured field says it: a shuttle run written in minutes (a metres exercise with “2
 * min”) and a conditioning round (no unit, “1 min”). A form the app never writes and the count cannot read (“20 min x
 * 3”, “1,5 min”, “5 laps”), on measured work or as a time in a lift’s reps, is unreadable: see youthSessionBlock.
 */
export function readRound(e: Pick<Item, "id" | "reps">): Round {
  const fixed = benchmarkMinutes(e.id);
  if (fixed !== null) return timed(fixed);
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
      case "hold": return hold(n / 60);
      default: return LIFT;
    }
  }
  const asTime = unit === "hold" ? hold : timed;
  if (MINUTE_WORDS.has(word) || word === minuteWord()) return asTime(n);
  if (HOUR_WORDS.has(word)) return asTime(n * 60);
  // “45m” on an exercise counted in minutes is 45 minutes, not 45 metres.
  if (word === "m" && unit === "minutes") return timed(n);
  if (KM_WORDS.has(word)) return timed(metresMinutes(e.id, n * 1000, COUNT_PACES));
  if (METRE_WORDS.has(word)) return timed(metresMinutes(e.id, n, COUNT_PACES));
  if (CALORIE_WORDS.has(word)) return timed(caloriesMinutes(n, COUNT_PACES));
  // Seconds: a hold or a carry for time is a lifting set held that long; seconds of cardio are minutes of work.
  if (SECOND_WORDS.has(word)) return unit === "hold" ? hold(n / 60) : isMeasured ? timed(n / 60) : LIFT;
  return isMeasured || TIME_HINT.test(reps) ? UNREADABLE : LIFT;
}

/** The minutes one round of an item asks for, or null when it is lifting or a form not read. */
export function timedItemMinutes(e: Pick<Item, "id" | "reps">): number | null {
  const r = readRound(e);
  return r.kind === "timed" ? r.minutes : null;
}

/**
 * Whether the editor’s steppers can make an item take less time, so a reason never asks for what cannot be done:
 * - `fixed`: a benchmark at one go, its own fixed minutes whatever its score (readRound), so nothing shortens it;
 * - `shortest`: at its fewest sets (`minSets`) with nothing else that counts: a lift’s reps and a short hold do not
 *   change the lifting estimate, and rest only counts between sets;
 * - null when it can be made shorter: more sets than the fewest, rest between sets, or measured work (time, distance,
 *   calories) or a long hold whose amount is above the amount steppers’ floor (`minAmount`, the reps floor the editor
 *   gives the row). Measured work at one set and at that floor (a 1-minute ride) is `shortest`: no stepper goes lower.
 */
export function shortestAlready(e: Item, minSets = 1, minAmount = 1): "fixed" | "shortest" | null {
  if (e.sets > minSets || (e.sets > 1 && e.restSec > 0)) return null;
  if (benchmarkMinutes(e.id) !== null) return "fixed";
  const r = readRound(e);
  const above = topAmount(e.reps) > minAmount;
  if (r.kind === "timed") return above ? null : "shortest";
  if (r.kind === "lift" && r.minutes && r.minutes > HOLD_IN_ESTIMATE_MINUTES && above) return null;
  return "shortest";
}

/** The higher figure of an amount as the steppers read it: “20-30 min” is 30, “45 s” is 45, none is 0. */
function topAmount(reps: string): number {
  const nums = (reps.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0);
  return nums.length ? Math.max(nums[0]!, nums[1] ?? 0) : 0;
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
 * A session’s warm-up worked out from its items: the lifting estimate’s set-up (LIFT_SET_UP_MINUTES) when anything is
 * lifted, and the longest of its rounds’ (roundsWarmUp), or the set-up event plans count (goalSessionMinutes in
 * goal-plans.ts) for work in metres, calories or rounds, if more: 7 minutes a session (none with lifting, which has
 * its own set-up), a minute an item, and long sets of reps at 6 seconds a rep. under-18-edit-cap.test.mjs checks
 * that no session the engine or an event plan builds counts less than it was planned with this way.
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
    // Event plans count 6 seconds a rep, so a set of 30 wall balls is longer than the lifting estimate’s set. A hold’s
    // number is seconds, counted already (rawItemMinutes).
    if (roundUnit(e.id) === "hold") continue;
    const reps = Number(/(\d+)\D*$/.exec(e.reps)?.[1] ?? 0);
    longSets += e.sets * Math.max(0, reps * 0.06 - LIFT_SET_MINUTES);
  }
  // An empty session counts the set-up, as the lifting estimate does.
  const setUp = lifting || !exercises.length ? LIFT_SET_UP_MINUTES : 0;
  return setUp + Math.max(rounds, event ? (lifting ? 0 : 7) + event + longSets : 0);
}

/**
 * How long a hold the lifting estimate’s set already covers, with the change-over it counts after each exercise: a
 * minute. The plans’ holds (30 to 45 seconds) count as they always have.
 */
const HOLD_IN_ESTIMATE_MINUTES = 1;

/** The set-up the lifting estimate counts once a session (estimateSessionMinutes in training-plan.ts). */
const LIFT_SET_UP_MINUTES = 7;

/** The minutes the lifting estimate gives a set (estimateSessionMinutes in training-plan.ts). */
const LIFT_SET_MINUTES = 0.65;

// ---------------------------------------------------------------- Adding up

/**
 * The items’ minutes before rounding up, with no warm-up or set-up: the lifting estimate without its set-up (whole
 * minutes), each hold’s time past the estimate’s set, and the measured work. So the first lift on a run day adds its
 * sets, not the set-up: the run before it is the warm-up (a session keeps the warm-up it had, keptWarmUp).
 */
function rawItemMinutes(exercises: readonly ExerciseTemplate[]): number {
  const lifts: ExerciseTemplate[] = [];
  let work = 0;
  for (const e of exercises) {
    const r = readRound(e);
    const rounds = Math.max(1, e.sets);
    if (r.kind === "timed") work += rounds * r.minutes + (rounds - 1) * (e.restSec / 60);
    else {
      // A form not read is counted as a lifting set; under 18 it also stops the session getting longer (youthSessionBlock).
      lifts.push(e);
      // A hold longer than the estimate’s set: 5 planks of 800 seconds are over an hour, not 5 sets.
      if (r.kind === "lift" && r.minutes) work += rounds * Math.max(0, r.minutes - HOLD_IN_ESTIMATE_MINUTES);
    }
  }
  return (lifts.length ? estimateSessionMinutes(lifts) - LIFT_SET_UP_MINUTES : 0) + work;
}

const wholeMinutes = (m: number) => Math.max(0, Math.ceil(m - 1e-9));

/**
 * The minutes a session’s items add up to on their own: the lifting estimate for what is lifted (estimateSessionMinutes,
 * its set-up included; none when every item is measured work), plus every measured item read as its minutes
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

/**
 * The under-18 limit on a session’s length, in minutes: the one constant. YOUTH_MAX_MINUTES in plan-engine.ts and
 * YOUTH_SESSION_MAX_MIN in coach.ts are this value under the names those files have always used.
 */
export const YOUTH_SESSION_MINUTES = 60;

/**
 * Why an under 18 may not keep a change to a session, or null when they may.
 * - `long`: the session would run over 60 minutes, and longer than it was. `minutes` is its length; `changed` the
 *   items added or changed since it was saved that made it longer (by name, a benchmark by its own name), to say what
 *   to undo, and empty for a new session; `items` those items; an item made shorter is never among them; `addedOnly`
 *   when every one of them was added in this edit (no exercise of that kind was there before), so the words say to
 *   make it shorter, not to undo a change.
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
export type YouthBlock = { kind: "long"; minutes: number; changed: string[]; items: ExerciseTemplate[]; addedOnly: boolean } | { kind: "untimed"; names: string[] };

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
  const unmatched: ExerciseTemplate[] = [];
  for (const e of was ? day.exercises : []) {
    const i = left.findIndex((b) => sameItem(b, e));
    if (i >= 0) left.splice(i, 1);
    else unmatched.push(e);
  }
  // Only what made it longer is named (UX look, round 9): an item cut back to save time is never something to undo.
  // Each changed item is paired with an unmatched one of its kind as it was; with none it was added.
  const grew: ExerciseTemplate[] = [];
  let addedOnly = true;
  for (const e of unmatched) {
    const i = left.findIndex((b) => b.id === e.id);
    const prior = i >= 0 ? left.splice(i, 1)[0]! : null;
    if (rawItemMinutes([e]) <= (prior ? rawItemMinutes([prior]) : 0) + 1e-9) continue;
    grew.push(e);
    if (prior) addedOnly = false;
  }
  // A benchmark by its own name (“Five-minute bike”), not the library’s “Benchmark: five-minute bike”.
  const changed = grew.map((e) => benchmarkName(e.id) ?? e.name);
  return { kind: "long", minutes, changed: [...new Set(changed)], items: grew, addedOnly: grew.length > 0 && addedOnly };
}
