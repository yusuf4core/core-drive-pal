// The exercise sheet: everything shown about one exercise, from one place. The app's sheet, the library and the public
// website library all read it, so a name, a step, a cue, a mistake, a muscle, a safety note or a heading can never
// differ between them. Built on what the exercise page already reads (howTo, musclesWorked, exerciseStats, historyLines
// in exercise-library.ts), never beside it. Also here: which exercises are for launch, the member's history with one
// exercise, the words for a set, and the figure slot. Pure: no React, no phone or browser APIs. Explicit .ts imports,
// for Deno.
import { FALLBACK_LANGUAGE, formatDate, formatNumber, languageResources, locale, t, tList } from "./i18n.ts";
import { isYouth } from "./body-metrics.ts";
import { exerciseKindLabel, exerciseStats, historyKind, historyLines, howTo, musclesWorked } from "./exercise-library.ts";
import { exerciseSlug } from "./exercise-slugs.ts";
import {
  ALL_EQUIPMENT, canonicalExerciseId, countedIn, DIFFICULTIES, EQUIPMENT_TYPES, exerciseById, MOVEMENT_PATTERNS,
  type Difficulty, type EquipmentType, type Exercise, type MovementPattern,
} from "./exercises.ts";
import { exerciseMuscleWeights, PRIMARY_WEIGHT, REGION_LABELS, type MuscleRegion } from "./muscle-regions.ts";
import type { LoggedSet, WorkoutEntry } from "./programmes.ts";
import { isAssistedExercise, showsWeightInput } from "./tracking.ts";
import { liftWeightValue, liftFigure, type WeightUnit } from "./units.ts";
import { swapChoices } from "./swap-choices.ts";
import { setText } from "./workout-session.ts";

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

// ---------------------------------------------------------------- Words shared by every reader

/** "chest", "chest and triceps", "chest, triceps and front shoulders": joined in the language in use. */
export function joinedNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return t("exerciseSheet:list.two", { first: names[0], second: names[1] });
  return t("exerciseSheet:list.more", { first: names[0], rest: joinedNames(names.slice(1)) });
}

// ---------------------------------------------------------------- Sheet content

export type Choice<T extends string> = { id: T; label: string };

/** A muscle as the map knows it: the region id the Progress map highlights and filters by, and its name there. */
export type SheetMuscle = { region: MuscleRegion; name: string };

/** The section headings, from the one source, so no reader picks its own. Null: the section is not shown. */
export type SheetHeadings = {
  musclesWorked: string;
  /** "How to do it": only when the exercise has numbered steps. None has yet. */
  howToDoIt: string | null;
  /** "Cues": null when the exercise has none to show (a general line that does not fit it is withheld). */
  cues: string | null;
  /** "General cues for this kind of movement.", shown with the cues when they are the general ones. */
  generalCuesNote: string | null;
  /** "Common mistakes": null when there are none to show. */
  commonMistakes: string | null;
  /** "Before you start": only with a safety note. */
  beforeYouStart: string | null;
};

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
  /** As today's page labels it: "Other" for a sled, a sandbag or a medicine ball. */
  equipment: Choice<EquipmentType>;
  difficulty: Choice<Difficulty>;
  movement: Choice<MovementPattern>;
  muscles: {
    /** The names to list: the exercise page's ("Chest"; secondary "Triceps, Front shoulders"). The default. */
    primary: string[];
    secondary: string[];
    /** For the small map only: region ids to highlight (and filter by), with the map's own names. */
    map: { primary: SheetMuscle[]; secondary: SheetMuscle[] };
  };
  /** Numbered steps, in order, from `cues:exercises.<id>.steps`. Empty for every exercise until they are written. */
  steps: string[];
  cues: string[];
  /** The cues and mistakes are the general ones for this kind of movement, not the exercise's own. */
  generalCues: boolean;
  mistakes: string[];
  /** "Before you start": the safety note, or null when there is none. */
  safety: string | null;
  headings: SheetHeadings;
};

