// The muscle map: a level for each body region, the lifts behind it, what the next level needs, this week's sets
// against the plan, and exercises to try. game-sync runs the same rules after each workout to write muscle_levels
// and award level-ups (game-replay.ts), so the app and the server never disagree.
//
// Strength regions: estimated 1RM from the best working set (10 reps or fewer) in the last 90 days, on the region's
// key lifts, as a multiple of bodyweight, against strength-standards.ts for the member's sex, age and bodyweight.
// A region takes its best key lift.
// Volume regions (abs, obliques, forearms, calves) have no fair strength test. They use weekly sets (primary muscles
// count 1, secondary 0.5) and whether the member is progressing: "Based on your training, not a strength test".
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t as tx } from "./i18n.ts";
import { canonicalExerciseId, EXERCISES, exerciseById, type Exercise } from "./exercises.ts";
import type { Sex } from "./goals.ts";
import { exerciseMuscleWeights, MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion, type MuscleWeight } from "./muscle-regions.ts";
import { est1RM, MAX_REPS_FOR_1RM, type WorkoutEntry } from "./programmes.ts";
import type { ScheduledSession } from "./week-schedule.ts";
import { inWeightUnit, METRIC, weightWithUnit, type WeightUnit } from "./units.ts";
import { isEstimatedLift, LIFT_LABELS, LEVEL_LABELS, levelForRatio, nextLevel, standardFor, STRENGTH_LEVELS, type StandardLift, type StrengthLevel, type StrengthStandards, type Thresholds } from "./strength-standards.ts";

export const VOLUME_REGIONS: readonly MuscleRegion[] = ["abs", "obliques", "forearm", "calves"];
export const VOLUME_BASIS_NOTE = () => tx("train:muscleMap.volumeBasisNote");
export const NOT_ENOUGH_DATA = () => tx("train:muscleMap.notEnoughData");
export const STRENGTH_WINDOW_DAYS = 90;
export const MIN_TRAINING_DAYS = 14;
export { MAX_REPS_FOR_1RM };

/** The key lifts for each strength region, best first. */
export const REGION_KEY_LIFTS: Record<MuscleRegion, StandardLift[]> = {
  chest: ["bench"],
  "front-deltoids": ["overhead-press", "bench"],
  "back-deltoids": ["row", "pull-up"],
  trapezius: ["deadlift", "row"],
  "upper-back": ["pull-up", "row"],
  "lower-back": ["deadlift"],
  biceps: ["curl", "pull-up"],
  triceps: ["close-grip-bench", "bench"],
  forearm: [],
  abs: [],
  obliques: [],
  gluteal: ["hip-thrust", "squat", "deadlift"],
  quadriceps: ["squat"],
  hamstring: ["deadlift"],
  adductor: ["squat", "deadlift"],
  abductors: ["hip-thrust", "squat"],
  calves: [],
};

/** How each library exercise counts as a standard lift. "plus-bodyweight": bodyweight plus the logged (added) load. */
type LiftLoad = "load" | "plus-bodyweight" | "minus-assist";
export const LIFT_EXERCISES: Record<StandardLift, Array<{ id: string; load: LiftLoad }>> = {
  squat: [{ id: "back-squat", load: "load" }],
  bench: [{ id: "bench-press", load: "load" }],
  deadlift: [{ id: "conv-deadlift", load: "load" }, { id: "sumo-deadlift", load: "load" }],
  "overhead-press": [{ id: "ohp", load: "load" }],
  "pull-up": [
    { id: "weighted-pull-up", load: "plus-bodyweight" },
    { id: "neutral-pullup", load: "plus-bodyweight" },
    { id: "chin-up", load: "plus-bodyweight" },
    { id: "assisted-pullup", load: "minus-assist" },
  ],
  row: [{ id: "barbell-row", load: "load" }],
  "hip-thrust": [{ id: "hip-thrust", load: "load" }],
  curl: [{ id: "bb-bicep-curl", load: "load" }, { id: "ez-bar-curl", load: "load" }],
  "close-grip-bench": [{ id: "close-grip-bench", load: "load" }],
};

const LIFT_OF = new Map<string, { lift: StandardLift; load: LiftLoad }>();
for (const [lift, list] of Object.entries(LIFT_EXERCISES) as Array<[StandardLift, Array<{ id: string; load: LiftLoad }>]>) for (const e of list) LIFT_OF.set(e.id, { lift, load: e.load });

export function liftForExercise(exerciseId: string, name = ""): StandardLift | null {
  return LIFT_OF.get(canonicalExerciseId(exerciseId, name))?.lift ?? null;
}

/** A set as the map reads it. Only done working sets count. */
export type MapSet = { date: string; exerciseId: string; name?: string | undefined; weightKg: number; reps: number; done: boolean; setType?: string | undefined };

/** A best lift the member typed in (onboarding "Know your best lifts?"). Counts like a set on that date. */
/** `exerciseId`: typed in for an alternative (LIFT_SWAPS), whose weight is converted by a stated estimate. */
export type KnownLift = { lift: StandardLift; weightKg: number; reps: number; date: string; exerciseId?: string | null | undefined };

export type MapInput = {
  sex: Sex;
  age: number;
  bodyweightKg: number;
  /** YYYY-MM-DD, the member's today. */
  today: string;
  sets: MapSet[];
  knownLifts?: KnownLift[] | undefined;
  /** Muscle weights for exercises the core library does not know (custom exercises), from exercise_muscles. */
  weights?: Record<string, MuscleWeight[]> | undefined;
  /** The first day of training, when `sets` holds only recent ones (the replay keeps the last 90 days). */
  trainingSince?: string | null | undefined;
  /** Today's strength standards unless given: the replay scores old workouts with the standards of their day. */
  standards?: StrengthStandards | undefined;
};

