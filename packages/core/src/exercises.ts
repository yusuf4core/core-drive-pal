import type { MuscleWeight } from "./muscle-regions.ts";
import { formatTrackedWeight, isAssistedExercise, trackingTypeForExercise, type SetUnit, type TrackingType } from "./tracking.ts";
import type { WeightUnit } from "./units.ts";
import { sentenceCase } from "./exercise-names.ts";
import { FALLBACK_LANGUAGE, languageResources, t, tList, translate } from "./i18n.ts";

export type MovementPattern = "push" | "pull" | "squat" | "hinge" | "lunge" | "carry" | "core" | "cardio" | "mobility";
export type MuscleGroup = "chest" | "back" | "shoulders" | "arms" | "legs" | "glutes" | "core" | "full_body";
export type MuscleZone =
  | "chest"
  | "front_delts"
  | "side_delts"
  | "rear_delts"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "obliques"
  | "quads"
  | "upper_back"
  | "lats"
  | "lower_back"
  | "glutes"
  | "hamstrings"
  | "calves";
export type EquipmentType = "barbell" | "dumbbell" | "kettlebell" | "machine" | "cable" | "bodyweight" | "band" | "other";
export type ExerciseType = "strength" | "cardio" | "mobility";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type PoseKey =
  | "bench"
  | "press"
  | "pushup"
  | "fly"
  | "dip"
  | "row"
  | "pulldown"
  | "pullup"
  | "curl"
  | "tricep"
  | "squat"
  | "hinge"
  | "lunge"
  | "leg_ext"
  | "calf"
  | "carry"
  | "plank"
  | "crunch"
  | "twist"
  | "run"
  | "bike"
  | "row_erg"
  | "jump"
  | "stretch";

export type Exercise = {
  id: string;
  name: string;
  movementPattern: MovementPattern;
  muscleGroup: MuscleGroup;
  primaryMuscles: MuscleZone[];
  secondaryMuscles: MuscleZone[];
  equipment: EquipmentType;
  type: ExerciseType;
  trackingType: TrackingType;
  difficulty: Difficulty;
  isLower: boolean;
  pose: PoseKey;
  cues: string[];
  mistakes: string[];
  /** A short safety note, shown with the cues. */
  safety?: string | undefined;
  /** An at-home option (a sturdy table, a door, a towel). Only bodyweight plans pick it: with kit there is a better choice. */
  home?: boolean | undefined;
  /** A member's own exercise (custom-exercises.ts). Private to them. */
  custom?: boolean | undefined;
  /** Weight is assistance taken off, as on an assisted pull-up machine. */
  assisted?: boolean | undefined;
  /** What the reps input counts when it is not reps or seconds. */
  unit?: SetUnit | undefined;
  /** For event plans: the generated gym plan never picks it. */
  event?: boolean | undefined;
  /** A custom exercise's own muscle weights by body region (muscle-regions.ts). Built-in ones work theirs out. */
  regions?: MuscleWeight[] | undefined;
};

/** Ids with their names in the language in use (exercises.json). */
function labelled<T extends string>(section: string, ids: readonly T[]): ReadonlyArray<{ id: T; label: string }> {
  return ids.map((id) => ({
    id,
    get label() {
      return t(`exercises:${section}.${id}`);
    },
  }));
}

/** A record of names in the language in use, read each time. */
function labelRecord<T extends string>(section: string, ids: readonly T[]): Record<T, string> {
  const out = {} as Record<T, string>;
  for (const id of ids) Object.defineProperty(out, id, { enumerable: true, get: () => t(`exercises:${section}.${id}`) });
  return out;
}

export const MUSCLE_GROUPS: ReadonlyArray<{ id: MuscleGroup; label: string }> = labelled<MuscleGroup>("groups", ["chest", "back", "shoulders", "arms", "legs", "glutes", "core", "full_body"]);

