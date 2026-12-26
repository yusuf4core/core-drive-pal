// A member's own exercises: name, muscles, equipment and how it is tracked. Private to them. In workouts and plans
// they have the id "custom-<row id>". Pure.
import { t } from "./i18n.ts";
import { fittingLines } from "./exercise-fit.ts";
import { allExercises, DEFAULT_CUES, DEFAULT_MISTAKES, EXERCISES, hasOwnCues, type EquipmentType, type Exercise, type MovementPattern, type MuscleGroup, type MuscleZone } from "./exercises.ts";
import { isMuscleRegion, REGION_ZONE, weightsFromPicks, ZONE_REGIONS, type MuscleRegion } from "./muscle-regions.ts";
import type { TrackingType } from "./tracking.ts";
import type { WeightUnit } from "./units.ts";

export type CustomExerciseKind = "weight_reps" | "bodyweight" | "assisted" | "time" | "distance";

export const CUSTOM_KINDS: ReadonlyArray<{ id: CustomExerciseKind; label: string; hint: string }> = [
  { id: "weight_reps", get label() { return t("train:customExercises.weightAndReps"); }, get hint() { return customKindHint("weight_reps", "kg"); } },
  { id: "bodyweight", get label() { return t("train:customExercises.bodyweight"); }, get hint() { return t("train:customExercises.logReps"); } },
  { id: "assisted", get label() { return t("train:customExercises.assisted"); }, get hint() { return customKindHint("assisted", "kg"); } },
  { id: "time", get label() { return t("train:customExercises.time"); }, get hint() { return t("train:customExercises.logSeconds"); } },
  { id: "distance", get label() { return t("train:customExercises.distance"); }, get hint() { return t("train:customExercises.logMetres"); } },
];

/** How a kind is logged, naming the member's weight unit where it takes a weight ("Log lb and reps"). Display only. */
export function customKindHint(kind: CustomExerciseKind, unit: WeightUnit = "kg"): string {
  if (kind === "weight_reps") return t("train:customExercises.logWeightAndReps", { unit });
  if (kind === "assisted") return t("train:customExercises.logTheHelpIn", { unit });
  return CUSTOM_KINDS.find((k) => k.id === kind)?.hint ?? "";
}

/**
 * The equipment once a kind is chosen on New exercise. An assisted exercise is helped by a machine, a cable stack or a
 * band (a custom Assisted exercise logs as assisted whatever its equipment: customToExercise sets `assisted`), so
 * choosing Assisted keeps Machine, Cable or Band and moves any other equipment to Machine. Every other kind keeps
 * what was chosen. Form state only.
 */
export function equipmentForKind(kind: CustomExerciseKind, equipment: EquipmentType): EquipmentType {
  if (kind !== "assisted") return equipment;
  return equipment === "machine" || equipment === "cable" || equipment === "band" ? equipment : "machine";
}

/** Muscles are body regions (muscle-regions.ts), the same names the muscle map uses. */
export type CustomExerciseInput = {
  name: string;
  primaryMuscles: MuscleRegion[];
  secondaryMuscles: MuscleRegion[];
  equipment: EquipmentType;
  kind: CustomExerciseKind;
  /** The member's own how-to cues, one per line. Optional. */
  cues?: string[];
};

/** A saved custom exercise, as the database holds it. */
export type CustomExerciseRow = {
  id: string;
  name: string;
  primary_muscles: string[];
  secondary_muscles: string[];
  equipment: string;
  kind: CustomExerciseKind;
  cues?: string[] | null;
};

export const MAX_CUES = 6;
export const MAX_CUE_LENGTH = 120;

/** Cues from text, one per line: trimmed, blanks and repeats dropped, at most six. */
export function cuesFromText(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const cue = line.replace(/^[-*\u2022\s]+/, "").trim().replace(/\s+/g, " ").slice(0, MAX_CUE_LENGTH);
    if (cue && !out.some((c) => c.toLowerCase() === cue.toLowerCase())) out.push(cue);
  }
  return out.slice(0, MAX_CUES);
}

export const CUSTOM_PREFIX = "custom-";
const LOWER: ReadonlySet<MuscleRegion> = new Set(["quadriceps", "hamstring", "gluteal", "calves", "adductor", "abductors"]);

/** Region names from a saved row. Rows saved before regions existed held library zone names: they map across. */
function regionsOf(names: readonly string[]): MuscleRegion[] {
  const out: MuscleRegion[] = [];
  for (const n of names) {
    const found = isMuscleRegion(n) ? [n] : (ZONE_REGIONS[n as MuscleZone] ?? []);
    for (const r of found) if (!out.includes(r)) out.push(r);
  }
  return out;
}

const zonesOf = (regions: readonly MuscleRegion[]) => [...new Set(regions.map((r) => REGION_ZONE[r]))];

export function isCustomId(id: string): boolean {
  return id.startsWith(CUSTOM_PREFIX);
}

export function customRowId(exerciseId: string): string | null {
  return isCustomId(exerciseId) ? exerciseId.slice(CUSTOM_PREFIX.length) : null;
}

/** The muscle group a primary muscle belongs to, for library filters. */
export function groupForZone(zone: MuscleZone): MuscleGroup {
  if (zone === "chest") return "chest";
  if (zone === "upper_back" || zone === "lats" || zone === "lower_back") return "back";
  if (zone === "front_delts" || zone === "side_delts" || zone === "rear_delts") return "shoulders";
  if (zone === "biceps" || zone === "triceps" || zone === "forearms") return "arms";
  if (zone === "glutes") return "glutes";
  if (zone === "abs" || zone === "obliques") return "core";
  return "legs";
}