export type LiftResult = {
  lift: StandardLift;
  label: string;
  /** Estimated 1RM in kg (bodyweight included for pull-ups). */
  e1rmKg: number;
  ratio: number;
  level: StrengthLevel;
  score: number;
  thresholds: Thresholds;
  date: string;
  /** True when it comes from a typed-in best lift, not a logged set. */
  typedIn: boolean;
  /** The alternative it was estimated from (“Leg press”), or null when it is the lift itself. */
  estimatedFrom: string | null;
};

export type RegionStatus = "level" | "not-enough" | "needs-lift";

export type RegionResult = {
  region: MuscleRegion;
  label: string;
  basis: "strength" | "volume";
  status: RegionStatus;
  level: StrengthLevel | null;
  /** 1 to 4, with the fraction towards the next level. 0 when there is no level. */
  score: number;
  /** The lifts behind a strength level, best first. */
  lifts: LiftResult[];
  /** Volume regions: average weighted sets a week over the last 4 weeks. */
  weeklySets: number;
  /** One next step, in words. */
  next: string;
  /** Only from typed-in lifts so far: shown on the map, but never earns XP. */
  typedInOnly: boolean;
  /** True when no lift with published norms backs the level: shown as "Estimated level". */
  estimated: boolean;
};

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

/** "1.5", "1.25", "2". */
export function formatRatio(r: number): string {
  return String(Math.round(r * 100) / 100);
}

// Built-in weights never change, so each is worked out once. The replay asks for them for every set.
const BUILT_IN_WEIGHTS = new Map<string, MuscleWeight[]>();

/** Muscle weights for an exercise: from the given map (custom exercises), else the core library. */
export function weightsForExercise(exerciseId: string, name = "", extra?: Record<string, MuscleWeight[]>): MuscleWeight[] {
  const id = canonicalExerciseId(exerciseId, name);
  const given = extra?.[id] ?? extra?.[exerciseId];
  if (given) return given;
  const ex = exerciseById(id);
  if (!ex) return [];
  if (ex.custom) return exerciseMuscleWeights(ex);
  let w = BUILT_IN_WEIGHTS.get(id);
  if (!w) BUILT_IN_WEIGHTS.set(id, (w = exerciseMuscleWeights(ex)));
  return w;
}

const counts = (s: MapSet) => s.done && s.setType !== "warmup";

/** Days with a finished set, and whether the member has trained long enough (2 weeks) for the map. */
export function trainingSpan(sets: MapSet[], today: string, since?: string | null): { days: number; enough: boolean; first: string | null } {
  let first: string | null = since ?? null;
  for (const s of sets) if (counts(s) && s.date <= today && (!first || s.date < first)) first = s.date;
  const days = first ? daysBetween(first, today) + 1 : 0;
  return { days, enough: days >= MIN_TRAINING_DAYS, first };
}

/** The best estimated 1RM for each standard lift in the window, logged sets first, typed-in lifts as a fallback. */
export function bestLifts(input: MapInput): Map<StandardLift, LiftResult> {
  const out = new Map<StandardLift, LiftResult>();
  const consider = (lift: StandardLift, e1rmKg: number, date: string, typedIn: boolean, estimatedFrom: string | null = null) => {
    if (e1rmKg <= 0) return;
    const t = standardFor(lift, input.sex, input.age, input.bodyweightKg, input.standards);
    if (!t || input.bodyweightKg <= 0) return;
    const ratio = e1rmKg / input.bodyweightKg;
    const prev = out.get(lift);
    // A logged set always beats a typed-in number of the same strength.
    if (prev && (prev.ratio > ratio || (prev.ratio === ratio && !prev.typedIn))) return;
    const { level, score } = levelForRatio(ratio, t);
    out.set(lift, { lift, label: LIFT_LABELS[lift], e1rmKg: Math.round(e1rmKg), ratio, level, score, thresholds: t, date, typedIn, estimatedFrom });
  };
  for (const s of input.sets) {
    if (!counts(s) || s.reps < 1 || s.reps > MAX_REPS_FOR_1RM || s.date > input.today) continue;
    if (daysBetween(s.date, input.today) >= STRENGTH_WINDOW_DAYS) continue;
    const found = LIFT_OF.get(canonicalExerciseId(s.exerciseId, s.name ?? ""));
    if (!found) continue;
    const load = found.load === "load" ? s.weightKg : found.load === "plus-bodyweight" ? input.bodyweightKg + Math.max(0, s.weightKg) : input.bodyweightKg - Math.max(0, s.weightKg);
    const raw = est1RM(load, s.reps);
    // A pull-up with no help is always at least bodyweight, and one with help never is, whatever the reps suggest.
    const e1rm = found.load === "plus-bodyweight" ? Math.max(raw, input.bodyweightKg) : found.load === "minus-assist" && s.weightKg > 0 ? Math.min(raw, input.bodyweightKg * 0.99) : raw;
    consider(found.lift, e1rm, s.date, false);
  }
  for (const k of input.knownLifts ?? []) {
    if (k.reps < 1 || k.reps > MAX_REPS_FOR_1RM || k.date > input.today || daysBetween(k.date, input.today) >= STRENGTH_WINDOW_DAYS) continue;
    const swap = swapFor(k.lift, k.exerciseId);
    if (swap) {
      // An alternative: its weight becomes the lift's by the stated estimate, and the result says so.
      const load = swapLoad(k.lift, swap.exerciseId, k.weightKg, input.bodyweightKg);
      if (load === null) continue;
      const raw = est1RM(load, k.reps);
      consider(k.lift, swap.exerciseId === "assisted-pullup" ? Math.min(raw, input.bodyweightKg * 0.99) : raw, k.date, true, swap.label);
      continue;
    }
    const load = k.lift === "pull-up" ? input.bodyweightKg + Math.max(0, k.weightKg) : k.weightKg;
    consider(k.lift, k.lift === "pull-up" ? Math.max(est1RM(load, k.reps), load) : est1RM(load, k.reps), k.date, true);
  }
  return out;
}

