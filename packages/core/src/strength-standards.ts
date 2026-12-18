// 4Core's strength standards: the estimated 1RM, as a multiple of bodyweight, that marks each level for a lift, by
// sex, age band and bodyweight band. The table in the database (strength_standards) is exactly strengthStandardRows();
// packages/api/tests/workouts.ts checks they agree. A change here comes with a new migration.
//
// These are 4Core's own tables, built from published research, not copied from another app. How they are built:
//
// 1. Anchors, for adults of reference bodyweight: the 90th percentiles for drug-tested, unequipped lifters aged 18 to 35
//    in van den Hoek DJ, Beaumont PL, van den Hoek AK, et al. Normative data for the squat, bench press and deadlift
//    exercises in powerlifting: data from 809,986 competition entries. J Sci Med Sport. 2024;27(10):734-742.
//    doi:10.1016/j.jsams.2024.07.005. Squat 2.83 x bodyweight male, 2.26 female; bench 1.95 and 1.35; deadlift 3.25
//    and 2.66.
// 2. Levels, 4Core's own estimate: Intermediate is 40% of that 90th percentile, Advanced 65% and Elite 85%, the same
//    for every lift. No published study sets these steps.
// 3. Bodyweight: strength scales with body mass to the power 0.67, not 1 (Jaric S. Muscle strength testing: use of
//    normalisation for body size. Sports Med. 2002;32(10):615-631. doi:10.2165/00007256-200232100-00002). So the ratio
//    a level needs falls as bodyweight rises: ratio x (reference / bodyweight)^(1/3), at the middle of each band.
//    Reference bodyweights are 80 kg (male) and 60 kg (female).
// 4. Age: strength peaks between about 18 and 35 and falls after 40 (Keller K, Engelhardt M. Strength and muscle mass
//    loss with aging process. Muscles Ligaments Tendons J. 2013;3(4):346-350), more slowly in people who keep
//    training (Latella C, et al. Sports Med. 2024;54(3):753-774. doi:10.1007/s40279-023-01962-6). The age factors
//    follow the decline across age groups in van den Hoek 2024 (over 80s reach about 60% of young adults' ratios).
//    Under 18s use lower factors, in line with Lloyd RS, et al. Position statement on youth resistance training: the
//    2014 International Consensus. Br J Sports Med. 2014;48(7):498-505. doi:10.1136/bjsports-2013-092952
// 5. Lifts beyond the big three (ESTIMATED_LIFTS: overhead press, pull-up, row, hip thrust, curl, close-grip bench) have
//    no large normative data set. Their 90th percentiles are 4Core's estimates, set against the bench press or deadlift.
//    A level that rests only on these shows as "Estimated level". Replaced by 4Core percentiles once there are enough members.
// 6. Pull-ups count bodyweight plus added load, so Intermediate needs at least one unassisted pull-up at any age or weight.
//
// Estimated 1RM uses the Epley formula (est1RM in programmes.ts), from sets of 10 reps or fewer.
import { t as tx, translatedLabels } from "./i18n.ts";
import type { Sex } from "./goals.ts";

/** The research cited above, for the app to show. */
export const STANDARD_SOURCES: ReadonlyArray<{ used: string; cite: string; url: string }> = [
  { get used() { return tx("train:strengthStandards.squatBenchPressAndDeadlift"); }, get cite() { return tx("train:strengthStandards.vanDenHoekAndOthers"); }, url: "https://doi.org/10.1016/j.jsams.2024.07.005" },
  { get used() { return tx("train:strengthStandards.sourcesBodyweight"); }, get cite() { return tx("train:strengthStandards.jaric2002StrengthAndBody"); }, url: "https://doi.org/10.2165/00007256-200232100-00002" },
  { get used() { return tx("train:strengthStandards.sourcesAge"); }, get cite() { return tx("train:strengthStandards.latellaAndOthers2024Strength"); }, url: "https://doi.org/10.1007/s40279-023-01962-6" },
  { get used() { return tx("train:strengthStandards.under18s"); }, get cite() { return tx("train:strengthStandards.lloydAndOthers2014Youth"); }, url: "https://doi.org/10.1136/bjsports-2013-092952" },
];

