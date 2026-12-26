// The exercise sheet: everything shown about one exercise, from one place. The app's sheet, the library and the public
// website library all read it, so a name, a step, a cue, a mistake, a muscle or a safety note can never differ
// between them. Built on what the exercise page already reads (howTo, musclesWorked, exerciseStats, historyLines in
// exercise-library.ts), never beside it. Also here: which exercises are for launch, the member's history with one
// exercise, and the figure slot. Pure: no React, no phone or browser APIs. Explicit .ts imports, for Deno.
import { FALLBACK_LANGUAGE, languageResources, t, tList } from "./i18n.ts";
import { isYouth } from "./body-metrics.ts";
import { exerciseKindLabel, exerciseStats, historyKind, historyLines, howTo, lastDoneText, musclesWorked } from "./exercise-library.ts";
import { exerciseSlug } from "./exercise-slugs.ts";
import {
  ALL_EQUIPMENT, canonicalExerciseId, countedIn, DIFFICULTIES, EQUIPMENT_TYPES, exerciseById, MOVEMENT_PATTERNS,
  type Difficulty, type EquipmentType, type Exercise, type MovementPattern,
} from "./exercises.ts";
import { exerciseMuscleWeights, PRIMARY_WEIGHT, REGION_LABELS, type MuscleRegion } from "./muscle-regions.ts";
import type { LoggedSet, WorkoutEntry } from "./programmes.ts";
import type { WeightUnit } from "./units.ts";
import { setText, swapAlternatives } from "./workout-session.ts";

// ---------------------------------------------------------------- Launch

/**
 * Exercises that are not for launch (docs/review/EXERCISES.md, “Not for launch”): door frame row, table inverted row
 * and towel door row (a door or table may not take the pull, the owner, 21 December 2026), assisted sissy squat
 * (decided 19 December 2026) and dumbbell curtsy lunge (its figure failed review). They appear in no sheet, no
 * library index and no public page. Plans and today's exercise page are not changed here (see the PR).
 */
export const NOT_FOR_LAUNCH: ReadonlySet<string> = new Set(["door-frame-row", "table-row", "towel-door-row", "sissy-squat", "curtsy-lunge"]);

/** Whether members may see this exercise in the sheet, the library and the website. A member's own always counts. */
export function isForLaunch(id: string): boolean {
  return !NOT_FOR_LAUNCH.has(canonicalExerciseId(id, ""));
}

// ---------------------------------------------------------------- Sheet content

export type Choice<T extends string> = { id: T; label: string };

/** A muscle as the map knows it: the region id the Progress map highlights and filters by, and its name there. */
export type SheetMuscle = { region: MuscleRegion; name: string };

/** The content of one exercise, the same for the app's sheet, the library and the public page. */
export type ExerciseContent = {
  id: string;
  /** The public page's slug. Null for a member's own exercise, which has no public page. */
  slug: string | null;
  name: string;
  /** "Distance", "Time": what tells two exercises with one name apart (Run). Null when counted in reps. */
  countedIn: string | null;
  /** "Weight and reps", "Time", "Distance": the kind under the name on today's page. */
  kind: string;
  equipment: Choice<EquipmentType>;
  difficulty: Choice<Difficulty>;
  movement: Choice<MovementPattern>;
  muscles: {
    /** For the small map: regions worked hardest (weight 1) and those that help (under 1), map names. */
    primary: SheetMuscle[];
    secondary: SheetMuscle[];
    /** The names the exercise page lists today, in its words ("Chest", "Also: Triceps, Front shoulders"). */
    listed: { primary: string[]; secondary: string[] };
  };
  /**
   * How to do it, as numbered steps, in order. Empty until steps are written for this exercise
   * (`cues:exercises.<id>.steps`): no exercise has them yet. Until then the cues are the how-to, as today.
   */
  steps: string[];
  cues: string[];
  /** The cues and mistakes are the general ones for this kind of movement, not the exercise's own. */
  generalCues: boolean;
  mistakes: string[];
  /** "Before you start": the safety note, or null when there is none. */
  safety: string | null;
};

const choice = <T extends string>(list: ReadonlyArray<{ id: T; label: string }>, id: T): Choice<T> => ({ id, label: list.find((x) => x.id === id)?.label ?? t("exercises:equipment.other") });

/** The exercise's own numbered steps from the language file, or none. */
function stepsFor(ex: Exercise): string[] {
  if (ex.custom) return [];
  const own = (languageResources(FALLBACK_LANGUAGE)["cues"]?.["exercises"] as Record<string, { steps?: unknown }> | undefined)?.[ex.id];
  return Array.isArray(own?.steps) ? tList(`cues:exercises.${ex.id}.steps`) : [];
}

/** The muscles for the map: from the same weights the Progress map and game-sync use. */
function mapMuscles(ex: Exercise): { primary: SheetMuscle[]; secondary: SheetMuscle[] } {
  const weights = exerciseMuscleWeights(ex);
  const muscle = (region: MuscleRegion): SheetMuscle => ({ region, name: REGION_LABELS[region] });
  return {
    primary: weights.filter((w) => w.weight >= PRIMARY_WEIGHT).map((w) => muscle(w.region)),
    secondary: weights.filter((w) => w.weight < PRIMARY_WEIGHT).map((w) => muscle(w.region)),
  };
}