/** Weighted sets per region for the days in [from, to]. */
export function setsByRegion(sets: MapSet[], from: string, to: string, extra?: Record<string, MuscleWeight[]>): Record<MuscleRegion, number> {
  const out = Object.fromEntries(MUSCLE_REGIONS.map((r) => [r, 0])) as Record<MuscleRegion, number>;
  for (const s of sets) {
    if (!counts(s) || s.date < from || s.date > to) continue;
    for (const w of weightsForExercise(s.exerciseId, s.name ?? "", extra)) out[w.region] += w.weight;
  }
  return out;
}

const addDays = (date: string, n: number) => new Date((dayNumber(date) + n) * DAY_MS).toISOString().slice(0, 10);

/** Whether a region's best set got better: the last 4 weeks against the 4 before. */
function progressing(input: MapInput, region: MuscleRegion): boolean {
  const best = (from: string, to: string) => {
    let top = 0;
    for (const s of input.sets) {
      if (!counts(s) || s.date < from || s.date > to) continue;
      const main = weightsForExercise(s.exerciseId, s.name ?? "", input.weights).some((w) => w.region === region && w.weight >= 1);
      if (!main) continue;
      // Weighted sets by estimated 1RM, bodyweight and timed sets by reps.
      top = Math.max(top, s.weightKg > 0 ? est1RM(s.weightKg, Math.min(s.reps, 30)) : s.reps / 100);
    }
    return top;
  };
  const recent = best(addDays(input.today, -27), input.today);
  const before = best(addDays(input.today, -55), addDays(input.today, -28));
  return before > 0 && recent > before;
}

/** Volume level: Intermediate at 3 sets a week, Advanced at 6 and progressing, Elite at 10, progressing, for 8 weeks. */
export const VOLUME_STEPS = { intermediate: 3, advanced: 6, elite: 10 } as const;

function volumeRegion(input: MapInput, region: MuscleRegion, span: { days: number; enough: boolean }): RegionResult {
  const base = { region, label: REGION_LABELS[region], basis: "volume" as const, lifts: [], typedInOnly: false, estimated: false };
  const weekly = setsByRegion(input.sets, addDays(input.today, -27), input.today, input.weights)[region] / 4;
  if (!span.enough) return { ...base, status: "not-enough", level: null, score: 0, weeklySets: weekly, next: NOT_ENOUGH_DATA() };
  const up = progressing(input, region);
  const longEnough = span.days >= 56;
  let level: StrengthLevel = "beginner";
  if (weekly >= VOLUME_STEPS.intermediate) level = "intermediate";
  if (weekly >= VOLUME_STEPS.advanced && up) level = "advanced";
  if (weekly >= VOLUME_STEPS.elite && up && longEnough) level = "elite";
  const score =
    level === "elite" ? 4 : level === "advanced" ? 3 + Math.min(0.99, (weekly - VOLUME_STEPS.advanced) / (VOLUME_STEPS.elite - VOLUME_STEPS.advanced)) : level === "intermediate" ? 2 + Math.min(0.99, (weekly - VOLUME_STEPS.intermediate) / (VOLUME_STEPS.advanced - VOLUME_STEPS.intermediate)) : 1 + Math.min(0.99, weekly / VOLUME_STEPS.intermediate);
  const next =
    level === "beginner" ? tx("train:muscleMap.setsAWeekFor4", { intermediate: VOLUME_STEPS.intermediate })
    : level === "intermediate" ? tx("train:muscleMap.setsAWeekAndBeat", { advanced: VOLUME_STEPS.advanced })
    : level === "advanced" ? tx("train:muscleMap.setsAWeekFor8", { elite: VOLUME_STEPS.elite })
    : tx("train:muscleMap.eliteKeepSetsAWeek", { elite: VOLUME_STEPS.elite });
  return { ...base, status: "level", level, score, weeklySets: weekly, next };
}

function strengthRegion(input: MapInput, region: MuscleRegion, lifts: Map<StandardLift, LiftResult>, span: { enough: boolean }): RegionResult {
  const base = { region, label: REGION_LABELS[region], basis: "strength" as const, weeklySets: 0, estimated: false };
  const keys = REGION_KEY_LIFTS[region];
  const found = keys.map((k) => lifts.get(k)).filter((l): l is LiftResult => Boolean(l)).sort((a, b) => b.score - a.score);
  const typedInOnly = found.length > 0 && found.every((l) => l.typedIn);
  // Typed-in lifts fill the map on day one. Logged sets need 2 weeks of training first.
  const usable = span.enough ? found : found.filter((l) => l.typedIn);
  if (!usable.length) {
    if (!span.enough) return { ...base, status: "not-enough", level: null, score: 0, lifts: [], next: NOT_ENOUGH_DATA(), typedInOnly: false };
    const first = LIFT_LABELS[keys[0]!];
    return { ...base, status: "needs-lift", level: null, score: 0, lifts: [], next: tx("train:muscleMap.logAToSeeYour", { first: first.toLowerCase() }), typedInOnly: false };
  }
  const best = usable[0]!;
  const up = nextLevel(best.level);
  const next = up ? tx("train:muscleMap.xBodyweightFor", { label: best.label, ratio: formatRatio(best.thresholds[up]), value: LEVEL_LABELS[up] }) : tx("train:muscleMap.eliteKeepYourAboveX", { label: best.label.toLowerCase(), ratio: formatRatio(best.thresholds.elite) });
  return { ...base, status: "level", level: best.level, score: best.score, lifts: usable, next, typedInOnly: usable.every((l) => l.typedIn) && typedInOnly, estimated: usable.filter((l) => l.level === best.level).every((l) => isEstimatedLift(l.lift)) };
}