// Today's page and list label equipment through EQUIPMENT_TYPES and fall back to "Other": the same here.
const choice = <T extends string>(list: ReadonlyArray<{ id: T; label: string }>, id: T): Choice<T> => ({ id, label: list.find((x) => x.id === id)?.label ?? t("exercises:equipment.other") });

/** The exercise's own numbered steps from the language file, or none. */
function stepsFor(ex: Exercise): string[] {
  if (ex.custom) return [];
  const all = languageResources(FALLBACK_LANGUAGE)["cues"]?.["exercises"] as Record<string, { steps?: unknown }> | undefined;
  const own = all && Object.hasOwn(all, ex.id) ? all[ex.id] : undefined;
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
  const steps = stepsFor(ex);
  const safety = how.safety ?? null;
  return {
    id: ex.id,
    slug: ex.custom ? null : exerciseSlug(ex.id),
    name: ex.name,
    countedIn: countedIn(ex),
    kind: exerciseKindLabel(ex),
    equipment: choice(EQUIPMENT_TYPES, ex.equipment),
    difficulty: choice(DIFFICULTIES, ex.difficulty),
    movement: choice(MOVEMENT_PATTERNS, ex.movementPattern),
    muscles: { primary: listed.primary, secondary: listed.secondary, map: mapMuscles(ex) },
    steps,
    cues: how.cues,
    generalCues: how.general,
    mistakes: how.mistakes,
    safety,
    headings: {
      musclesWorked: t("screens:library.id.musclesWorked"),
      howToDoIt: steps.length ? t("screens:library.id.howToDoIt") : null,
      cues: how.cues.length ? t("exerciseSheet:headings.cues") : null,
      generalCuesNote: how.general ? t("screens:library.id.generalCuesForThisKind") : null,
      commonMistakes: how.mistakes.length ? t("exerciseSheet:headings.commonMistakes") : null,
      beforeYouStart: safety ? t("screens:library.id.beforeYouStart") : null,
    },
  };
}

/** The exercise for an id (an old or merged id finds today's), if members may see it. */
export function launchExercise(id: string): Exercise | null {
  const ex = exerciseById(canonicalExerciseId(id, ""));
  return ex && isForLaunch(ex.id) ? ex : null;
}

export type SheetAlternative = {
  id: string;
  slug: string | null;
  name: string;
  equipment: Choice<EquipmentType>;
  /** For a screen reader on the Swap control: "Swap Barbell bench press for Incline barbell press, Barbell". */
  swapSpoken: string;
};

/**
 * What it can be swapped for, in the order the logger's Swap offers them (swapChoices, as Swap calls it): same
 * muscles, the same equipment first, then other equipment in `owned`. Swap is asked for every candidate, then
 * not-for-launch exercises, and any `keep` refuses, are taken out, keeping the order, so the list is still full.
 * The public page's `keep` takes out everything that is not a built-in exercise with a public page, by id: a member's
 * own exercise in the registry at that moment is dropped, never shown. Nothing here changes the registry.
 */
export function alternativesFor(id: string, owned: readonly EquipmentType[] = ALL_EQUIPMENT, limit = 8, keep: (e: Exercise) => boolean = () => true): SheetAlternative[] {
  const ex = exerciseById(canonicalExerciseId(id, ""));
  return swapChoices(id, owned, Number.MAX_SAFE_INTEGER)
    .filter((e) => isForLaunch(e.id) && keep(e))
    .slice(0, limit)
    .map((e) => {
      const equipment = choice(EQUIPMENT_TYPES, e.equipment);
      return {
        id: e.id,
        slug: e.custom ? null : exerciseSlug(e.id),
        name: e.name,
        equipment,
        swapSpoken: t("exerciseSheet:swapFor", { name: ex?.name ?? "", alternative: e.name, equipment: equipment.label }),
      };
    });
}