/** A movement pattern from the main muscle, so custom work counts in plan balance checks. */
export function patternForZone(zone: MuscleZone, kind: CustomExerciseKind): MovementPattern {
  if (kind === "distance") return "cardio";
  if (zone === "chest" || zone === "front_delts" || zone === "side_delts" || zone === "triceps") return "push";
  if (zone === "upper_back" || zone === "lats" || zone === "rear_delts" || zone === "biceps" || zone === "forearms") return "pull";
  if (zone === "quads" || zone === "calves") return "squat";
  if (zone === "hamstrings" || zone === "glutes" || zone === "lower_back") return "hinge";
  return "core";
}

function trackingFor(kind: CustomExerciseKind): TrackingType {
  if (kind === "bodyweight") return "bodyweight";
  if (kind === "time") return "time";
  if (kind === "distance") return "cardio";
  return "strength";
}

/** A saved row as a library exercise. Unknown muscles are dropped; a row with none left falls back to full body. */
export function customExerciseFromRow(row: CustomExerciseRow): Exercise {
  const primaryRegions = regionsOf(row.primary_muscles);
  const secondaryRegions = regionsOf(row.secondary_muscles).filter((r) => !primaryRegions.includes(r));
  const primary = zonesOf(primaryRegions);
  const secondary = zonesOf(secondaryRegions).filter((z) => !primary.includes(z));
  const main = primary[0] ?? "abs";
  const pattern = patternForZone(main, row.kind);
  const equipment = (["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "band"] as const).find((e) => e === row.equipment) ?? "bodyweight";
  return {
    id: `${CUSTOM_PREFIX}${row.id}`,
    name: row.name.trim(),
    movementPattern: pattern,
    muscleGroup: primary.length ? groupForZone(main) : "full_body",
    primaryMuscles: primary,
    secondaryMuscles: secondary,
    equipment,
    type: row.kind === "distance" ? "cardio" : "strength",
    trackingType: trackingFor(row.kind),
    difficulty: "beginner",
    isLower: primaryRegions.length > 0 && primaryRegions.every((m) => LOWER.has(m)),
    pose: "stretch",
    cues: (row.cues ?? []).filter((c) => c.trim()).slice(0, MAX_CUES),
    mistakes: [],
    custom: true,
    regions: weightsFromPicks(primaryRegions, secondaryRegions),
    ...(row.kind === "assisted" ? { assisted: true } : {}),
    ...(row.kind === "distance" ? { unit: "metres" as const } : {}),
  };
}

/**
 * How-to cues. A custom exercise shows only the member's own cues, never generic ones: `own` is true and the list
 * may be empty ("Add your own cues"). A built-in exercise without written cues falls back to its movement's.
 */
export function cuesFor(ex: Exercise): { cues: string[]; mistakes: string[]; general: boolean; own: boolean } {
  if (ex.custom) return { cues: ex.cues, mistakes: [], general: false, own: true };
  // A library exercise's `cues` fall back to its movement's general cues, so ask the language file which it has.
  const cues = ex.cues.length ? ex.cues : DEFAULT_CUES[ex.movementPattern] ?? [];
  const mistakes = ex.cues.length ? ex.mistakes : DEFAULT_MISTAKES[ex.movementPattern] ?? [];
  // General lines that cannot apply to this exercise are withheld (exercise-fit.ts); its own lines always show.
  const shown = fittingLines(ex, "cues", cues);
  return { cues: shown, mistakes: fittingLines(ex, "mistakes", mistakes), general: shown.length > 0 && !hasOwnCues(ex.id), own: false };
}

export type CustomExerciseErrors = Partial<Record<"name" | "primaryMuscles" | "secondaryMuscles", string>>;

/** Checks a custom exercise before saving. `editingId` is the exercise being edited, so it may keep its own name. */
export function validateCustomExercise(input: CustomExerciseInput, editingId?: string): CustomExerciseErrors {
  const errors: CustomExerciseErrors = {};
  const name = input.name.trim();
  if (name.length < 2) errors.name = t("train:customExercises.giveItAName");
  else if (name.length > 60) errors.name = t("train:customExercises.keepTheNameUnder60");
  else {
    const lower = name.toLowerCase();
    if (EXERCISES.some((e) => e.name.toLowerCase() === lower)) errors.name = t("train:customExercises.thatOneIsInThe");
    else if (allExercises().some((e) => e.custom && e.id !== editingId && e.name.toLowerCase() === lower)) errors.name = t("train:customExercises.youHaveAnExerciseWith");
  }
  if (input.primaryMuscles.length === 0) errors.primaryMuscles = t("train:customExercises.pickTheMainMuscleIt");
  else if (input.primaryMuscles.length > 4) errors.primaryMuscles = t("train:customExercises.pickUpTo4Main");
  if (input.secondaryMuscles.length > 6) errors.secondaryMuscles = t("train:customExercises.pickUpTo6");
  return errors;
}

/** The row to save, with secondary muscles that repeat a main one dropped. */
export function customExerciseRow(input: CustomExerciseInput): Omit<CustomExerciseRow, "id" | "cues"> & { cues: string[] } {
  return {
    name: input.name.trim().replace(/\s+/g, " "),
    primary_muscles: [...new Set(input.primaryMuscles)],
    secondary_muscles: [...new Set(input.secondaryMuscles)].filter((m) => !input.primaryMuscles.includes(m)),
    equipment: input.equipment,
    kind: input.kind,
    cues: cuesFromText((input.cues ?? []).join("\n")),
  };
}