/** Every region's result. */
export function muscleMap(input: MapInput): RegionResult[] {
  const span = trainingSpan(input.sets, input.today, input.trainingSince);
  const lifts = bestLifts(input);
  return MUSCLE_REGIONS.map((r) => (VOLUME_REGIONS.includes(r) ? volumeRegion(input, r, span) : strengthRegion(input, r, lifts, span)));
}

export const LEVEL_INDEX: Record<StrengthLevel, number> = { beginner: 1, intermediate: 2, advanced: 3, elite: 4 };
export const levelFromIndex = (i: number): StrengthLevel | null => STRENGTH_LEVELS[i - 1] ?? null;

// ---------------------------------------------------------------- This week

/** A planned session this week and where it stands, from weekSchedule. */
export type WeekSession = Pick<ScheduledSession, "status"> & { day: { exercises: ReadonlyArray<{ id: string; name: string; sets: number }> } };

/**
 * "behind": a planned session that trains it was missed. "to-come": its sessions are still ahead this week.
 * "trained": it has sets this week and no missed session.
 */
export type WeekStatus = "behind" | "trained" | "to-come" | "none";

export const WEEK_STATUS_LABELS: Record<Exclude<WeekStatus, "none">, string> = { get behind() { return tx("train:muscleMap.behind"); }, get trained() { return tx("train:muscleMap.trained"); }, get "to-come"() { return tx("train:muscleMap.stillToCome"); } };

export type WeekRegion = {
  region: MuscleRegion;
  label: string;
  /** Sets done, counting secondary muscles as half. Show it with setsText. */
  done: number;
  /** The plan's sets for the whole week, counted the same way. */
  target: number;
  status: WeekStatus;
  /** Planned in a session that is done this week, but given no sets: the week is not “on track” for it. */
  skipped: boolean;
};

/** Monday of the week a date is in. */
export function weekStart(date: string): string {
  const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -weekday);
}

/**
 * Sets per region this week (its first day to today) against the plan's sessions, and where each region stands.
 * `from` is the first day that counts (weekWindow's countFrom); Monday of this week when not given.
 */
export function weekByRegion(sets: MapSet[], sessions: readonly WeekSession[] | null, today: string, extra?: Record<string, MuscleWeight[]>, from = weekStart(today)): WeekRegion[] {
  const done = setsByRegion(sets, from, today, extra);
  const zero = () => Object.fromEntries(MUSCLE_REGIONS.map((r) => [r, 0])) as Record<MuscleRegion, number>;
  const planned = { done: zero(), missed: zero(), ahead: zero() };
  for (const s of sessions ?? []) {
    // A session from before the plan began was never part of this week.
    if (s.status === "before") continue;
    const bucket = s.status === "done" ? planned.done : s.status === "missed" ? planned.missed : planned.ahead;
    for (const ex of s.day.exercises) for (const w of weightsForExercise(ex.id, ex.name, extra)) bucket[w.region] += w.weight * ex.sets;
  }
  return MUSCLE_REGIONS.map((r) => {
    const due = planned.done[r] + planned.missed[r];
    // Sets from other workouts can make up for a missed session.
    const behind = planned.missed[r] > 0 && done[r] + 0.25 < due;
    // Skipped: a done session planned it, but it got less than that session asked of it (capped at one set). So a
    // session done as planned never skips anything, even a muscle a 1-set exercise works only as a secondary (0.5).
    // One definition for the map and the line: a skipped muscle is never coloured Trained.
    const skipped = !behind && planned.done[r] > 0 && done[r] < Math.min(1, planned.done[r]);
    const status: WeekStatus = behind ? "behind" : skipped ? "none" : planned.ahead[r] > 0 && planned.done[r] === 0 ? "to-come" : done[r] > 0 ? "trained" : "none";
    return { region: r, label: REGION_LABELS[r], done: done[r], target: due + planned.ahead[r], status, skipped };
  });
}

/**
 * Sets in whole numbers: "2 of 11 sets", "about 2 of 11 sets" when half sets were rounded. A muscle that has
 * started never shows 0, and one short of its target never shows the target.
 */
export function setsText(done: number, target: number): string {
  const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
  const about = whole(done) && whole(target) ? "" : "about ";
  const to = Math.round(target);
  let n = Math.round(done);
  if (done > 0) n = Math.max(1, n);
  if (target > 0 && done < target && to > 1) n = Math.min(n, to - 1);
  if (target <= 0) return tx("train:muscleMap.set", { count: n, about });
  return tx("train:muscleMap.ofSet", { count: to, about, n });
}

const listLabels = (rows: readonly WeekRegion[], n = 3) => {
  const named = rows.slice(0, n).map((r) => r.label.toLowerCase());
  const more = rows.length - named.length;
  if (more > 0) return tx("train:muscleMap.andMore", { named: named.join(", "), more });
  return named.length > 1 ? tx("train:muscleMap.and", { named: named.slice(0, -1).join(", "), value: named[named.length - 1] }) : (named[0] ?? "");
};

/**
 * One line for the This week view: what a missed session left behind, else what a done session left out, else how
 * many muscles are still to come. “On track” only when every muscle planned so far has had sets.
 */