/** One exercise's content, from the exercise itself. Shared by every reader below. */
export function contentOf(ex: Exercise): ExerciseContent {
  const how = howTo(ex);
  const listed = musclesWorked(ex);
  return {
    id: ex.id,
    slug: ex.custom ? null : exerciseSlug(ex.id),
    name: ex.name,
    countedIn: countedIn(ex),
    kind: exerciseKindLabel(ex),
    equipment: choice(EQUIPMENT_TYPES, ex.equipment),
    difficulty: choice(DIFFICULTIES, ex.difficulty),
    movement: choice(MOVEMENT_PATTERNS, ex.movementPattern),
    muscles: { ...mapMuscles(ex), listed: { primary: listed.primary, secondary: listed.secondary } },
    steps: stepsFor(ex),
    cues: how.cues,
    generalCues: how.general,
    mistakes: how.mistakes,
    safety: how.safety ?? null,
  };
}

/** The exercise for an id (an old or merged id finds today's), if members may see it. */
export function launchExercise(id: string): Exercise | null {
  const ex = exerciseById(canonicalExerciseId(id, ""));
  return ex && isForLaunch(ex.id) ? ex : null;
}

export type SheetAlternative = { id: string; slug: string | null; name: string; equipment: Choice<EquipmentType> };

/**
 * What it can be swapped for, in the order the logger's Swap offers them (swapAlternatives): same muscles, the same
 * equipment first, then other equipment in `owned`. Not-for-launch exercises are left out, keeping the order.
 * `own: false` leaves the member's own exercises out too (the public page).
 */
export function alternativesFor(id: string, owned: readonly EquipmentType[] = ALL_EQUIPMENT, limit = 8, own = true): SheetAlternative[] {
  return swapAlternatives(id, [...owned], 64)
    .filter((e) => isForLaunch(e.id) && (own || !e.custom))
    .slice(0, limit)
    .map((e) => ({ id: e.id, slug: e.custom ? null : exerciseSlug(e.id), name: e.name, equipment: choice(EQUIPMENT_TYPES, e.equipment) }));
}

export type ExerciseSheet = ExerciseContent & {
  /** A member's own exercise. */
  own: boolean;
  alternatives: SheetAlternative[];
};

/**
 * The exercise sheet's content for one exercise: name, equipment, difficulty, muscles, steps, cues, mistakes,
 * the safety note and alternatives. Null for an unknown or not-for-launch exercise. `owned`: the equipment the
 * member has, as Swap uses it in a workout; every kind of equipment when left out (the library).
 */
export function exerciseSheet(id: string, opts: { owned?: readonly EquipmentType[]; alternatives?: number } = {}): ExerciseSheet | null {
  const ex = launchExercise(id);
  if (!ex) return null;
  return { ...contentOf(ex), own: Boolean(ex.custom), alternatives: alternativesFor(ex.id, opts.owned ?? ALL_EQUIPMENT, opts.alternatives ?? 8) };
}

// ---------------------------------------------------------------- History

export type ExerciseHistory = {
  /** While never logged: what the card says instead ("Not done yet. Your best set shows here once you log it."). */
  empty: string | null;
  /** The latest finished workout with it: when, and each working set as the logger writes it ("60 kg × 8 reps"). */
  lastSession: { label: string; date: string; when: string; sets: string[] } | null;
  /**
   * The best set, labelled for the kind of exercise ("Best set", "Longest time"). Under 18, for a loaded lift, only a
   * set of 3 reps or more can be best (youthBestSet): null when every set was a single or a double.
   */
  best: { label: string; value: string } | null;
  /** Estimated one-rep max in kg, for a loaded lift. Always null under 18 (showsOneRepMax). */
  oneRepMax: { label: string; kg: number } | null;
  sessions: number;
};

/**
 * The member's history with one exercise, from the finished workouts the app already has: last session's weights
 * and reps, and the best set. Warm-ups and unticked sets never count. The best, the 1RM and every label come from
 * exerciseStats and historyLines, so the under-18 rules there hold here: no one-rep max and no max wording.
 */
export function exerciseHistory(ex: Exercise, history: readonly WorkoutEntry[], age: number, today: string, unit: WeightUnit = "kg"): ExerciseHistory {
  const lines = historyLines(ex, age);
  const stats = exerciseStats(ex, [...history], age, unit);
  if (!stats) return { empty: lines.empty, lastSession: null, best: null, oneRepMax: null, sessions: 0 };
  // The latest workout with a working set of it: the latest date, then the latest finish that day.
  const worked = history
    .map((w) => ({ w, sets: w.exercises.filter((e) => canonicalExerciseId(e.exerciseId, e.name) === ex.id).flatMap((e) => e.sets).filter((s) => s.done && s.setType !== "warmup") }))
    .filter((x) => x.sets.length > 0)
    .sort((a, b) => a.w.date.localeCompare(b.w.date) || (a.w.finishedAt ?? 0) - (b.w.finishedAt ?? 0));
  const last = worked.at(-1)!;
  const best = isYouth(age) && historyKind(ex) === "lift" ? youthBestSet(ex, worked, age, unit) : stats.bestSet;
  return {
    empty: null,
    lastSession: {
      label: t("exerciseSheet:history.lastSession"),
      date: last.w.date,
      when: lastDoneText(last.w.date, today),
      sets: last.sets.map((s) => setText(s, ex.id, ex.name, unit)),
    },
    best: best === null ? null : { label: lines.best, value: best },
    oneRepMax: stats.est1RM ? { label: t("screens:library.id.estimated1rm"), kg: stats.est1RM } : null,
    sessions: stats.sessions,
  };
}

