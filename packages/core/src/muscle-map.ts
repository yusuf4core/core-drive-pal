// The muscle map: a level for each body region, the lifts behind it, what the next level needs, this week's sets
// against the plan, and exercises to try. game-sync runs the same rules after each workout to write muscle_levels
// and award level-ups (game-replay.ts), so the app and the server never disagree.
//
// Strength regions: estimated 1RM from the best working set (12 reps or fewer) in the last 90 days, on the region's
// key lifts, as a multiple of bodyweight, against strength-standards.ts for the member's sex, age and bodyweight.
// A region takes its best key lift.
// Volume regions (abs, obliques, forearms, calves) have no fair strength test. They use weekly sets (primary muscles
// count 1, secondary 0.5) and whether the member is progressing: "Based on your training, not a strength test".
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { canonicalExerciseId, EXERCISES, exerciseById, type Exercise } from "./exercises.ts";
import type { Sex } from "./goals.ts";
import { exerciseMuscleWeights, MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion, type MuscleWeight } from "./muscle-regions.ts";
import { est1RM, type WorkoutEntry } from "./programmes.ts";
import { LIFT_LABELS, LEVEL_LABELS, levelForRatio, nextLevel, standardFor, STRENGTH_LEVELS, type StandardLift, type StrengthLevel, type Thresholds } from "./strength-standards.ts";

export const VOLUME_REGIONS: readonly MuscleRegion[] = ["abs", "obliques", "forearm", "calves"];
export const VOLUME_BASIS_NOTE = "Based on your training, not a strength test";
export const NOT_ENOUGH_DATA = "Log 2 weeks of training to see this";
export const STRENGTH_WINDOW_DAYS = 90;
export const MIN_TRAINING_DAYS = 14;
export const MAX_REPS_FOR_1RM = 12;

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
export type KnownLift = { lift: StandardLift; weightKg: number; reps: number; date: string };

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
  const consider = (lift: StandardLift, e1rmKg: number, date: string, typedIn: boolean) => {
    if (e1rmKg <= 0) return;
    const t = standardFor(lift, input.sex, input.age, input.bodyweightKg);
    if (!t || input.bodyweightKg <= 0) return;
    const ratio = e1rmKg / input.bodyweightKg;
    const prev = out.get(lift);
    // A logged set always beats a typed-in number of the same strength.
    if (prev && (prev.ratio > ratio || (prev.ratio === ratio && !prev.typedIn))) return;
    const { level, score } = levelForRatio(ratio, t);
    out.set(lift, { lift, label: LIFT_LABELS[lift], e1rmKg: Math.round(e1rmKg), ratio, level, score, thresholds: t, date, typedIn });
  };
  for (const s of input.sets) {
    if (!counts(s) || s.reps < 1 || s.reps > MAX_REPS_FOR_1RM || s.date > input.today) continue;
    if (daysBetween(s.date, input.today) >= STRENGTH_WINDOW_DAYS) continue;
    const found = LIFT_OF.get(canonicalExerciseId(s.exerciseId, s.name ?? ""));
    if (!found) continue;
    const load = found.load === "load" ? s.weightKg : found.load === "plus-bodyweight" ? input.bodyweightKg + Math.max(0, s.weightKg) : input.bodyweightKg - Math.max(0, s.weightKg);
    consider(found.lift, est1RM(load, s.reps), s.date, false);
  }
  for (const k of input.knownLifts ?? []) {
    if (k.reps < 1 || k.reps > MAX_REPS_FOR_1RM || k.date > input.today || daysBetween(k.date, input.today) >= STRENGTH_WINDOW_DAYS) continue;
    const load = k.lift === "pull-up" ? input.bodyweightKg + Math.max(0, k.weightKg) : k.weightKg;
    consider(k.lift, est1RM(load, k.reps), k.date, true);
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
  const base = { region, label: REGION_LABELS[region], basis: "volume" as const, lifts: [], typedInOnly: false };
  const weekly = setsByRegion(input.sets, addDays(input.today, -27), input.today, input.weights)[region] / 4;
  if (!span.enough) return { ...base, status: "not-enough", level: null, score: 0, weeklySets: weekly, next: NOT_ENOUGH_DATA };
  const up = progressing(input, region);
  const longEnough = span.days >= 56;
  let level: StrengthLevel = "beginner";
  if (weekly >= VOLUME_STEPS.intermediate) level = "intermediate";
  if (weekly >= VOLUME_STEPS.advanced && up) level = "advanced";
  if (weekly >= VOLUME_STEPS.elite && up && longEnough) level = "elite";
  const score =
    level === "elite" ? 4 : level === "advanced" ? 3 + Math.min(0.99, (weekly - VOLUME_STEPS.advanced) / (VOLUME_STEPS.elite - VOLUME_STEPS.advanced)) : level === "intermediate" ? 2 + Math.min(0.99, (weekly - VOLUME_STEPS.intermediate) / (VOLUME_STEPS.advanced - VOLUME_STEPS.intermediate)) : 1 + Math.min(0.99, weekly / VOLUME_STEPS.intermediate);
  const next =
    level === "beginner" ? `${VOLUME_STEPS.intermediate} sets a week for 4 weeks for Intermediate`
    : level === "intermediate" ? `${VOLUME_STEPS.advanced} sets a week, and beat a best set, for Advanced`
    : level === "advanced" ? `${VOLUME_STEPS.elite} sets a week for 8 weeks, still progressing, for Elite`
    : `Elite. Keep ${VOLUME_STEPS.elite} sets a week going`;
  return { ...base, status: "level", level, score, weeklySets: weekly, next };
}