export function weekSummary(week: readonly WeekRegion[]): string {
  if (!week.some((r) => r.target > 0 || r.done > 0)) return tx("train:muscleMap.noSetsThisWeekYet");
  const behind = week.filter((r) => r.status === "behind").sort((a, b) => b.target - b.done - (a.target - a.done));
  const ahead = week.filter((r) => r.status === "to-come").length;
  const ahead1 = tx("train:muscleMap.muscleStillToCome", { count: ahead });
  if (behind.length) return tx("train:muscleMap.behindAfterAMissedSession", { listLabels: listLabels(behind), value: ahead ? ` ${ahead1}` : "" });
  const skipped = week.filter((r) => r.skipped);
  if (skipped.length) return tx("train:muscleMap.plannedNotTrained", { listLabels: listLabels(skipped), value: ahead ? ` ${ahead1}` : "" });
  if (ahead) return week.some((r) => r.status === "trained") ? tx("train:muscleMap.onTrackStillToCome", { count: ahead }) : ahead1;
  return tx("train:muscleMap.onTrackEveryPlannedMuscle");
}

// ---------------------------------------------------------------- Suggestions

/** Up to `n` exercises for a region: its key lifts first, then ones the member has done, then the rest of the library. */
export function suggestedExercises(region: MuscleRegion, sets: MapSet[], n = 3, library: readonly Exercise[] = EXERCISES): Exercise[] {
  const done = new Set(sets.filter(counts).map((s) => canonicalExerciseId(s.exerciseId, s.name ?? "")));
  const keyIds = new Set(REGION_KEY_LIFTS[region].flatMap((l) => LIFT_EXERCISES[l].map((e) => e.id)));
  const main = library.filter((ex) => ex.type !== "cardio" && ex.type !== "mobility" && exerciseMuscleWeights(ex).some((w) => w.region === region && w.weight >= 1));
  const rank = (ex: Exercise) => (keyIds.has(ex.id) && main.includes(ex) ? 0 : done.has(ex.id) ? 1 : ex.difficulty === "beginner" ? 2 : 3);
  return [...main].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, n);
}

// ---------------------------------------------------------------- Level-ups

export const LEVEL_UP_XP: Record<Exclude<StrengthLevel, "beginner">, number> = { intermediate: 25, advanced: 50, elite: 100 };
export const LEVEL_BADGES: Record<Exclude<StrengthLevel, "beginner">, string> = { intermediate: "muscle-intermediate", advanced: "muscle-advanced", elite: "muscle-elite" };

/** Levels that count for the game: from logged sets only, never typed-in lifts. */
export function earnedLevels(input: MapInput): Partial<Record<MuscleRegion, StrengthLevel>> {
  const out: Partial<Record<MuscleRegion, StrengthLevel>> = {};
  for (const r of muscleMap({ ...input, knownLifts: [] })) if (r.status === "level" && r.level) out[r.region] = r.level;
  return out;
}

// ---------------------------------------------------------------- For the screens

/** Every logged set of finished workouts, flattened for the map. */
export function mapSetsFromWorkouts(workouts: readonly WorkoutEntry[]): MapSet[] {
  return workouts.flatMap((w) => w.exercises.flatMap((e) => e.sets.map((s) => ({ date: w.date, exerciseId: e.exerciseId, name: e.name, weightKg: s.weightKg, reps: s.reps, done: s.done, setType: s.setType }))));
}

/** The body diagram's part names (react-native-body-highlighter 3.x). Shoulders are one part, split by side. */
export type DiagramPart = "chest" | "deltoids" | "trapezius" | "upper-back" | "lower-back" | "biceps" | "triceps" | "forearm" | "abs" | "obliques" | "gluteal" | "quadriceps" | "hamstring" | "adductors" | "calves";

/** The region a diagram part stands for on one side of the body. Abductors have no part of their own: they are in the list. */
export function regionForPart(part: string, side: "front" | "back"): MuscleRegion | null {
  if (part === "deltoids") return side === "front" ? "front-deltoids" : "back-deltoids";
  if (part === "adductors") return "adductor";
  return (MUSCLE_REGIONS as readonly string[]).includes(part) && part !== "abductors" ? (part as MuscleRegion) : null;
}

/** The diagram part a region is drawn on, and which side shows it. */
export function partForRegion(region: MuscleRegion): { part: DiagramPart; side: "front" | "back" | "both" } | null {
  const back: MuscleRegion[] = ["back-deltoids", "upper-back", "lower-back", "triceps", "gluteal", "hamstring", "trapezius", "calves"];
  if (region === "abductors") return null;
  if (region === "front-deltoids") return { part: "deltoids", side: "front" };
  if (region === "back-deltoids") return { part: "deltoids", side: "back" };
  if (region === "adductor") return { part: "adductors", side: "both" };
  const both: MuscleRegion[] = ["trapezius", "forearm", "calves", "obliques"];
  return { part: region as DiagramPart, side: both.includes(region) ? "both" : back.includes(region) ? "back" : "front" };
}

// ---------------------------------------------------------------- Best lifts typed in

/** The lifts asked for in “Know your best lifts?”: enough to fill most of the map on day one. */
export const ONBOARDING_LIFTS: readonly StandardLift[] = ["squat", "bench", "deadlift", "overhead-press", "pull-up"];

/** What the weight field means for each lift. Pull-ups take the weight added on a belt, 0 for bodyweight. */
export const KNOWN_LIFT_HINT: Partial<Record<StandardLift, string>> = { get "pull-up"() { return tx("train:muscleMap.addedWeight0ForBodyweight"); } };

/** A row may be for an alternative to the lift (the swap buttons), by exercise id. */
export type KnownLiftForm = Partial<Record<StandardLift, { weight: string; reps: string; exerciseId?: string }>>;

export type OnboardingLift = "squat" | "bench" | "deadlift" | "overhead-press" | "pull-up";