export type ExerciseSheet = ExerciseContent & {
  /** A member's own exercise. */
  own: boolean;
  alternatives: SheetAlternative[];
  /** The headings only the app's sheet has, and its Swap button. */
  sheetHeadings: { yourHistory: string; alternatives: string; swap: string };
  /** Screen reader labels, built from the same content. */
  spoken: {
    figurePlaceholder: string;
    figure: Record<FigurePosition, string>;
    muscleMap: string;
    favouriteAdd: string;
    favouriteRemove: string;
  };
};

/**
 * The exercise sheet's content for one exercise: name, equipment, difficulty, muscles, steps, cues, mistakes,
 * the safety note, alternatives, every heading and the screen reader labels. Null for an unknown or not-for-launch
 * exercise. `owned`: the equipment the member has, as Swap uses it in a workout; every kind when left out (the library).
 */
export function exerciseSheet(id: string, opts: { owned?: readonly EquipmentType[]; alternatives?: number } = {}): ExerciseSheet | null {
  const ex = launchExercise(id);
  if (!ex) return null;
  const c = contentOf(ex);
  const name = c.name;
  // Inside a sentence, so lower case: "Muscle map. Main: chest. Also: triceps and front shoulders."
  const lower = (names: readonly string[]) => joinedNames(names.map((n) => n.toLocaleLowerCase(locale())));
  const primary = lower(c.muscles.primary);
  return {
    ...c,
    own: Boolean(ex.custom),
    alternatives: alternativesFor(ex.id, opts.owned ?? ALL_EQUIPMENT, opts.alternatives ?? 8),
    sheetHeadings: { yourHistory: t("screens:library.id.yourHistory"), alternatives: t("exerciseSheet:headings.alternatives"), swap: t("exerciseSheet:swap") },
    spoken: {
      figurePlaceholder: t("exerciseSheet:spoken.figurePlaceholder", { name }),
      figure: {
        start: t("exerciseSheet:spoken.figure.start", { name }),
        middle: t("exerciseSheet:spoken.figure.middle", { name }),
        end: t("exerciseSheet:spoken.figure.end", { name }),
      },
      muscleMap: c.muscles.secondary.length
        ? t("exerciseSheet:spoken.muscleMapWithHelp", { primary, secondary: lower(c.muscles.secondary) })
        : t("exerciseSheet:spoken.muscleMap", { primary }),
      favouriteAdd: t("exerciseSheet:spoken.favouriteAdd", { name }),
      favouriteRemove: t("exerciseSheet:spoken.favouriteRemove", { name }),
    },
  };
}

// ---------------------------------------------------------------- Sets

/** One set, as shown and as read aloud: "8 reps · 47.5 kg" and "8 reps at 47.5 kilograms". */
export type SetLine = { text: string; spoken: string };

/**
 * A set's words. `text` is the logger's row (setText), so the sheet writes a set one way only. `spoken` is the same set
 * in whole words for a screen reader, so "·" and "×" are never read out.
 */
export function setLine(set: Pick<LoggedSet, "weightKg" | "reps">, ex: Exercise, unit: WeightUnit = "kg"): SetLine {
  return { text: setText(set, ex.id, ex.name, unit), spoken: spokenSet(set, ex, unit) };
}

function spokenWeight(kg: number, unit: WeightUnit): string {
  return t(`exerciseSheet:set.${unit}`, { count: liftWeightValue(kg, unit), num: liftFigure(kg, unit) });
}

