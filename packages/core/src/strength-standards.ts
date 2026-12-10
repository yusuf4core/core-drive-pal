// 4Core's strength standards: the estimated 1RM, as a multiple of bodyweight, that marks each level for a lift, by
// sex, age band and bodyweight band. The table in the database (strength_standards) is exactly strengthStandardRows();
// packages/api/tests/workouts.ts checks they agree. A change here comes with a new migration.
//
// These are 4Core's own tables, built from published research, not copied from another app. How they are built:
//
// 1. Elite anchors, for adults of reference bodyweight: van den Hoek DJ, Beaumont PL, van den Hoek AK, et al.
//    Normative data for the squat, bench press and deadlift exercises in powerlifting: data from 809,986 competition
//    entries. J Sci Med Sport. 2024;27(10):734-742. doi:10.1016/j.jsams.2024.07.005
//    Its 90th percentiles for drug-tested, unequipped lifters aged 18 to 35 (squat 2.83 x bodyweight male, 2.26
//    female; bench 1.95 and 1.35; deadlift 3.25 and 2.66) sit above 4Core's Elite, which is set at roughly the
//    middle of competitive lifters: rare for a gym member, reachable with years of training. The female to male ratio
//    of each lift follows the same paper.
// 2. Intermediate and Advanced: the gap between novice and national-level lifters in Latella C, van den Hoek D, Teo WP.
//    Differences in strength performance between novice and elite athletes: evidence from powerlifters. J Strength
//    Cond Res. 2019;33(Suppl 1):S103-S112. doi:10.1519/JSC.0000000000002823. Intermediate is a regular gym-goer after
//    about a year; Advanced is several years of structured training.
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
// 5. Lifts beyond the big three (overhead press, pull-up, row, hip thrust, curl, close-grip bench) have no large
//    normative data set. 4Core sets them relative to the bench press or deadlift of the same member, and reviews them
//    once there are enough members to replace every level with 4Core percentiles.
//
// Estimated 1RM uses the Epley formula (est1RM in programmes.ts), from sets of 12 reps or fewer.
import type { Sex } from "./goals.ts";

export const STANDARD_LIFTS = ["squat", "bench", "deadlift", "overhead-press", "pull-up", "row", "hip-thrust", "curl", "close-grip-bench"] as const;
export type StandardLift = (typeof STANDARD_LIFTS)[number];

export const LIFT_LABELS: Record<StandardLift, string> = {
  squat: "Squat",
  bench: "Bench press",
  deadlift: "Deadlift",
  "overhead-press": "Overhead press",
  "pull-up": "Pull-up",
  row: "Barbell row",
  "hip-thrust": "Hip thrust",
  curl: "Barbell curl",
  "close-grip-bench": "Close-grip bench",
};

export const STRENGTH_LEVELS = ["beginner", "intermediate", "advanced", "elite"] as const;
export type StrengthLevel = (typeof STRENGTH_LEVELS)[number];
export const LEVEL_LABELS: Record<StrengthLevel, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", elite: "Elite" };

/** The ratio each level starts at. Beginner starts at zero. */
export type Thresholds = { intermediate: number; advanced: number; elite: number };

/** Reference bodyweights the base ratios are set at. */
export const REFERENCE_BODYWEIGHT: Record<Sex, number> = { male: 80, female: 60 };

/** Base ratios for adults aged 18 to 39 at the reference bodyweight: [intermediate, advanced, elite]. */
const BASE: Record<Sex, Record<StandardLift, [number, number, number]>> = {
  male: {
    squat: [1.0, 1.5, 2.4],
    bench: [0.75, 1.15, 1.6],
    deadlift: [1.25, 1.9, 2.8],
    "overhead-press": [0.5, 0.75, 1.05],
    // Bodyweight plus added load, so one clean pull-up is 1.0.
    "pull-up": [1.0, 1.3, 1.65],
    row: [0.7, 1.05, 1.4],
    "hip-thrust": [1.25, 2.0, 2.8],
    curl: [0.35, 0.55, 0.75],
    "close-grip-bench": [0.65, 1.0, 1.4],
  },
  female: {
    squat: [0.8, 1.2, 1.9],
    bench: [0.5, 0.75, 1.1],
    deadlift: [1.0, 1.55, 2.3],
    "overhead-press": [0.35, 0.5, 0.7],
    "pull-up": [1.0, 1.2, 1.45],
    row: [0.5, 0.75, 1.0],
    "hip-thrust": [1.0, 1.6, 2.3],
    curl: [0.25, 0.38, 0.5],
    "close-grip-bench": [0.45, 0.65, 0.95],
  },
};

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

/** The thresholds for one row of the table. */
export function thresholdsFor(lift: StandardLift, sex: Sex, ageBand: AgeBand, bodyweightBand: number): Thresholds {
  const factor = AGE_BANDS.find((b) => b.id === ageBand)?.factor ?? 1;
  const scale = factor * Math.cbrt(REFERENCE_BODYWEIGHT[sex] / bandMiddle(bodyweightBand));
  const [i, a, e] = BASE[sex][lift];
  return { intermediate: round05(i * scale), advanced: round05(a * scale), elite: round05(e * scale) };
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
export function standardFor(lift: StandardLift, sex: Sex, age: number, bodyweightKg: number): Thresholds | null {
  const band = ageBandFor(age);
  return band ? thresholdsFor(lift, sex, band, bodyweightBandFor(bodyweightKg)) : null;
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