export const EQUIPMENT_TYPES: ReadonlyArray<{ id: EquipmentType; label: string }> = labelled<EquipmentType>("equipment", ["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "band"]);

export const ALL_EQUIPMENT: EquipmentType[] = EQUIPMENT_TYPES.map((e) => e.id);

export const EXERCISE_TYPES: ReadonlyArray<{ id: ExerciseType; label: string }> = labelled<ExerciseType>("types", ["strength", "cardio", "mobility"]);

export const MOVEMENT_PATTERNS: ReadonlyArray<{ id: MovementPattern; label: string }> = labelled<MovementPattern>("patterns", ["squat", "hinge", "push", "pull", "lunge", "carry", "core", "cardio", "mobility"]);

export const DIFFICULTIES: ReadonlyArray<{ id: Difficulty; label: string }> = labelled<Difficulty>("difficulty", ["beginner", "intermediate", "advanced"]);

export const MUSCLE_LABELS: Record<MuscleZone, string> = labelRecord<MuscleZone>("muscles", ["chest", "front_delts", "side_delts", "rear_delts", "biceps", "triceps", "forearms", "abs", "obliques", "quads", "upper_back", "lats", "lower_back", "glutes", "hamstrings", "calves"]);

const PATTERN_IDS: readonly MovementPattern[] = ["push", "pull", "squat", "hinge", "lunge", "carry", "core", "cardio", "mobility"];

/** General cues or mistakes for a movement pattern, in the language in use (cues.json). */
function defaultLines(field: "cues" | "mistakes"): Record<MovementPattern, string[]> {
  const out = {} as Record<MovementPattern, string[]>;
  for (const p of PATTERN_IDS) Object.defineProperty(out, p, { enumerable: true, get: () => tList(`cues:defaults.${p}.${field}`) });
  return out;
}

export const DEFAULT_CUES: Record<MovementPattern, string[]> = defaultLines("cues");

export const DEFAULT_MISTAKES: Record<MovementPattern, string[]> = defaultLines("mistakes");

// Names, cues, mistakes and safety notes are in the language files: exercises.json (names.<id>) and cues.json.
type Row = [
  id: string,
  pattern: MovementPattern,
  group: MuscleGroup,
  primary: MuscleZone[],
  secondary: MuscleZone[],
  equipment: EquipmentType,
  type: ExerciseType,
  difficulty: Difficulty,
  pose: PoseKey,
];

const ROWS: Row[] = [
  // CHEST (20)
  ["bench-press", "push", "chest", ["chest"], ["triceps", "front_delts"], "barbell", "strength", "intermediate", "bench"],
  ["incline-db", "push", "chest", ["chest", "front_delts"], ["triceps"], "dumbbell", "strength", "beginner", "bench"],
  ["db-bench-press", "push", "chest", ["chest"], ["triceps", "front_delts"], "dumbbell", "strength", "beginner", "bench"],
  ["incline-bb-press", "push", "chest", ["chest", "front_delts"], ["triceps"], "barbell", "strength", "intermediate", "bench"],
  ["decline-bb-press", "push", "chest", ["chest"], ["triceps", "front_delts"], "barbell", "strength", "intermediate", "bench"],
  ["machine-chest-press", "push", "chest", ["chest"], ["triceps", "front_delts"], "machine", "strength", "beginner", "bench"],
  ["incline-machine-press", "push", "chest", ["chest", "front_delts"], ["triceps"], "machine", "strength", "beginner", "bench"],
  ["push-up", "push", "chest", ["chest"], ["triceps", "front_delts", "abs"], "bodyweight", "strength", "beginner", "pushup"],
  ["incline-push-up", "push", "chest", ["chest"], ["triceps", "abs"], "bodyweight", "strength", "beginner", "pushup"],
  ["decline-push-up", "push", "chest", ["chest", "front_delts"], ["triceps", "abs"], "bodyweight", "strength", "intermediate", "pushup"],
  ["weighted-push-up", "push", "chest", ["chest"], ["triceps", "abs"], "bodyweight", "strength", "advanced", "pushup"],
  ["chest-dip", "push", "chest", ["chest", "triceps"], ["front_delts"], "bodyweight", "strength", "intermediate", "dip"],
  ["cable-chest-fly", "push", "chest", ["chest"], ["front_delts"], "cable", "strength", "beginner", "fly"],
  ["low-to-high-fly", "push", "chest", ["chest", "front_delts"], ["biceps"], "cable", "strength", "beginner", "fly"],
  ["high-to-low-fly", "push", "chest", ["chest"], ["front_delts"], "cable", "strength", "beginner", "fly"],
  ["pec-deck-fly", "push", "chest", ["chest"], ["front_delts"], "machine", "strength", "beginner", "fly"],
  ["db-chest-fly", "push", "chest", ["chest"], ["front_delts"], "dumbbell", "strength", "beginner", "fly"],
  ["floor-press-db", "push", "chest", ["chest", "triceps"], ["front_delts"], "dumbbell", "strength", "beginner", "bench"],
  ["band-chest-press", "push", "chest", ["chest"], ["triceps", "front_delts"], "band", "strength", "beginner", "pushup"],
  ["kb-floor-press", "push", "chest", ["chest", "triceps"], ["front_delts"], "kettlebell", "strength", "beginner", "bench"],

  // BACK (29)
  ["barbell-row", "pull", "back", ["upper_back", "lats"], ["biceps", "lower_back"], "barbell", "strength", "intermediate", "row"],
  ["lat-pulldown", "pull", "back", ["lats"], ["biceps", "upper_back"], "cable", "strength", "beginner", "pulldown"],
  ["weighted-pull-up", "pull", "back", ["lats", "upper_back"], ["biceps", "forearms"], "bodyweight", "strength", "advanced", "pullup"],
  ["neutral-pullup", "pull", "back", ["lats", "upper_back"], ["biceps"], "bodyweight", "strength", "intermediate", "pullup"],
  ["chin-up", "pull", "back", ["lats", "biceps"], ["upper_back"], "bodyweight", "strength", "intermediate", "pullup"],
  ["assisted-pullup", "pull", "back", ["lats"], ["biceps", "upper_back"], "machine", "strength", "beginner", "pullup"],
  ["table-row", "pull", "back", ["upper_back", "lats"], ["biceps", "abs"], "bodyweight", "strength", "beginner", "row"],
  ["towel-door-row", "pull", "back", ["upper_back", "lats"], ["biceps"], "bodyweight", "strength", "beginner", "row"],
  // Floor back work for bodyweight plans, nothing to pull on (21 December 2026, replacing the door and table rows).
  ["prone-ytw-raise", "pull", "back", ["upper_back", "rear_delts"], ["lower_back"], "bodyweight", "strength", "beginner", "fly"],
  ["prone-back-extension", "hinge", "back", ["upper_back", "lower_back"], ["glutes", "rear_delts"], "bodyweight", "strength", "beginner", "plank"],
  ["reverse-snow-angel", "pull", "back", ["upper_back", "rear_delts"], ["lats", "lower_back"], "bodyweight", "strength", "beginner", "fly"],
  ["door-frame-row", "pull", "back", ["lats", "upper_back"], ["biceps"], "bodyweight", "strength", "beginner", "row"],
  ["chest-supported-row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts"], "dumbbell", "strength", "beginner", "row"],
  ["single-arm-db-row", "pull", "back", ["lats", "upper_back"], ["biceps"], "dumbbell", "strength", "beginner", "row"],
  ["db-bent-over-row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts", "lower_back"], "dumbbell", "strength", "beginner", "row"],
  ["cable-seated-row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts"], "cable", "strength", "beginner", "row"],
  ["t-bar-row", "pull", "back", ["upper_back", "lats"], ["biceps", "lower_back"], "barbell", "strength", "intermediate", "row"],
  ["pendlay-row", "pull", "back", ["upper_back", "lats"], ["lower_back", "biceps"], "barbell", "strength", "advanced", "row"],
  ["machine-row", "pull", "back", ["upper_back", "lats"], ["biceps"], "machine", "strength", "beginner", "row"],
  ["straight-arm-pulldown", "pull", "back", ["lats"], ["triceps", "abs"], "cable", "strength", "beginner", "pulldown"],
  ["inverted-row", "pull", "back", ["upper_back", "lats"], ["biceps", "abs"], "bodyweight", "strength", "beginner", "row"],
  ["kb-gorilla-row", "pull", "back", ["lats", "upper_back"], ["lower_back", "biceps"], "kettlebell", "strength", "intermediate", "row"],
  ["band-row", "pull", "back", ["upper_back", "lats"], ["biceps"], "band", "strength", "beginner", "row"],
  ["band-pulldown", "pull", "back", ["lats"], ["biceps"], "band", "strength", "beginner", "pulldown"],
  ["seal-row", "pull", "back", ["upper_back", "lats"], ["biceps", "rear_delts"], "barbell", "strength", "intermediate", "row"],
  ["meadows-row", "pull", "back", ["lats", "upper_back"], ["biceps", "forearms"], "barbell", "strength", "intermediate", "row"],
  ["back-extension", "hinge", "back", ["lower_back", "glutes"], ["hamstrings"], "bodyweight", "strength", "beginner", "hinge"],
  ["db-pullover", "pull", "back", ["lats", "chest"], ["triceps"], "dumbbell", "strength", "intermediate", "fly"],
  ["bb-shrug", "pull", "back", ["upper_back"], ["forearms"], "barbell", "strength", "beginner", "carry"],

  // SHOULDERS (18)
  ["ohp", "push", "shoulders", ["front_delts", "side_delts"], ["triceps", "abs"], "barbell", "strength", "intermediate", "press"],
  ["seated-db-press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps"], "dumbbell", "strength", "beginner", "press"],
  ["arnold-press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps"], "dumbbell", "strength", "intermediate", "press"],
  ["machine-shoulder-press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps"], "machine", "strength", "beginner", "press"],
  ["landmine-press", "push", "shoulders", ["front_delts", "chest"], ["triceps", "abs"], "barbell", "strength", "beginner", "press"],
  ["push-press", "push", "shoulders", ["front_delts", "quads"], ["triceps", "glutes"], "barbell", "strength", "advanced", "press"],
  ["kb-overhead-press", "push", "shoulders", ["front_delts", "side_delts"], ["triceps", "abs"], "kettlebell", "strength", "intermediate", "press"],
  ["pike-push-up", "push", "shoulders", ["front_delts", "triceps"], ["upper_back"], "bodyweight", "strength", "intermediate", "pushup"],
  ["lateral-raise", "push", "shoulders", ["side_delts"], ["upper_back"], "dumbbell", "strength", "beginner", "fly"],
  ["cable-lateral-raise", "push", "shoulders", ["side_delts"], ["upper_back"], "cable", "strength", "beginner", "fly"],
  ["machine-lateral-raise", "push", "shoulders", ["side_delts"], ["upper_back"], "machine", "strength", "beginner", "fly"],
  ["band-lateral-raise", "push", "shoulders", ["side_delts"], ["upper_back"], "band", "strength", "beginner", "fly"],
  ["face-pull", "pull", "shoulders", ["rear_delts", "upper_back"], ["biceps"], "cable", "strength", "beginner", "row"],
  ["rear-delt-fly", "pull", "shoulders", ["rear_delts", "upper_back"], ["lats"], "dumbbell", "strength", "beginner", "fly"],
  ["reverse-pec-deck", "pull", "shoulders", ["rear_delts", "upper_back"], [], "machine", "strength", "beginner", "fly"],
  ["band-pull-apart", "pull", "shoulders", ["rear_delts", "upper_back"], [], "band", "strength", "beginner", "fly"],
  ["upright-row-cable", "pull", "shoulders", ["side_delts", "upper_back"], ["biceps"], "cable", "strength", "intermediate", "row"],
  ["front-raise-db", "push", "shoulders", ["front_delts"], ["side_delts"], "dumbbell", "strength", "beginner", "press"],

  // ARMS (20)
  ["bb-bicep-curl", "pull", "arms", ["biceps"], ["forearms"], "barbell", "strength", "beginner", "curl"],
  ["ez-bar-curl", "pull", "arms", ["biceps"], ["forearms"], "barbell", "strength", "beginner", "curl"],
  ["db-bicep-curl", "pull", "arms", ["biceps"], ["forearms"], "dumbbell", "strength", "beginner", "curl"],
  ["hammer-curl", "pull", "arms", ["biceps", "forearms"], [], "dumbbell", "strength", "beginner", "curl"],
  ["incline-db-curl", "pull", "arms", ["biceps"], ["forearms"], "dumbbell", "strength", "intermediate", "curl"],
  ["preacher-curl", "pull", "arms", ["biceps"], ["forearms"], "machine", "strength", "beginner", "curl"],
  ["cable-bicep-curl", "pull", "arms", ["biceps"], ["forearms"], "cable", "strength", "beginner", "curl"],
  ["concentration-curl", "pull", "arms", ["biceps"], ["forearms"], "dumbbell", "strength", "beginner", "curl"],
  ["band-bicep-curl", "pull", "arms", ["biceps"], ["forearms"], "band", "strength", "beginner", "curl"],
  ["cable-tricep-pushdown", "push", "arms", ["triceps"], [], "cable", "strength", "beginner", "tricep"],
  ["rope-tricep-pushdown", "push", "arms", ["triceps"], [], "cable", "strength", "beginner", "tricep"],
  ["overhead-cable-ext", "push", "arms", ["triceps"], [], "cable", "strength", "beginner", "tricep"],
  ["db-overhead-tricep", "push", "arms", ["triceps"], [], "dumbbell", "strength", "beginner", "tricep"],
  ["skullcrusher", "push", "arms", ["triceps"], ["forearms"], "barbell", "strength", "intermediate", "tricep"],
  ["close-grip-bench", "push", "arms", ["triceps", "chest"], ["front_delts"], "barbell", "strength", "intermediate", "bench"],
  ["bench-dip", "push", "arms", ["triceps"], ["front_delts", "chest"], "bodyweight", "strength", "beginner", "dip"],
  ["diamond-push-up", "push", "arms", ["triceps", "chest"], ["front_delts"], "bodyweight", "strength", "intermediate", "pushup"],
  ["band-tricep-pushdown", "push", "arms", ["triceps"], [], "band", "strength", "beginner", "tricep"],
  ["reverse-curl", "pull", "arms", ["forearms", "biceps"], [], "barbell", "strength", "beginner", "curl"],
  ["wrist-curl", "pull", "arms", ["forearms"], [], "dumbbell", "strength", "beginner", "curl"],

  // LEGS (34)
  ["back-squat", "squat", "legs", ["quads", "glutes"], ["hamstrings", "lower_back", "abs"], "barbell", "strength", "intermediate", "squat"],
  ["front-squat", "squat", "legs", ["quads"], ["glutes", "abs", "upper_back"], "barbell", "strength", "advanced", "squat"],
  ["goblet-squat", "squat", "legs", ["quads", "glutes"], ["abs"], "dumbbell", "strength", "beginner", "squat"],
  ["kb-goblet-squat", "squat", "legs", ["quads", "glutes"], ["abs"], "kettlebell", "strength", "beginner", "squat"],
  ["hack-squat", "squat", "legs", ["quads"], ["glutes"], "machine", "strength", "beginner", "squat"],
  ["leg-press", "squat", "legs", ["quads", "glutes"], ["hamstrings"], "machine", "strength", "beginner", "squat"],
  ["pendulum-squat", "squat", "legs", ["quads"], ["glutes"], "machine", "strength", "intermediate", "squat"],
  ["bodyweight-squat", "squat", "legs", ["quads", "glutes"], ["abs"], "bodyweight", "strength", "beginner", "squat"],
  ["box-squat", "squat", "legs", ["quads", "glutes"], ["hamstrings"], "barbell", "strength", "intermediate", "squat"],
  ["rdl", "hinge", "legs", ["hamstrings", "glutes"], ["lower_back", "forearms"], "barbell", "strength", "intermediate", "hinge"],
  ["db-rdl", "hinge", "legs", ["hamstrings", "glutes"], ["lower_back"], "dumbbell", "strength", "beginner", "hinge"],
  ["conv-deadlift", "hinge", "legs", ["hamstrings", "glutes", "lower_back"], ["quads", "upper_back", "forearms"], "barbell", "strength", "advanced", "hinge"],
  ["trap-bar-deadlift", "hinge", "legs", ["quads", "glutes", "hamstrings"], ["lower_back", "upper_back"], "barbell", "strength", "intermediate", "hinge"],
  ["single-leg-rdl", "hinge", "legs", ["hamstrings", "glutes"], ["abs", "calves"], "dumbbell", "strength", "intermediate", "hinge"],
  ["split-squat", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "abs"], "dumbbell", "strength", "intermediate", "lunge"],
  ["walking-lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "calves"], "dumbbell", "strength", "beginner", "lunge"],
  ["reverse-lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "dumbbell", "strength", "beginner", "lunge"],
  ["step-up", "lunge", "legs", ["quads", "glutes"], ["calves"], "dumbbell", "strength", "beginner", "lunge"],
  ["leg-extension", "squat", "legs", ["quads"], [], "machine", "strength", "beginner", "leg_ext"],
  ["leg-curl", "hinge", "legs", ["hamstrings"], ["calves"], "machine", "strength", "beginner", "leg_ext"],
  ["lying-leg-curl", "hinge", "legs", ["hamstrings"], ["calves"], "machine", "strength", "beginner", "leg_ext"],
  ["bw-split-squat", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "bodyweight", "strength", "beginner", "lunge"],
  ["bw-reverse-lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "bodyweight", "strength", "beginner", "lunge"],
  ["chair-split-squat", "lunge", "legs", ["quads", "glutes"], ["hamstrings"], "bodyweight", "strength", "intermediate", "lunge"],
  ["sissy-squat", "squat", "legs", ["quads"], ["abs"], "bodyweight", "strength", "intermediate", "squat"],
  ["bw-single-leg-rdl", "hinge", "legs", ["hamstrings", "glutes"], ["abs"], "bodyweight", "strength", "beginner", "hinge"],
  ["sliding-leg-curl", "hinge", "legs", ["hamstrings"], ["glutes", "abs"], "bodyweight", "strength", "beginner", "leg_ext"],
  ["nordic-negative", "hinge", "legs", ["hamstrings"], ["glutes"], "bodyweight", "strength", "intermediate", "leg_ext"],
  ["hamstring-walkout", "hinge", "legs", ["hamstrings"], ["glutes", "abs"], "bodyweight", "strength", "beginner", "hinge"],
  ["nordic-curl", "hinge", "legs", ["hamstrings"], ["glutes", "abs"], "bodyweight", "strength", "advanced", "leg_ext"],
  ["calf-raise", "squat", "legs", ["calves"], [], "machine", "strength", "beginner", "calf"],
  ["seated-calf-raise", "squat", "legs", ["calves"], [], "machine", "strength", "beginner", "calf"],
  ["single-leg-db-calf-raise", "squat", "legs", ["calves"], [], "dumbbell", "strength", "beginner", "calf"],
  ["leg-press-calf-raise", "squat", "legs", ["calves"], [], "machine", "strength", "beginner", "calf"],

  // GLUTES (10)
  ["hip-thrust", "hinge", "glutes", ["glutes"], ["hamstrings", "quads"], "barbell", "strength", "intermediate", "hinge"],
  ["glute-bridge", "hinge", "glutes", ["glutes"], ["hamstrings", "abs"], "bodyweight", "strength", "beginner", "hinge"],
  ["single-leg-bridge", "hinge", "glutes", ["glutes"], ["hamstrings", "abs"], "bodyweight", "strength", "intermediate", "hinge"],
  ["cable-pull-through", "hinge", "glutes", ["glutes", "hamstrings"], ["lower_back"], "cable", "strength", "beginner", "hinge"],
  ["kb-swing", "hinge", "glutes", ["glutes", "hamstrings"], ["lower_back", "abs"], "kettlebell", "strength", "intermediate", "hinge"],
  ["cable-glute-kickback", "hinge", "glutes", ["glutes"], ["hamstrings"], "cable", "strength", "beginner", "lunge"],
  ["hip-abduction", "lunge", "glutes", ["glutes"], [], "machine", "strength", "beginner", "leg_ext"],
  ["banded-lateral-walk", "lunge", "glutes", ["glutes"], ["quads"], "band", "strength", "beginner", "lunge"],
  ["sumo-deadlift", "hinge", "glutes", ["glutes", "quads", "hamstrings"], ["lower_back"], "barbell", "strength", "advanced", "hinge"],
  ["curtsy-lunge", "lunge", "glutes", ["glutes", "quads"], ["hamstrings"], "dumbbell", "strength", "beginner", "lunge"],

  // CORE & CARRIES (16)
  ["front-plank", "core", "core", ["abs"], ["obliques", "front_delts"], "bodyweight", "strength", "beginner", "plank"],
  ["side-plank", "core", "core", ["obliques", "abs"], ["glutes"], "bodyweight", "strength", "beginner", "plank"],
  ["dead-bug", "core", "core", ["abs"], ["obliques"], "bodyweight", "strength", "beginner", "crunch"],
  ["hollow-body-hold", "core", "core", ["abs"], ["obliques", "quads"], "bodyweight", "strength", "intermediate", "crunch"],
  ["hanging-knee-raise", "core", "core", ["abs"], ["forearms"], "bodyweight", "strength", "intermediate", "pullup"],
  ["hanging-leg-raise", "core", "core", ["abs"], ["forearms", "obliques"], "bodyweight", "strength", "advanced", "pullup"],
  ["cable-crunch", "core", "core", ["abs"], ["obliques"], "cable", "strength", "beginner", "crunch"],
  ["pallof-press", "core", "core", ["obliques", "abs"], [], "cable", "strength", "beginner", "twist"],
  ["band-pallof-press", "core", "core", ["obliques", "abs"], [], "band", "strength", "beginner", "twist"],
  ["cable-woodchop", "core", "core", ["obliques", "abs"], ["front_delts"], "cable", "strength", "intermediate", "twist"],
  ["ab-wheel-rollout", "core", "core", ["abs"], ["lats", "front_delts"], "bodyweight", "strength", "advanced", "plank"],
  ["bicycle-crunch", "core", "core", ["abs", "obliques"], [], "bodyweight", "strength", "beginner", "crunch"],
  ["russian-twist", "core", "core", ["obliques", "abs"], [], "bodyweight", "strength", "beginner", "twist"],
  ["farmers-carry", "carry", "full_body", ["forearms", "upper_back", "abs"], ["glutes", "calves"], "dumbbell", "strength", "beginner", "carry"],
  ["suitcase-carry", "carry", "core", ["obliques", "forearms"], ["upper_back", "abs"], "kettlebell", "strength", "beginner", "carry"],
  ["overhead-carry", "carry", "full_body", ["front_delts", "abs"], ["upper_back", "triceps"], "kettlebell", "strength", "intermediate", "carry"],

  // FULL BODY & CONDITIONING / CARDIO (14)
  ["run-thresh", "cardio", "full_body", ["quads", "calves", "hamstrings"], ["glutes", "abs"], "bodyweight", "cardio", "intermediate", "run"],
  ["run-z2", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run"],
  ["tempo-run", "cardio", "full_body", ["quads", "calves", "hamstrings"], ["glutes"], "bodyweight", "cardio", "intermediate", "run"],
  ["hill-sprints", "cardio", "full_body", ["glutes", "quads", "calves"], ["hamstrings"], "bodyweight", "cardio", "advanced", "run"],
  ["zone2-bike", "cardio", "legs", ["quads", "glutes"], ["calves"], "machine", "cardio", "beginner", "bike"],
  ["assault-bike-intervals", "cardio", "full_body", ["quads", "front_delts"], ["glutes", "upper_back"], "machine", "cardio", "intermediate", "bike"],
  ["rowing-erg", "cardio", "full_body", ["lats", "quads", "upper_back"], ["hamstrings", "biceps"], "machine", "cardio", "beginner", "row_erg"],
  ["ski-erg", "cardio", "full_body", ["lats", "triceps", "abs"], ["glutes"], "machine", "cardio", "intermediate", "row_erg"],
  ["skipping-rope", "cardio", "full_body", ["calves", "quads"], ["forearms"], "bodyweight", "cardio", "beginner", "jump"],
  ["box-jump", "squat", "full_body", ["quads", "glutes", "calves"], ["hamstrings"], "bodyweight", "cardio", "intermediate", "jump"],
  ["burpee", "cardio", "full_body", ["chest", "quads", "abs"], ["front_delts", "triceps"], "bodyweight", "cardio", "intermediate", "jump"],
  ["sled-push", "carry", "full_body", ["quads", "glutes", "calves"], ["abs"], "machine", "cardio", "intermediate", "carry"],
  ["kb-clean-press", "push", "full_body", ["front_delts", "glutes"], ["hamstrings", "triceps", "abs"], "kettlebell", "strength", "advanced", "press"],
  ["thruster-db", "squat", "full_body", ["quads", "front_delts", "glutes"], ["triceps", "abs"], "dumbbell", "strength", "intermediate", "squat"],

  // MOBILITY (10)
  ["worlds-greatest-stretch", "mobility", "full_body", ["glutes", "hamstrings", "upper_back"], ["abs"], "bodyweight", "mobility", "beginner", "stretch"],
  ["cat-cow", "mobility", "back", ["upper_back", "lower_back"], ["abs"], "bodyweight", "mobility", "beginner", "stretch"],
  ["90-90-hip-switch", "mobility", "glutes", ["glutes"], ["hamstrings"], "bodyweight", "mobility", "beginner", "stretch"],
  ["couch-stretch", "mobility", "legs", ["quads"], ["glutes"], "bodyweight", "mobility", "beginner", "stretch"],
  ["thoracic-open-book", "mobility", "back", ["upper_back", "chest"], ["rear_delts"], "bodyweight", "mobility", "beginner", "stretch"],
  ["band-shoulder-dislocate", "mobility", "shoulders", ["front_delts", "chest"], ["upper_back"], "band", "mobility", "beginner", "stretch"],
  ["ankle-knee-to-wall", "mobility", "legs", ["calves"], [], "bodyweight", "mobility", "beginner", "stretch"],
  ["pigeon-stretch", "mobility", "glutes", ["glutes"], ["lower_back"], "bodyweight", "mobility", "beginner", "stretch"],
  ["downward-dog", "mobility", "full_body", ["hamstrings", "calves"], ["lats"], "bodyweight", "mobility", "beginner", "stretch"],
  ["childs-pose-lat", "mobility", "back", ["lats", "upper_back"], ["lower_back"], "bodyweight", "mobility", "beginner", "stretch"],
];

/** How an event exercise is logged: what it tracks, and what the reps count when they are not reps. */
type EventRow = [row: Row, tracking: TrackingType, unit?: SetUnit];

// EVENT PLANS: race stations, functional fitness, fight camp, own sport sessions and repeatable benchmarks.
const EVENT_ROWS: EventRow[] = [
  [["run-distance", "cardio", "full_body", ["quads", "calves", "hamstrings"], ["glutes", "abs"], "bodyweight", "cardio", "beginner", "run"], "cardio", "metres"],
  [["run-minutes", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  [["row-distance", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "biceps", "abs"], "machine", "cardio", "beginner", "row_erg"], "cardio", "metres"],
  [["ski-distance", "cardio", "full_body", ["lats", "triceps", "abs"], ["glutes"], "machine", "cardio", "beginner", "row_erg"], "cardio", "metres"],
  [["row-calories", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "biceps", "abs"], "machine", "cardio", "beginner", "row_erg"], "cardio", "calories"],
  [["bike-calories", "cardio", "full_body", ["quads", "front_delts"], ["glutes", "upper_back"], "machine", "cardio", "beginner", "bike"], "cardio", "calories"],
  [["shuttle-run", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run"], "cardio", "metres"],
  [["sled-push-distance", "carry", "full_body", ["quads", "glutes", "calves"], ["abs", "triceps"], "other", "strength", "intermediate", "carry"], "loaded-time", "metres"],
  [["sled-pull-distance", "carry", "full_body", ["upper_back", "hamstrings"], ["biceps", "forearms", "glutes"], "other", "strength", "intermediate", "row"], "loaded-time", "metres"],
  [["burpee-broad-jump", "cardio", "full_body", ["quads", "glutes", "chest"], ["abs", "triceps", "calves"], "bodyweight", "strength", "intermediate", "jump"], "bodyweight", "metres"],
  [["farmers-carry-distance", "carry", "full_body", ["forearms", "upper_back", "abs"], ["glutes", "calves"], "dumbbell", "strength", "beginner", "carry"], "loaded-time", "metres"],
  [["backpack-carry", "carry", "full_body", ["upper_back", "abs"], ["glutes", "calves"], "other", "strength", "beginner", "carry"], "loaded-time", "metres"],
  [["sandbag-lunge", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "abs"], "other", "strength", "intermediate", "lunge"], "loaded-time", "metres"],
  [["lunge-distance", "lunge", "legs", ["quads", "glutes"], ["hamstrings", "abs"], "bodyweight", "strength", "beginner", "lunge"], "bodyweight", "metres"],
  [["wall-ball", "squat", "full_body", ["quads", "front_delts", "glutes"], ["triceps", "abs"], "other", "strength", "beginner", "squat"], "strength"],
  [["med-ball-slam", "core", "full_body", ["abs", "lats"], ["front_delts", "triceps"], "other", "strength", "beginner", "crunch"], "strength"],
  [["med-ball-rotation", "core", "core", ["obliques", "abs"], ["glutes", "front_delts"], "other", "strength", "intermediate", "twist"], "strength"],
  [["jump-squat", "squat", "legs", ["quads", "glutes", "calves"], ["hamstrings"], "bodyweight", "strength", "beginner", "jump"], "bodyweight"],
  [["broad-jump", "squat", "legs", ["glutes", "quads"], ["hamstrings", "calves"], "bodyweight", "strength", "beginner", "jump"], "bodyweight"],
  [["plyo-push-up", "push", "chest", ["chest", "triceps"], ["front_delts", "abs"], "bodyweight", "strength", "advanced", "pushup"], "bodyweight"],
  [["power-clean", "hinge", "full_body", ["glutes", "hamstrings", "upper_back"], ["quads", "front_delts"], "barbell", "strength", "advanced", "hinge"], "strength"],
  [["db-snatch", "hinge", "full_body", ["glutes", "front_delts"], ["hamstrings", "upper_back"], "dumbbell", "strength", "intermediate", "hinge"], "strength"],
  [["box-jump-over", "squat", "full_body", ["quads", "glutes", "calves"], ["hamstrings"], "other", "strength", "intermediate", "jump"], "bodyweight"],
  [["burpee-reps", "cardio", "full_body", ["chest", "quads", "abs"], ["front_delts", "triceps"], "bodyweight", "strength", "beginner", "jump"], "bodyweight"],
  [["mountain-climber", "cardio", "full_body", ["abs", "quads"], ["front_delts", "obliques"], "bodyweight", "strength", "beginner", "plank"], "time"],
  [["wall-walk", "push", "full_body", ["front_delts", "abs"], ["triceps", "upper_back"], "bodyweight", "strength", "advanced", "pushup"], "bodyweight"],
  [["handstand-hold", "push", "shoulders", ["front_delts", "side_delts"], ["triceps", "abs"], "bodyweight", "strength", "advanced", "press"], "time"],
  [["toes-to-bar", "core", "core", ["abs"], ["lats", "forearms"], "bodyweight", "strength", "advanced", "crunch"], "bodyweight"],
  [["conditioning-round", "cardio", "full_body", ["quads", "front_delts"], ["abs", "calves"], "bodyweight", "strength", "beginner", "bike"], "time"],
  // Plan engine cardio, coached by the plan and logged in minutes. Rides, walks and hikes open the GPS recorder.
  [["ride-minutes", "cardio", "legs", ["quads", "glutes"], ["calves", "hamstrings"], "other", "cardio", "beginner", "bike"], "cardio", "minutes"],
  [["swim-minutes", "cardio", "full_body", ["lats", "front_delts"], ["triceps", "abs"], "other", "cardio", "beginner", "stretch"], "cardio", "minutes"],
  [["walk-minutes", "cardio", "legs", ["quads", "calves"], ["glutes", "hamstrings"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  [["hike-minutes", "cardio", "legs", ["quads", "glutes", "calves"], ["hamstrings", "abs"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  [["row-minutes", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "biceps", "abs"], "machine", "cardio", "beginner", "row_erg"], "cardio", "minutes"],
  [["mobility-flow", "mobility", "full_body", ["hamstrings", "glutes"], ["lats", "calves"], "bodyweight", "cardio", "beginner", "stretch"], "cardio", "minutes"],
  // A member's own sport, logged in minutes.
  [["sport-boxing", "cardio", "full_body", ["front_delts", "abs"], ["obliques", "calves", "upper_back"], "bodyweight", "cardio", "beginner", "jump"], "cardio", "minutes"],
  [["sport-run", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  [["sport-class", "cardio", "full_body", ["quads", "abs"], ["glutes", "front_delts"], "bodyweight", "cardio", "beginner", "jump"], "cardio", "minutes"],
  [["sport-ride", "cardio", "legs", ["quads", "glutes"], ["calves", "hamstrings"], "bodyweight", "cardio", "beginner", "bike"], "cardio", "minutes"],
  [["sport-walk", "cardio", "legs", ["quads", "calves"], ["glutes", "hamstrings"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  [["sport-swim", "cardio", "full_body", ["lats", "front_delts"], ["triceps", "abs"], "bodyweight", "cardio", "beginner", "stretch"], "cardio", "minutes"],
  [["sport-team", "cardio", "full_body", ["quads", "calves"], ["hamstrings", "glutes"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  [["sport-other", "cardio", "full_body", ["quads", "abs"], ["calves"], "bodyweight", "cardio", "beginner", "run"], "cardio", "minutes"],
  // Benchmarks: the same test each time, more is better (goal-plans/benchmarks.ts).
  [["bench-rounds-12", "cardio", "full_body", ["quads", "chest", "lats"], ["abs", "triceps", "biceps"], "bodyweight", "strength", "intermediate", "squat"], "bodyweight", "rounds"],
  [["bench-row-10", "cardio", "full_body", ["upper_back", "quads"], ["hamstrings", "abs"], "machine", "strength", "beginner", "row_erg"], "bodyweight", "metres"],
  [["bench-bike-5", "cardio", "full_body", ["quads", "front_delts"], ["glutes"], "machine", "strength", "beginner", "bike"], "bodyweight", "calories"],
  [["bench-thruster-8", "cardio", "full_body", ["quads", "front_delts", "chest"], ["glutes", "triceps", "abs"], "dumbbell", "strength", "intermediate", "squat"], "bodyweight", "rounds"],
];

/** Safety notes for the at-home options, in the language in use. Bodyweight plans use these for back and hamstrings. */
const OWN_TEXT = (languageResources(FALLBACK_LANGUAGE)["cues"]?.["exercises"] ?? {}) as Record<string, { cues?: unknown; mistakes?: unknown; safety?: unknown }>;
const SAFETY_IDS = Object.keys(OWN_TEXT).filter((id) => OWN_TEXT[id]?.safety !== undefined);
export const HOME_SAFETY: Record<string, string> = {};
for (const id of SAFETY_IDS) Object.defineProperty(HOME_SAFETY, id, { enumerable: true, get: () => t(`cues:exercises.${id}.safety`) });

const eventTracking = new Map(EVENT_ROWS.map(([row, tracking, unit]) => [row[0], { tracking, unit }]));

/** An exercise’s name in English (UK), for rules that read the name. Never shown: members see `name`. */
export function englishExerciseName(id: string): string {
  let name = englishNames.get(id);
  if (name === undefined) {
    name = translate(FALLBACK_LANGUAGE, `exercises:names.${id}`);
    englishNames.set(id, name);
  }
  return name;
}
const englishNames = new Map<string, string>();

/**
 * The name rules match words against ("pull-up", "assisted"): the English one for a library exercise, whatever language
 * is in use, and the member's own name for their own exercise.
 */
export function exerciseRuleName(ex: Pick<Exercise, "id" | "name" | "custom">): string {
  return ex.custom ? ex.name : englishExerciseName(ex.id);
}

export const EXERCISES: Exercise[] = [...ROWS, ...EVENT_ROWS.map(([row]) => row)].map(
  ([id, movementPattern, muscleGroup, primaryMuscles, secondaryMuscles, equipment, type, difficulty, pose]) => {
    const own = OWN_TEXT[id];
    const ex: Exercise = {
      id,
      // Read from the language files each time, so they follow the language in use.
      get name() {
        return t(`exercises:names.${id}`);
      },
      movementPattern,
      muscleGroup,
      primaryMuscles,
      secondaryMuscles,
      equipment,
      type,
      trackingType: eventTracking.get(id)?.tracking ?? trackingTypeForExercise({ id, name: englishExerciseName(id), type, equipment, movementPattern }),
      difficulty,
      isLower: muscleGroup === "legs" || muscleGroup === "glutes" || movementPattern === "squat" || movementPattern === "hinge" || movementPattern === "lunge",
      pose,
      get cues() {
        return own?.cues ? tList(`cues:exercises.${id}.cues`) : DEFAULT_CUES[movementPattern];
      },
      get mistakes() {
        return own?.mistakes ? tList(`cues:exercises.${id}.mistakes`) : DEFAULT_MISTAKES[movementPattern];
      },
      ...(eventTracking.has(id) ? { event: true } : {}),
      ...(id !== "glute-bridge" && own?.safety ? { home: true } : {}),
      ...(eventTracking.get(id)?.unit ? { unit: eventTracking.get(id)!.unit } : {}),
    };
    if (own?.safety) Object.defineProperty(ex, "safety", { enumerable: true, get: () => t(`cues:exercises.${id}.safety`) });
    return ex;
  },
);

const BY_ID = new Map(EXERCISES.map((ex) => [ex.id, ex]));

// The member's own exercises, set by the app once they load. Kept here so every lookup (the logger, swap, add,
// the library and the plan editor) sees them without each caller passing them in.
let CUSTOM: Exercise[] = [];
let CUSTOM_BY_ID = new Map<string, Exercise>();

/** Replaces the member's custom exercises. Call with [] on sign-out. */
export function setCustomExercises(list: Exercise[]): void {
  CUSTOM = list.filter((e) => e.custom);
  CUSTOM_BY_ID = new Map(CUSTOM.map((ex) => [ex.id, ex]));
}

export function customExercises(): Exercise[] {
  return CUSTOM;
}

/** The library: the member's own exercises first, then the built-in ones. */
/**
 * Exercises kept out of plans and swaps (not for launch). Members can still find and log them themselves.
 * Door frame row and table row: an ordinary door frame or table may not take the pull (coach review, 21 December 2026).
 */
export const NOT_IN_PLANS_OR_SWAPS: ReadonlySet<string> = new Set(["door-frame-row", "table-row", "towel-door-row"]);

/** Whether plans and swaps may offer this exercise. */
export function inPlansAndSwaps(id: string): boolean {
  return !NOT_IN_PLANS_OR_SWAPS.has(id);
}

export function allExercises(): Exercise[] {
  return CUSTOM.length ? [...CUSTOM, ...EXERCISES] : EXERCISES;
}

/** Ids that were merged into another exercise. Old workouts, plans and templates still find theirs. */
export const MERGED_EXERCISE_IDS: Readonly<Record<string, string>> = { "cable-lat-pulldown": "lat-pulldown" };

/** Names these exercises had before. Saved plans, templates and workouts may still hold them. */
const OLD_NAMES: Readonly<Record<string, string>> = {
  "run-distance": "Run for Distance",
  "run-minutes": "Run for Time",
  "row-distance": "Row for Distance",
  "row-calories": "Row for Calories",
  "ski-distance": "Ski Erg for Distance",
  "bike-calories": "Air Bike for Calories",
  "farmers-carry-distance": "Farmer’s Carry for Distance",
  "lunge-distance": "Walking Lunge for Distance",
};

/** A saved exercise's name today: an old name becomes the new one, and any other is kept as it is. */
export function currentExerciseName(id: string, name: string): string {
  if (OLD_NAMES[id] === name) return BY_ID.get(id)?.name ?? name;
  // A library exercise saved under its English name shows in the language in use.
  const lib = BY_ID.get(MERGED_EXERCISE_IDS[id] ?? id);
  if (lib && sentenceCase(name) === englishExerciseName(lib.id)) return lib.name;
  // Names saved before the library moved to sentence case. A member's own exercise keeps the name they gave it.
  return BY_ID.has(MERGED_EXERCISE_IDS[id] ?? id) ? sentenceCase(name) : name;
}

/** "Distance", "Time": what tells two exercises with one name apart, such as Run. Null when it is counted in reps. */
export function countedIn(exercise: Pick<Exercise, "unit">): string | null {
  return exercise.unit ? t(`exercises:countedIn.${exercise.unit}`) : null;
}

export function exerciseById(id: string): Exercise | undefined {
  return BY_ID.get(MERGED_EXERCISE_IDS[id] ?? id) ?? CUSTOM_BY_ID.get(id);
}

// Older demo workouts used the pulldown ID for weighted pull-ups. Keep their loads separate.
export function canonicalExerciseId(id: string, name: string): string {
  if (id === "lat-pulldown" && name.trim().toLowerCase() === "weighted pull-up") return "weighted-pull-up";
  return MERGED_EXERCISE_IDS[id] ?? id;
}

export function exerciseLoadLabel(weightKg: number, id: string, name: string, unit: WeightUnit = "kg"): string {
  const exercise = exerciseById(canonicalExerciseId(id, name)) ?? findExerciseByName(name);
  return formatTrackedWeight(weightKg, exercise?.trackingType ?? "strength", isAssistedExercise(exercise), unit);
}

export function findExerciseByName(name: string): Exercise | undefined {
  const needle = name.trim().toLowerCase();
  const all = allExercises();
  // Saved plans and workouts hold English names: match those as well as names in the language in use.
  const english = (ex: Exercise) => (ex.custom ? ex.name : englishExerciseName(ex.id)).toLowerCase();
  return (
    all.find((ex) => ex.name.toLowerCase() === needle || english(ex) === needle) ??
    all.find((ex) => ex.name.toLowerCase().includes(needle) || english(ex).includes(needle))
  );
}

export function smartSwapAlternatives(
  exerciseId: string,
  ownedEquipment?: EquipmentType[],
  limit = 6,
): Exercise[] {
  const current = exerciseById(exerciseId);
  if (!current) return EXERCISES.slice(0, limit);
  const ownedSet = ownedEquipment && ownedEquipment.length > 0 ? new Set(ownedEquipment) : null;

  const scored = allExercises().filter((ex) => ex.id !== current.id && inPlansAndSwaps(ex.id))
    .map((ex) => {
      const samePattern = ex.movementPattern === current.movementPattern;
      const sharedPrimary = ex.primaryMuscles.filter((m) => current.primaryMuscles.includes(m)).length;
      const sameGroup = ex.muscleGroup === current.muscleGroup;
      const hasEquip = !ownedSet || ownedSet.has(ex.equipment);
      const score =
        (samePattern ? 40 : 0) +
        sharedPrimary * 25 +
        (sameGroup ? 10 : 0) +
        (hasEquip ? 30 : 0) +
        (ex.type === current.type ? 10 : 0);
      return { ex, score, samePattern, sharedPrimary, hasEquip };
    })
    .filter((item) => item.samePattern || item.sharedPrimary > 0)
    .sort((a, b) => b.score - a.score);

  if (ownedSet) {
    const ownedMatches = scored.filter((item) => item.hasEquip);
    if (ownedMatches.length >= 3) return ownedMatches.slice(0, limit).map((item) => item.ex);
  }
  return scored.slice(0, limit).map((item) => item.ex);
}

export function filterExercises(opts: {
  query?: string | undefined;
  muscleGroup?: MuscleGroup | "all" | undefined;
  equipment?: EquipmentType | "all" | undefined;
  movementPattern?: MovementPattern | "all" | undefined;
  difficulty?: Difficulty | "all" | undefined;
  type?: ExerciseType | "all" | undefined;
  ownedOnly?: boolean | undefined;
  ownedEquipment?: EquipmentType[] | undefined;
}): Exercise[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  const ownedSet = opts.ownedOnly && opts.ownedEquipment && opts.ownedEquipment.length > 0 ? new Set(opts.ownedEquipment) : null;
  return allExercises().filter((ex) => {
    if (opts.muscleGroup && opts.muscleGroup !== "all" && ex.muscleGroup !== opts.muscleGroup) return false;
    if (opts.equipment && opts.equipment !== "all" && ex.equipment !== opts.equipment) return false;
    if (opts.movementPattern && opts.movementPattern !== "all" && ex.movementPattern !== opts.movementPattern) return false;
    if (opts.difficulty && opts.difficulty !== "all" && ex.difficulty !== opts.difficulty) return false;
    if (opts.type && opts.type !== "all" && ex.type !== opts.type) return false;
    if (ownedSet && !ownedSet.has(ex.equipment)) return false;
    if (!q) return true;
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.equipment.toLowerCase().includes(q) ||
      ex.movementPattern.toLowerCase().includes(q) ||
      ex.primaryMuscles.some((m) => MUSCLE_LABELS[m].toLowerCase().includes(q))
    );
  });
}

export function countActiveSheetFilters(opts: {
  equipment?: EquipmentType | "all" | undefined;
  movementPattern?: MovementPattern | "all" | undefined;
  difficulty?: Difficulty | "all" | undefined;
  ownedOnly?: boolean | undefined;
}): number {
  let count = 0;
  if (opts.equipment && opts.equipment !== "all") count += 1;
  if (opts.movementPattern && opts.movementPattern !== "all") count += 1;
  if (opts.difficulty && opts.difficulty !== "all") count += 1;
  if (opts.ownedOnly) count += 1;
  return count;
}