/**
 * A swap button's choice: the lift itself first, then alternatives for people who train with other kit. `estimate`
 * says, in plain words, how the weight typed becomes the lift's. These are rough rules of thumb, not measured
 * conversions, so anything worked out from them is labelled an estimate (PLAN_ENGINE.md, Lift swaps).
 */
export type LiftSwap = {
  exerciseId: string;
  label: string;
  /** What to type in the weight box, when it is not the barbell weight. */
  hint: string | null;
  estimate: string | null;
  /** The lift's load for the same reps: weight × factor (per dumbbell: one dumbbell × factor), or for pull-ups the
   * total load (bodyweight included). Where lift-estimates.ts links the two lifts, the ratio is the same (a test checks). */
  convert: { per: "load" | "dumbbell"; factor: number } | { per: "pulldown"; share: number } | { per: "assist" } | null;
};

export const LIFT_SWAPS: Record<OnboardingLift, readonly LiftSwap[]> = {
  bench: [
    { exerciseId: "bench-press", get label() { return tx("train:muscleMap.benchPress"); }, hint: null, estimate: null, convert: null },
    { exerciseId: "db-bench-press", get label() { return tx("train:muscleMap.flatDumbbellPress"); }, get hint() { return tx("train:muscleMap.weightOfOneDumbbell"); }, get estimate() { return tx("train:muscleMap.eachDumbbellIsTakenAs"); }, convert: { per: "dumbbell", factor: 1 / 0.37 } },
    { exerciseId: "machine-chest-press", get label() { return tx("train:muscleMap.machineChestPress"); }, get hint() { return tx("train:muscleMap.theWeightOnTheStack"); }, get estimate() { return tx("train:muscleMap.machinesVaryABarbellBench"); }, convert: { per: "load", factor: 0.85 } },
  ],
  squat: [
    { exerciseId: "back-squat", get label() { return tx("train:muscleMap.squat"); }, hint: null, estimate: null, convert: null },
    { exerciseId: "hack-squat", get label() { return tx("train:muscleMap.hackSquat"); }, get hint() { return tx("train:muscleMap.thePlatesOnTheSled"); }, get estimate() { return tx("train:muscleMap.aBackSquatIsTaken"); }, convert: { per: "load", factor: 0.8 } },
    { exerciseId: "leg-press", get label() { return tx("train:muscleMap.legPress"); }, get hint() { return tx("train:muscleMap.thePlatesOnTheSled"); }, get estimate() { return tx("train:muscleMap.aBackSquatIsTaken2"); }, convert: { per: "load", factor: 0.4 } },
  ],
  deadlift: [
    { exerciseId: "conv-deadlift", get label() { return tx("train:muscleMap.deadlift"); }, hint: null, estimate: null, convert: null },
    { exerciseId: "trap-bar-deadlift", get label() { return tx("train:muscleMap.trapBarDeadlift"); }, hint: null, get estimate() { return tx("train:muscleMap.aDeadliftIsTakenAs"); }, convert: { per: "load", factor: 0.9 } },
    { exerciseId: "rdl", get label() { return tx("train:muscleMap.romanianDeadlift"); }, hint: null, get estimate() { return tx("train:muscleMap.aRomanianDeadliftIsTaken"); }, convert: { per: "load", factor: 1 / 0.7 } },
  ],
  "overhead-press": [
    { exerciseId: "ohp", get label() { return tx("train:muscleMap.overheadPress"); }, hint: null, estimate: null, convert: null },
    { exerciseId: "seated-db-press", get label() { return tx("train:muscleMap.dumbbellShoulderPress"); }, get hint() { return tx("train:muscleMap.weightOfOneDumbbell"); }, get estimate() { return tx("train:muscleMap.eachDumbbellIsTakenAs2"); }, convert: { per: "dumbbell", factor: 1 / 0.38 } },
  ],
  "pull-up": [
    { exerciseId: "neutral-pullup", get label() { return tx("train:muscleMap.pullUp"); }, get hint() { return tx("train:muscleMap.addedWeight0ForBodyweight"); }, estimate: null, convert: null },
    { exerciseId: "lat-pulldown", get label() { return tx("train:muscleMap.latPulldown"); }, get hint() { return tx("train:muscleMap.theWeightOnTheStack"); }, get estimate() { return tx("train:muscleMap.aPulldownOfAbout90"); }, convert: { per: "pulldown", share: 0.9 } },
    { exerciseId: "assisted-pullup", get label() { return tx("train:muscleMap.assistedPullUp"); }, get hint() { return tx("train:muscleMap.theHelpIn", { unit: METRIC.weight }); }, get estimate() { return tx("train:muscleMap.yourBodyweightLessTheHelp"); }, convert: { per: "assist" } },
  ],
};

const isOnboardingLift = (l: StandardLift): l is OnboardingLift => l in LIFT_SWAPS;

/** The alternative a row is for, or null when it is the lift itself (or unknown). */
export function swapFor(lift: StandardLift, exerciseId: string | null | undefined): LiftSwap | null {
  if (!exerciseId || !isOnboardingLift(lift)) return null;
  const swap = LIFT_SWAPS[lift].find((s) => s.exerciseId === exerciseId);
  return swap?.convert ? swap : null;
}

/**
 * An alternative's weight as the lift's load for the same reps (pull-ups: bodyweight included). Null when it cannot
 * be worked out: a pull-up estimate needs a bodyweight.
 */
export function swapLoad(lift: StandardLift, exerciseId: string, weightKg: number, bodyweightKg: number): number | null {
  const c = swapFor(lift, exerciseId)?.convert;
  if (!c) return null;
  if (c.per === "load") return weightKg * c.factor;
  if (c.per === "dumbbell") return weightKg * c.factor;
  if (bodyweightKg <= 0) return null;
  if (c.per === "pulldown") return weightKg / c.share;
  return Math.max(1, bodyweightKg - weightKg);
}

