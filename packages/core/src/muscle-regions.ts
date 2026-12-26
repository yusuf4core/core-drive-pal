// Muscle weights per exercise, by body region: primary muscles weigh 1, secondary 0.5. Region names match
// react-native-body-highlighter's slugs exactly, so the muscle map can draw them as they are. Pure.
import { t } from "./i18n.ts";
import { EXERCISES, type Exercise, type MuscleZone } from "./exercises.ts";

export const MUSCLE_REGIONS = [
  "chest",
  "front-deltoids",
  "back-deltoids",
  "trapezius",
  "upper-back",
  "lower-back",
  "biceps",
  "triceps",
  "forearm",
  "abs",
  "obliques",
  "gluteal",
  "quadriceps",
  "hamstring",
  "adductor",
  "abductors",
  "calves",
] as const;
export type MuscleRegion = (typeof MUSCLE_REGIONS)[number];

export const REGION_LABELS: Record<MuscleRegion, string> = {
  get chest() { return t("train:muscleRegions.chest"); },
  get "front-deltoids"() { return t("train:muscleRegions.frontShoulders"); },
  get "back-deltoids"() { return t("train:muscleRegions.rearShoulders"); },
  get trapezius() { return t("train:muscleRegions.trapezius"); },
  get "upper-back"() { return t("train:muscleRegions.upperBackAndLats"); },
  get "lower-back"() { return t("train:muscleRegions.lowerBack"); },
  get biceps() { return t("train:muscleRegions.biceps"); },
  get triceps() { return t("train:muscleRegions.triceps"); },
  get forearm() { return t("train:muscleRegions.forearm"); },
  get abs() { return t("train:muscleRegions.abs"); },
  get obliques() { return t("train:muscleRegions.obliques"); },
  get gluteal() { return t("train:muscleRegions.gluteal"); },
  get quadriceps() { return t("train:muscleRegions.quadriceps"); },
  get hamstring() { return t("train:muscleRegions.hamstring"); },
  get adductor() { return t("train:muscleRegions.innerThighs"); },
  get abductors() { return t("train:muscleRegions.outerHips"); },
  get calves() { return t("train:muscleRegions.calves"); },
};

export const PRIMARY_WEIGHT = 1;
export const SECONDARY_WEIGHT = 0.5;

export type MuscleWeight = { region: MuscleRegion; weight: number };

export function isMuscleRegion(x: unknown): x is MuscleRegion {
  return typeof x === "string" && (MUSCLE_REGIONS as readonly string[]).includes(x);
}

/**
 * The regions a library muscle zone covers. Side delts show on both the front and back view of the map, so they
 * count for both deltoid regions.
 */
export const ZONE_REGIONS: Record<MuscleZone, MuscleRegion[]> = {
  chest: ["chest"],
  front_delts: ["front-deltoids"],
  side_delts: ["front-deltoids", "back-deltoids"],
  rear_delts: ["back-deltoids"],
  biceps: ["biceps"],
  triceps: ["triceps"],
  forearms: ["forearm"],
  abs: ["abs"],
  obliques: ["obliques"],
  quads: ["quadriceps"],
  upper_back: ["upper-back"],
  lats: ["upper-back"],
  lower_back: ["lower-back"],
  glutes: ["gluteal"],
  hamstrings: ["hamstring"],
  calves: ["calves"],
};

/** The library zone for a region, so a custom exercise picked by region still filters and balances like the rest. */
export const REGION_ZONE: Record<MuscleRegion, MuscleZone> = {
  chest: "chest",
  "front-deltoids": "front_delts",
  "back-deltoids": "rear_delts",
  trapezius: "upper_back",
  "upper-back": "upper_back",
  "lower-back": "lower_back",
  biceps: "biceps",
  triceps: "triceps",
  forearm: "forearms",
  abs: "abs",
  obliques: "obliques",
  gluteal: "glutes",
  quadriceps: "quads",
  hamstring: "hamstrings",
  adductor: "quads",
  abductors: "glutes",
  calves: "calves",
};