/** Under 18, a best set is a set of at least this many reps: a single or a double is a heavy single in all but name. */
export const YOUTH_BEST_SET_MIN_REPS = 3;

/**
 * An under 18's best set for a loaded lift: the heaviest set of YOUTH_BEST_SET_MIN_REPS reps or more, and of those
 * the one with the most reps (equal sets read the same). Null when every set was a single or a double: then the card
 * has no best set line at all, and says nothing about a max. Written as exerciseStats writes it ("60 kg × 8"), by
 * handing it only that set. exerciseStats itself, which today's page reads, is unchanged.
 */
function youthBestSet(ex: Exercise, worked: ReadonlyArray<{ w: WorkoutEntry; sets: LoggedSet[] }>, age: number, unit: WeightUnit): string | null {
  const sets = worked.flatMap((x) => x.sets).filter((s) => s.reps >= YOUTH_BEST_SET_MIN_REPS);
  if (!sets.length) return null;
  const top = sets.reduce((a, b) => (b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a));
  const only: WorkoutEntry = { ...worked[0]!.w, exercises: [{ exerciseId: ex.id, name: ex.name, isLower: ex.isLower, sets: [top] }] };
  return exerciseStats(ex, [only], age, unit)?.bestSet ?? null;
}

// ---------------------------------------------------------------- Figures

// Names as PR #74's figure set has them (packages/core/src/exercise-figures.ts there): male or female, light or dark,
// start, middle or end, and the asset key `<clip>-<body>-<position>-<scheme>` its app registry is keyed by.
export type FigureBody = "male" | "female";
export type FigureScheme = "light" | "dark";
export type FigurePosition = "start" | "middle" | "end";
/** One exercise's approved stills: the clip they come from and the positions it has. PR #74's FIGURE_DATA shape. */
export type FigureEntry = { clip: string; positions: readonly FigurePosition[] };
export type FigureRegistry = Readonly<Record<string, FigureEntry>>;

/**
 * Approved figures, by exercise id. Empty on main: no figure is approved yet, so every exercise shows the placeholder.
 * When the owner approves PR #65's figures and PR #74 lands, this takes its EXERCISE_FIGURES (same shape).
 */
export const APPROVED_FIGURES: FigureRegistry = {};

/** The asset key for one still, as PR #74 names its files: `bench-press-female-start-dark`. */
export function figureAssetKey(clip: string, body: FigureBody, position: FigurePosition, scheme: FigureScheme): string {
  return `${clip}-${body}-${position}-${scheme}`;
}

export type FigureSlot = { kind: "figure"; clip: string; position: FigurePosition; key: string } | { kind: "placeholder" };

/**
 * The figure slot at the top of the sheet: for an exercise and a variant, either the approved still to show or the
 * placeholder. Never a broken image: a missing exercise, a not-for-launch one, a missing position or an exercise with
 * fewer than two stills all answer "placeholder".
 */
export function figureSlot(exerciseId: string, variant: { body: FigureBody; scheme: FigureScheme; position: FigurePosition }, registry: FigureRegistry = APPROVED_FIGURES): FigureSlot {
  const id = canonicalExerciseId(exerciseId, "");
  const entry = isForLaunch(id) ? registry[id] : undefined;
  if (!entry || entry.positions.length < 2 || !entry.positions.includes(variant.position)) return { kind: "placeholder" };
  return { kind: "figure", clip: entry.clip, position: variant.position, key: figureAssetKey(entry.clip, variant.body, variant.position, variant.scheme) };
}

/** Every still for an exercise and a body and theme, in the order they play (start, any middle, end), or none. */
export function figureFrames(exerciseId: string, variant: { body: FigureBody; scheme: FigureScheme }, registry: FigureRegistry = APPROVED_FIGURES): Array<{ position: FigurePosition; key: string }> {
  return (["start", "middle", "end"] as const).flatMap((position) => {
    const slot = figureSlot(exerciseId, { ...variant, position }, registry);
    return slot.kind === "figure" ? [{ position, key: slot.key }] : [];
  });
}

/**
 * Man or woman for the figure: the body picked for the muscle map in Settings (`settings.body_map`), else the sex
 * given for nutrition targets, else the man. The same rule as the app's useBodyMap, so the map and the figure agree.
 */
export function figureBody(picked: unknown, sex: unknown): FigureBody {
  if (picked === "male" || picked === "female") return picked;
  return sex === "female" ? "female" : "male";
}