/** The same branches as setText, in words: each count in its plural form, each figure through formatNumber. */
function spokenSet(set: Pick<LoggedSet, "weightKg" | "reps">, ex: Exercise, unit: WeightUnit): string {
  const type = ex.trackingType;
  const n = { count: set.reps, num: formatNumber(set.reps) };
  if (ex.unit) {
    const amount = t(`exerciseSheet:set.${ex.unit}`, n);
    return showsWeightInput(type) && set.weightKg > 0 ? t("exerciseSheet:set.amountWith", { amount, weight: spokenWeight(set.weightKg, unit) }) : amount;
  }
  if (type === "time" || type === "cardio" || type === "intervals") return t("exerciseSheet:set.seconds", n);
  if (type === "bodyweight") return t("exerciseSheet:set.repsBodyweight", n);
  if (type === "band") return t("exerciseSheet:set.repsBand", n);
  const weight = spokenWeight(set.weightKg, unit);
  if (type === "loaded-time") return t("exerciseSheet:set.secondsWith", { ...n, weight });
  if (isAssistedExercise(ex)) return t("exerciseSheet:set.repsHelp", { ...n, weight });
  if (type === "weighted-bodyweight") return t("exerciseSheet:set.repsAdded", { ...n, weight });
  return t("exerciseSheet:set.repsAt", { ...n, weight });
}

// ---------------------------------------------------------------- History

export type ExerciseHistory = {
  /** "Your history". */
  heading: string;
  /** In a workout, once a working set of it is done: "Today" and each set so far, as the logger writes it. */
  today: { heading: string; sets: SetLine[] } | null;
  /** While never logged, and nothing done today: what the card says instead ("Not done yet. Your best set shows here once you log it."). */
  empty: string | null;
  /** The latest finished workout with it: "Last session, 8 Dec", then each working set as the logger writes it. */
  lastSession: { heading: string; date: string; sets: SetLine[] } | null;
  /**
   * The best set, labelled for the kind of exercise ("Best set", "Longest time"), written as the logger writes a set.
   * Under 18, for a loaded lift, only a set of 3 reps or more can be best: null when every set was a single or a double.
   */
  best: { label: string; set: SetLine } | null;
  /** Under 18 with sets logged but none of 3 reps or more: "Your best set shows here after a set of 3 reps or more." */
  note: string | null;
  /** Estimated one-rep max in kg, for a loaded lift, with one plain line saying what it is. Always null under 18 (showsOneRepMax). */
  oneRepMax: { label: string; kg: number; explain: string } | null;
  sessions: { count: number; text: string };
};