// Regions the library's zones have no name for: traps, inner thighs and outer hips. Weights by exercise id. A weight
// here replaces the zone's own: a shrug is listed under upper back, but its traps lead and the rest only helps.
const EXTRA: Record<string, Partial<Record<MuscleRegion, number>>> = {
  "bb-shrug": { trapezius: 1, "upper-back": 0.5 },
  "upright-row-cable": { trapezius: 1 },
  "farmers-carry": { trapezius: 1 },
  "farmers-carry-distance": { trapezius: 1 },
  "sandbag-lunge": { adductor: 0.5 },
  "lunge-distance": { adductor: 0.5 },
  "power-clean": { trapezius: 0.5 },
  "wall-ball": { adductor: 0.5 },
  "suitcase-carry": { trapezius: 0.5 },
  "overhead-carry": { trapezius: 0.5 },
  "conv-deadlift": { trapezius: 0.5, adductor: 0.5 },
  "trap-bar-deadlift": { trapezius: 0.5 },
  "sumo-deadlift": { adductor: 1, trapezius: 0.5 },
  "barbell-row": { trapezius: 0.5 },
  "pendlay-row": { trapezius: 0.5 },
  "t-bar-row": { trapezius: 0.5 },
  "seal-row": { trapezius: 0.5 },
  "chest-supported-row": { trapezius: 0.5 },
  "cable-seated-row": { trapezius: 0.5 },
  "machine-row": { trapezius: 0.5 },
  "face-pull": { trapezius: 0.5 },
  "back-squat": { adductor: 0.5 },
  "front-squat": { adductor: 0.5 },
  "box-squat": { adductor: 0.5 },
  "goblet-squat": { adductor: 0.5 },
  "kb-goblet-squat": { adductor: 0.5 },
  "leg-press": { adductor: 0.5 },
  "split-squat": { adductor: 0.5 },
  "walking-lunge": { adductor: 0.5 },
  "reverse-lunge": { adductor: 0.5 },
  "curtsy-lunge": { adductor: 1, abductors: 0.5 },
  "hip-abduction": { abductors: 1 },
  "banded-lateral-walk": { abductors: 1 },
  "single-leg-bridge": { abductors: 0.5 },
  "side-plank": { abductors: 0.5 },
};

/** An exercise's weight on each region it works, heaviest first. A region worked twice keeps its higher weight. */
export function exerciseMuscleWeights(ex: Pick<Exercise, "id" | "primaryMuscles" | "secondaryMuscles"> & { regions?: MuscleWeight[] | undefined }): MuscleWeight[] {
  if (ex.regions) return sortWeights(ex.regions);
  const out = new Map<MuscleRegion, number>();
  const add = (region: MuscleRegion, weight: number) => out.set(region, Math.max(out.get(region) ?? 0, weight));
  for (const z of ex.primaryMuscles) for (const r of ZONE_REGIONS[z]) add(r, PRIMARY_WEIGHT);
  for (const z of ex.secondaryMuscles) for (const r of ZONE_REGIONS[z]) add(r, SECONDARY_WEIGHT);
  for (const [r, w] of Object.entries(EXTRA[ex.id] ?? {})) out.set(r as MuscleRegion, w);
  return sortWeights([...out].map(([region, weight]) => ({ region, weight })));
}

/** Weights from a custom exercise's picks: primary 1, secondary 0.5, a region in both counts as primary. */
export function weightsFromPicks(primary: readonly string[], secondary: readonly string[]): MuscleWeight[] {
  const p = primary.filter(isMuscleRegion);
  const s = secondary.filter((r): r is MuscleRegion => isMuscleRegion(r) && !p.includes(r));
  return sortWeights([...new Set(p)].map((region) => ({ region, weight: PRIMARY_WEIGHT })).concat([...new Set(s)].map((region) => ({ region, weight: SECONDARY_WEIGHT }))));
}

function sortWeights(list: MuscleWeight[]): MuscleWeight[] {
  return [...list].sort((a, b) => b.weight - a.weight || MUSCLE_REGIONS.indexOf(a.region) - MUSCLE_REGIONS.indexOf(b.region));
}

/** Every built-in exercise's rows for the exercise_muscles table. The table must match these: a change here needs a migration too. */
export function builtInMuscleRows(): Array<{ exercise_id: string; region: MuscleRegion; weight: number }> {
  return EXERCISES.flatMap((ex) => exerciseMuscleWeights(ex).map((w) => ({ exercise_id: ex.id, region: w.region, weight: w.weight })));
}