function strengthRegion(input: MapInput, region: MuscleRegion, lifts: Map<StandardLift, LiftResult>, span: { enough: boolean }): RegionResult {
  const base = { region, label: REGION_LABELS[region], basis: "strength" as const, weeklySets: 0 };
  const keys = REGION_KEY_LIFTS[region];
  const found = keys.map((k) => lifts.get(k)).filter((l): l is LiftResult => Boolean(l)).sort((a, b) => b.score - a.score);
  const typedInOnly = found.length > 0 && found.every((l) => l.typedIn);
  // Typed-in lifts fill the map on day one. Logged sets need 2 weeks of training first.
  const usable = span.enough ? found : found.filter((l) => l.typedIn);
  if (!usable.length) {
    if (!span.enough) return { ...base, status: "not-enough", level: null, score: 0, lifts: [], next: NOT_ENOUGH_DATA, typedInOnly: false };
    const first = LIFT_LABELS[keys[0]!];
    return { ...base, status: "needs-lift", level: null, score: 0, lifts: [], next: `Log a ${first.toLowerCase()} to see your level`, typedInOnly: false };
  }
  const best = usable[0]!;
  const up = nextLevel(best.level);
  const next = up ? `${best.label} ${formatRatio(best.thresholds[up])} x bodyweight for ${LEVEL_LABELS[up]}` : `Elite. Keep your ${best.label.toLowerCase()} above ${formatRatio(best.thresholds.elite)} x bodyweight`;
  return { ...base, status: "level", level: best.level, score: best.score, lifts: usable, next, typedInOnly: usable.every((l) => l.typedIn) && typedInOnly };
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

export type PlanDay = { dayLabel: string; exercises: Array<{ id: string; name: string; sets: number }> };

export type WeekRegion = {
  region: MuscleRegion;
  label: string;
  done: number;
  /** The plan's sets for the whole week. */
  target: number;
  /** The plan's sets for the sessions before today. Today's session is not due until the day is over. */
  dueSoFar: number;
  /** Behind the plan so far this week. */
  undertrained: boolean;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekdayIndex = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Monday of the week a date is in. */
export function weekStart(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

/** Sets per region this week (Monday to today) against the plan, with regions behind the plan marked. */
export function weekByRegion(sets: MapSet[], plan: PlanDay[] | null, today: string, extra?: Record<string, MuscleWeight[]>): WeekRegion[] {
  const done = setsByRegion(sets, weekStart(today), today, extra);
  const target = Object.fromEntries(MUSCLE_REGIONS.map((r) => [r, 0])) as Record<MuscleRegion, number>;
  const due = { ...target };
  const todayIdx = weekdayIndex(today);
  for (const day of plan ?? []) {
    const idx = WEEKDAYS.indexOf(day.dayLabel);
    for (const ex of day.exercises)
      for (const w of weightsForExercise(ex.id, ex.name, extra)) {
        target[w.region] += w.weight * ex.sets;
        if (idx >= 0 && idx < todayIdx) due[w.region] += w.weight * ex.sets;
      }
  }
  const round = (x: number) => Math.round(x * 2) / 2;
  return MUSCLE_REGIONS.map((r) => ({ region: r, label: REGION_LABELS[r], done: round(done[r]), target: round(target[r]), dueSoFar: round(due[r]), undertrained: due[r] > 0 && done[r] + 0.25 < due[r] }));
}

/** One line for the This week view: the muscles furthest behind the plan, at most three named. */
export function weekSummary(week: readonly WeekRegion[]): string {
  const planned = week.filter((r) => r.target > 0 || r.done > 0);
  if (!planned.length) return "No sets this week yet.";
  const behind = week.filter((r) => r.undertrained).sort((a, b) => b.dueSoFar - b.done - (a.dueSoFar - a.done));
  if (!behind.length) return "On track with the plan so far.";
  const named = behind.slice(0, 3).map((r) => r.label.toLowerCase());
  const more = behind.length - named.length;
  return `Behind the plan so far: ${named.join(", ")}${more ? ` and ${more} more` : ""}.`;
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
export const KNOWN_LIFT_HINT: Partial<Record<StandardLift, string>> = { "pull-up": "Added weight, 0 for bodyweight" };

export type KnownLiftForm = Partial<Record<StandardLift, { weight: string; reps: string }>>;

/**
 * Turns the form into lifts to save. Empty rows are skipped. Reps run from 1 to 12, weights up to 500 kg; a row
 * with only one of the two filled, or out of range, comes back as an error for that lift.
 */
export function knownLiftsFromForm(form: KnownLiftForm): { lifts: Array<{ lift: StandardLift; weightKg: number; reps: number }>; errors: Partial<Record<StandardLift, string>> } {
  const lifts: Array<{ lift: StandardLift; weightKg: number; reps: number }> = [];
  const errors: Partial<Record<StandardLift, string>> = {};
  for (const lift of ONBOARDING_LIFTS) {
    const row = form[lift];
    const w = row?.weight.trim() ?? "";
    const r = row?.reps.trim() ?? "";
    if (!w && !r) continue;
    const weightKg = Number(w.replace(",", "."));
    const reps = Number(r);
    const minWeight = lift === "pull-up" ? 0 : 1;
    if (!w || !Number.isFinite(weightKg) || weightKg < minWeight || weightKg > 500) errors[lift] = lift === "pull-up" ? "Enter the added weight, or 0." : "Enter a weight in kg.";
    else if (!r || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS_FOR_1RM) errors[lift] = `Enter 1 to ${MAX_REPS_FOR_1RM} reps.`;
    else lifts.push({ lift, weightKg: Math.round(weightKg * 4) / 4, reps });
  }
  return { lifts, errors };
}