/** "8 Dec", or "8 Dec 2025" in another year, through formatDate. */
function sessionDate(date: string, today: string): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return formatDate(new Date(`${date}T12:00:00`), sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

/** A history of one workout holding one set, to ask exerciseStats how it would write that set. */
const oneSet = (ex: Exercise, w: WorkoutEntry, set: LoggedSet): WorkoutEntry => ({ ...w, exercises: [{ exerciseId: ex.id, name: ex.name, isLower: ex.isLower, sets: [set] }] });

/**
 * The member's history with one exercise, from the finished workouts the app already has: last session's sets and
 * the best set. Warm-ups and unticked sets never count. The adult best, the 1RM and every label come from
 * exerciseStats and historyLines, so the under-18 rules there hold here: no one-rep max and no max wording.
 */
export function exerciseHistory(ex: Exercise, history: readonly WorkoutEntry[], age: number, today: string, unit: WeightUnit = "kg", todaySets: readonly LoggedSet[] = []): ExerciseHistory {
  const lines = historyLines(ex, age);
  const heading = t("screens:library.id.yourHistory");
  const stats = exerciseStats(ex, [...history], age, unit);
  // In a workout: the working sets of it done so far today, written as the logger writes them, above last session.
  const done = todaySets.filter((s) => s.done && s.setType !== "warmup");
  const todayPart = done.length ? { heading: t("exerciseSheet:history.today"), sets: done.map((s) => setLine(s, ex, unit)) } : null;
  if (!stats) return { heading, today: todayPart, empty: todayPart ? null : lines.empty, lastSession: null, best: null, note: null, oneRepMax: null, sessions: { count: 0, text: t("exerciseSheet:history.sessions", { count: 0 }) } };
  // The latest workout with a working set of it: the latest date, then the latest finish that day.
  const worked = history
    .map((w) => ({ w, sets: w.exercises.filter((e) => canonicalExerciseId(e.exerciseId, e.name) === ex.id).flatMap((e) => e.sets).filter((s) => s.done && s.setType !== "warmup") }))
    .filter((x) => x.sets.length > 0)
    .sort((a, b) => a.w.date.localeCompare(b.w.date) || (a.w.finishedAt ?? 0) - (b.w.finishedAt ?? 0));
  const last = worked.at(-1)!;
  const youthLift = isYouth(age) && historyKind(ex) === "lift";
  const best = youthLift ? youthBestSet(worked) : adultBestSet(ex, worked, stats.bestSet, age, unit);
  return {
    heading,
    today: todayPart,
    empty: null,
    lastSession: { heading: t("exerciseSheet:history.lastSession", { date: sessionDate(last.w.date, today) }), date: last.w.date, sets: last.sets.map((s) => setLine(s, ex, unit)) },
    best: best ? { label: lines.best, set: setLine(best, ex, unit) } : null,
    note: youthLift && !best ? t("exerciseSheet:history.youthBestSetNote", { count: YOUTH_BEST_SET_MIN_REPS }) : null,
    oneRepMax: stats.est1RM ? { label: t("screens:library.id.estimated1rm"), kg: stats.est1RM, explain: t("exerciseSheet:history.oneRepMaxExplain") } : null,
    sessions: { count: stats.sessions, text: t("exerciseSheet:history.sessions", { count: stats.sessions }) },
  };
}

/** The set exerciseStats calls best: the one it writes the same way when handed alone. Its own rule, not restated. */
function adultBestSet(ex: Exercise, worked: ReadonlyArray<{ w: WorkoutEntry; sets: LoggedSet[] }>, bestText: string, age: number, unit: WeightUnit): LoggedSet | null {
  for (const { w, sets } of worked) for (const s of sets) if (exerciseStats(ex, [oneSet(ex, w, s)], age, unit)?.bestSet === bestText) return s;
  return null;
}

/** Under 18, a best set is a set of at least this many reps: a single or a double is a heavy single in all but name. */
export const YOUTH_BEST_SET_MIN_REPS = 3;

/**
 * An under 18's best set for a loaded lift: the heaviest set of YOUTH_BEST_SET_MIN_REPS reps or more, and of those
 * the one with the most reps (equal sets read the same). Null when every set was a single or a double: then the card
 * has no best set line, only the note. exerciseStats, which today's page reads, is unchanged.
 */
function youthBestSet(worked: ReadonlyArray<{ sets: LoggedSet[] }>): LoggedSet | null {
  const sets = worked.flatMap((x) => x.sets).filter((s) => s.reps >= YOUTH_BEST_SET_MIN_REPS);
  if (!sets.length) return null;
  return sets.reduce((a, b) => (b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a));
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

/** An exercise's approved stills, or null. Only the registry's own entries count ("constructor" is not one). */
export function figureEntry(exerciseId: string, registry: FigureRegistry = APPROVED_FIGURES): FigureEntry | null {
  const id = canonicalExerciseId(exerciseId, "");
  if (!isForLaunch(id) || !Object.hasOwn(registry, id)) return null;
  const entry = registry[id];
  return entry && Array.isArray(entry.positions) && entry.positions.length >= 2 ? entry : null;
}

export type FigureSlot = { kind: "figure"; clip: string; position: FigurePosition; key: string } | { kind: "placeholder" };

/**
 * The figure slot at the top of the sheet: for an exercise and a variant, either the approved still to show or the
 * placeholder. Never a broken image: a missing exercise, a not-for-launch one, a missing position or an exercise with
 * fewer than two stills all answer "placeholder".
 */
export function figureSlot(exerciseId: string, variant: { body: FigureBody; scheme: FigureScheme; position: FigurePosition }, registry: FigureRegistry = APPROVED_FIGURES): FigureSlot {
  const entry = figureEntry(exerciseId, registry);
  if (!entry || !entry.positions.includes(variant.position)) return { kind: "placeholder" };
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