export const STANDARD_LIFTS = ["squat", "bench", "deadlift", "overhead-press", "pull-up", "row", "hip-thrust", "curl", "close-grip-bench"] as const;
export type StandardLift = (typeof STANDARD_LIFTS)[number];

export const LIFT_LABELS: Record<StandardLift, string> = {
  get squat() { return tx("train:strengthStandards.squat"); },
  get bench() { return tx("train:strengthStandards.benchPress"); },
  get deadlift() { return tx("train:strengthStandards.deadlift"); },
  get "overhead-press"() { return tx("train:strengthStandards.overheadPress"); },
  get "pull-up"() { return tx("train:strengthStandards.pullUp"); },
  get row() { return tx("train:strengthStandards.barbellRow"); },
  get "hip-thrust"() { return tx("train:strengthStandards.hipThrust"); },
  get curl() { return tx("train:strengthStandards.barbellCurl"); },
  get "close-grip-bench"() { return tx("train:strengthStandards.closeGripBench"); },
};

export const STRENGTH_LEVELS = ["beginner", "intermediate", "advanced", "elite"] as const;
export type StrengthLevel = (typeof STRENGTH_LEVELS)[number];
export const LEVEL_LABELS: Record<StrengthLevel, string> = translatedLabels(STRENGTH_LEVELS, "train:strengthStandards.levels");

/** The ratio each level starts at. Beginner starts at zero. */
export type Thresholds = { intermediate: number; advanced: number; elite: number };

/** Reference bodyweights the base ratios are set at. */
export const REFERENCE_BODYWEIGHT: Record<Sex, number> = { male: 80, female: 60 };

/** Lifts with no published norms: their anchors below are 4Core's estimates. */
export const ESTIMATED_LIFTS: readonly StandardLift[] = ["overhead-press", "pull-up", "row", "hip-thrust", "curl", "close-grip-bench"];
export const isEstimatedLift = (lift: StandardLift): boolean => ESTIMATED_LIFTS.includes(lift);

/** Where each level starts, as a share of the 90th percentile. The same for every lift. */
export const LEVEL_SHARE: Thresholds = { intermediate: 0.4, advanced: 0.65, elite: 0.85 };

/** 90th percentile ratios for adults aged 18 to 39 at the reference bodyweight. */
export const P90: Record<Sex, Record<StandardLift, number>> = {
  male: {
    // van den Hoek 2024.
    squat: 2.83,
    bench: 1.95,
    deadlift: 3.25,
    // 4Core estimates (ESTIMATED_LIFTS).
    "overhead-press": 1.25,
    "pull-up": 1.95,
    row: 1.65,
    "hip-thrust": 3.25,
    curl: 0.9,
    "close-grip-bench": 1.7,
  },
  female: {
    // van den Hoek 2024.
    squat: 2.26,
    bench: 1.35,
    deadlift: 2.66,
    // 4Core estimates (ESTIMATED_LIFTS).
    "overhead-press": 0.85,
    "pull-up": 1.7,
    row: 1.2,
    "hip-thrust": 2.7,
    curl: 0.6,
    "close-grip-bench": 1.2,
  },
};

/** The least each pull-up level asks for: 1.0 is one unassisted pull-up. The steps keep the levels apart above it. */
const PULL_UP_FLOOR: Thresholds = { intermediate: 1, advanced: 1.1, elite: 1.2 };

export const AGE_BANDS = [
  { id: "13-15", min: 13, max: 15, factor: 0.75 },
  { id: "16-17", min: 16, max: 17, factor: 0.9 },
  { id: "18-39", min: 18, max: 39, factor: 1 },
  { id: "40-49", min: 40, max: 49, factor: 0.94 },
  { id: "50-59", min: 50, max: 59, factor: 0.86 },
  { id: "60-69", min: 60, max: 69, factor: 0.77 },
  { id: "70-79", min: 70, max: 79, factor: 0.68 },
  { id: "80+", min: 80, max: 150, factor: 0.6 },
] as const;
export type AgeBand = (typeof AGE_BANDS)[number]["id"];

/**
 * Lower bound of each 10 kg bodyweight band. A band runs up to the next one; the first also takes anyone lighter and
 * the last anyone heavier. Bands are centred on round numbers, so the reference bodyweights sit at a band's middle.
 */