/**
 * “Estimate from your leg press: squat about 102.5 kg for 5.” Null for the lift itself or when it cannot be worked out.
 * In pounds the estimate reads to the nearest 5 lb (kilos keep their 2.5 kg) and the added weight in whole pounds.
 * Display only: the estimate is worked out in kg.
 */
export function swapEstimateLine(lift: StandardLift, exerciseId: string | null | undefined, weightKg: number, reps: number, bodyweightKg: number, unit: WeightUnit = "kg"): string | null {
  const swap = swapFor(lift, exerciseId);
  // No weight, no estimate: only an assisted pull-up can have 0 kg (no help on the day).
  if (!swap || !(reps >= 1) || !(weightKg > 0 || (weightKg === 0 && swap.exerciseId === "assisted-pullup"))) return null;
  const load = swapLoad(lift, swap.exerciseId, weightKg, bodyweightKg);
  if (load === null) return lift === "pull-up" ? tx("train:muscleMap.addYourWeightToEstimate") : null;
  const name = LIFT_LABELS[lift].toLowerCase();
  if (lift === "pull-up") {
    const added = Math.round(load - bodyweightKg);
    const shown = unit === "kg" ? added : Math.max(1, Math.round(inWeightUnit(load - bodyweightKg, unit)));
    const what = added > 0 ? tx("train:muscleMap.aPullUpWithAbout", { weight: weightWithUnit(shown, unit) }) : added >= 0 ? tx("train:muscleMap.aBodyweightPullUp") : tx("train:muscleMap.aPullUpWithSome");
    return tx("train:muscleMap.estimateFromYourRep", { count: reps, label: swap.label.toLowerCase(), what });
  }
  const value = unit === "kg" ? Math.round(load / 2.5) * 2.5 : Math.round(inWeightUnit(load, unit) / 5) * 5;
  return tx("train:muscleMap.estimateFromYourAbout", { label: swap.label.toLowerCase(), name, weight: weightWithUnit(value, unit), reps });
}

/**
 * The assisted pull-up's hint and estimate in plainer words (follow-ups 22): “How much the machine helps, in lb” and
 * “Your bodyweight minus that help is the load you pull.” Progress and Train settings only: onboarding keeps main's
 * words (liftSwapHint and the swap's own estimate) until the owner approves a change there. Other swaps as they are.
 */
export function revisedSwapWords(swap: Pick<LiftSwap, "exerciseId" | "hint" | "estimate">, unit: WeightUnit = "kg"): { hint: string | null; estimate: string | null } {
  if (swap.exerciseId !== "assisted-pullup") return { hint: liftSwapHint(swap, unit), estimate: swap.estimate };
  return { hint: tx("train:muscleMap.howMuchTheMachineHelpsIn", { unit }), estimate: tx("train:muscleMap.yourBodyweightMinusThatHelp") };
}

/** The hint under a swap's weight box, in the member's unit: only the assisted pull-up's names one. */
export function liftSwapHint(swap: Pick<LiftSwap, "exerciseId" | "hint">, unit: WeightUnit = "kg"): string | null {
  return swap.exerciseId === "assisted-pullup" ? tx("train:muscleMap.theHelpIn", { unit }) : swap.hint;
}

/**
 * A best-lifts weight mistake as the member reads it. knownLiftsFromForm says “Enter a weight in kg.” (its answers are
 * in kg); in pounds the form asks for pounds. A weight of 0 or less was typed, so it says “Enter a weight above 0.”
 * instead, in either unit. `weight` is the row's weight as the form holds it (kg). Any other mistake is unchanged.
 */
export function liftErrorIn(error: string | undefined, unit: WeightUnit = "kg", weight?: string): string | undefined {
  if (error !== tx("train:muscleMap.enterAWeightIn", { unit: METRIC.weight })) return error;
  const typed = weight?.trim() ? Number(weight.replace(",", ".")) : Number.NaN;
  if (Number.isFinite(typed) && typed <= 0) return tx("train:muscleMap.enterAWeightAbove0");
  return unit !== "kg" ? tx("train:muscleMap.enterAWeightIn", { unit }) : error;
}

/** What was typed for each exercise chip while the best lifts form is open, by lift and exercise (liftChipSwap). */
export type LiftChipMemory = Readonly<Record<string, { weight: string; reps: string }>>;

/**
 * A lift's row after its exercise chip changes, in Progress and Train settings. The number in the box means something
 * different on each chip (the barbell total, one dumbbell, the stack, the sled's plates, added weight, the machine's
 * help), so nothing typed for one chip is ever carried to another. Instead each chip remembers its own: the row being
 * left is kept in `memory`, and the chip chosen shows what was typed for it earlier while the form is open, or empty
 * boxes the first time, as on main. Save takes only the chosen chip's row (knownLiftsFromForm); an empty one is left
 * out, so the lift saved before is kept. Onboarding does not use this: it clears the boxes, as on main.
 */
export function liftChipSwap(memory: LiftChipMemory, lift: StandardLift, row: KnownLiftForm[StandardLift], exerciseId: string): { memory: LiftChipMemory; row: { weight: string; reps: string; exerciseId: string } } {
  const first = (LIFT_SWAPS as Partial<Record<StandardLift, readonly LiftSwap[]>>)[lift]?.[0]?.exerciseId ?? "";
  const leaving = row?.exerciseId ?? first;
  const kept: LiftChipMemory = { ...memory, [`${lift}:${leaving}`]: { weight: row?.weight ?? "", reps: row?.reps ?? "" } };
  const back = kept[`${lift}:${exerciseId}`];
  return { memory: kept, row: { weight: back?.weight ?? "", reps: back?.reps ?? "", exerciseId } };
}

/**
 * The line under a lift whose other exercise chips hold numbers typed while the form is open (liftChipSwap keeps them
 * aside), so the member knows before Save that only the selected exercise is saved and where the other numbers are.
 * Null when no other chip of the lift holds a weight or reps. `row` is the lift's row as shown (its chip selected).
 */
export function liftNumbersAsideLine(memory: LiftChipMemory, lift: StandardLift, row: KnownLiftForm[StandardLift]): string | null {
  const swaps = (LIFT_SWAPS as Partial<Record<StandardLift, readonly LiftSwap[]>>)[lift] ?? [];
  const selected = row?.exerciseId ?? swaps[0]?.exerciseId;
  const aside = swaps.filter((s) => s.exerciseId !== selected && (memory[`${lift}:${s.exerciseId}`]?.weight.trim() || memory[`${lift}:${s.exerciseId}`]?.reps.trim()));
  if (!aside.length) return null;
  return tx("train:muscleMap.onlySelectedIsSaved", { count: aside.length, exercise: aside[0]!.label });
}

/**
 * Whether the best lifts form has anything to save: a weight or reps typed on a selected chip. Numbers typed on a chip
 * that is not selected are not sent (liftChipSwap keeps them aside), so with every selected row empty Save would send
 * nothing, and it stays off rather than saying the map was updated.
 */
export function liftFormHasSomething(form: KnownLiftForm): boolean {
  return ONBOARDING_LIFTS.some((lift) => !!(form[lift]?.weight.trim() || form[lift]?.reps.trim()));
}

/**
 * Whether the best lifts form holds changes not saved: a weight, reps or exercise that differs from what it opened
 * with. An empty row and a missing one are the same; so are the main lift chosen and none chosen (`firstChoice`).
 */
export function liftFormChanged(saved: KnownLiftForm, now: KnownLiftForm): boolean {
  const lifts = new Set([...Object.keys(saved), ...Object.keys(now)] as StandardLift[]);
  const exercise = (lift: StandardLift, row: KnownLiftForm[StandardLift]) => row?.exerciseId ?? (LIFT_SWAPS as Partial<Record<StandardLift, readonly LiftSwap[]>>)[lift]?.[0]?.exerciseId ?? "";
  for (const lift of lifts) {
    const a = saved[lift];
    const b = now[lift];
    if ((a?.weight ?? "") !== (b?.weight ?? "") || (a?.reps ?? "") !== (b?.reps ?? "")) return true;
    if (exercise(lift, a) !== exercise(lift, b)) return true;
  }
  return false;
}

/**
 * The best-lifts mistakes still shown after the form changes (Progress and Train settings; onboarding keeps main's
 * clear-all). A lift's mistake goes once that lift's own row changes (its weight, reps or exercise), as a field's error
 * goes when it is edited. Every other lift's mistake stays, so a tap on another lift's chip never hides a 0 that is
 * still in its box. Save checks the whole form again.
 */
export function liftErrorsAfterChange<E extends string>(before: KnownLiftForm, after: KnownLiftForm, errors: Partial<Record<StandardLift, E>>): Partial<Record<StandardLift, E>> {
  const same = (a: KnownLiftForm[StandardLift], b: KnownLiftForm[StandardLift]) =>
    (a?.weight ?? "") === (b?.weight ?? "") && (a?.reps ?? "") === (b?.reps ?? "") && (a?.exerciseId ?? "") === (b?.exerciseId ?? "");
  const kept: Partial<Record<StandardLift, E>> = {};
  for (const [lift, error] of Object.entries(errors) as Array<[StandardLift, E | undefined]>) {
    if (error !== undefined && same(before[lift], after[lift])) kept[lift] = error;
  }
  return kept;
}

/**
 * Turns the form into lifts to save. Empty rows are skipped. Reps run from 1 to 10, weights up to 500 kg; a row
 * with only one of the two filled, or out of range, comes back as an error for that lift.
 */
export function knownLiftsFromForm(form: KnownLiftForm): { lifts: Array<{ lift: StandardLift; weightKg: number; reps: number; exerciseId?: string }>; errors: Partial<Record<StandardLift, string>> } {
  const lifts: Array<{ lift: StandardLift; weightKg: number; reps: number; exerciseId?: string }> = [];
  const errors: Partial<Record<StandardLift, string>> = {};
  for (const lift of ONBOARDING_LIFTS) {
    const row = form[lift];
    const w = row?.weight.trim() ?? "";
    const r = row?.reps.trim() ?? "";
    if (!w && !r) continue;
    const weightKg = Number(w.replace(",", "."));
    const reps = Number(r);
    const swap = swapFor(lift, row?.exerciseId);
    // A bodyweight pull-up is 0 added, and an assisted one may have no help on the day.
    const zeroOk = (lift === "pull-up" && !swap) || swap?.exerciseId === "assisted-pullup";
    const minWeight = zeroOk ? 0 : 1;
    if (!w || !Number.isFinite(weightKg) || weightKg < minWeight || weightKg > 500) errors[lift] = lift === "pull-up" && !swap ? tx("train:muscleMap.enterTheAddedWeightOr") : tx("train:muscleMap.enterAWeightIn", { unit: METRIC.weight });
    else if (!r || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS_FOR_1RM) errors[lift] = tx("train:muscleMap.enter1ToReps", { MAX_REPS_FOR_1RM });
    else lifts.push({ lift, weightKg: Math.round(weightKg * 4) / 4, reps, ...(swap ? { exerciseId: swap.exerciseId } : {}) });
  }
  return { lifts, errors };
}