export const BODYWEIGHT_BANDS = [45, 55, 65, 75, 85, 95, 105, 115, 125] as const;

/** The age band for an age. Unknown ages (0) count as adults; under 13s have no strength levels. */
export function ageBandFor(age: number): AgeBand | null {
  if (!age) return "18-39";
  return AGE_BANDS.find((b) => age >= b.min && age <= b.max)?.id ?? null;
}

export function bodyweightBandFor(kg: number): number {
  let band: number = BODYWEIGHT_BANDS[0];
  for (const b of BODYWEIGHT_BANDS) if (kg >= b) band = b;
  return band;
}

const bandMiddle = (min: number) => min + 5;
const round05 = (x: number) => Math.round(x * 20) / 20;

/** What the standards are built from. Scoring versions keep their own, so a change never rescores old workouts. */
export type StrengthStandards = { p90: typeof P90; levelShare: Thresholds; pullUpFloor: Thresholds; ageFactor: Record<AgeBand, number> };
export const STRENGTH_STANDARDS: StrengthStandards = {
  p90: P90,
  levelShare: LEVEL_SHARE,
  pullUpFloor: PULL_UP_FLOOR,
  ageFactor: Object.fromEntries(AGE_BANDS.map((b) => [b.id, b.factor])) as Record<AgeBand, number>,
};

/** The thresholds for one row of the table. */
export function thresholdsFor(lift: StandardLift, sex: Sex, ageBand: AgeBand, bodyweightBand: number, standards: StrengthStandards = STRENGTH_STANDARDS): Thresholds {
  const factor = standards.ageFactor[ageBand];
  const scale = factor * Math.cbrt(REFERENCE_BODYWEIGHT[sex] / bandMiddle(bodyweightBand));
  const p90 = standards.p90[sex][lift] * scale;
  const at = (level: keyof Thresholds) => Math.max(round05(p90 * standards.levelShare[level]), lift === "pull-up" ? standards.pullUpFloor[level] : 0);
  return { intermediate: at("intermediate"), advanced: at("advanced"), elite: at("elite") };
}

export type StrengthStandardRow = { lift: StandardLift; sex: Sex; age_band: AgeBand; bodyweight_band: number; intermediate: number; advanced: number; elite: number };

/** Every row of the strength_standards table. */
export function strengthStandardRows(): StrengthStandardRow[] {
  const rows: StrengthStandardRow[] = [];
  for (const lift of STANDARD_LIFTS)
    for (const sex of ["male", "female"] as const)
      for (const band of AGE_BANDS)
        for (const bw of BODYWEIGHT_BANDS) rows.push({ lift, sex, age_band: band.id, bodyweight_band: bw, ...thresholdsFor(lift, sex, band.id, bw) });
  return rows;
}

/** The thresholds for a member, or null for under 13s. */
export function standardFor(lift: StandardLift, sex: Sex, age: number, bodyweightKg: number, standards?: StrengthStandards): Thresholds | null {
  const band = ageBandFor(age);
  return band ? thresholdsFor(lift, sex, band, bodyweightBandFor(bodyweightKg), standards) : null;
}

/**
 * The level for a ratio, and a score from 1 to 4 that also says how far towards the next level it is:
 * Beginner 1 to 2, Intermediate 2 to 3, Advanced 3 to 4, Elite 4.
 */
export function levelForRatio(ratio: number, t: Thresholds): { level: StrengthLevel; score: number } {
  if (ratio >= t.elite) return { level: "elite", score: 4 };
  if (ratio >= t.advanced) return { level: "advanced", score: 3 + (ratio - t.advanced) / (t.elite - t.advanced) };
  if (ratio >= t.intermediate) return { level: "intermediate", score: 2 + (ratio - t.intermediate) / (t.advanced - t.intermediate) };
  return { level: "beginner", score: 1 + Math.max(0, ratio) / t.intermediate };
}

export function nextLevel(level: StrengthLevel): Exclude<StrengthLevel, "beginner"> | null {
  return level === "beginner" ? "intermediate" : level === "intermediate" ? "advanced" : level === "advanced" ? "elite" : null;
}
