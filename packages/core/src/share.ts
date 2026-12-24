import { t, locale } from "./i18n.ts";
import type { WorkoutEntry } from "./programmes.ts";
import { formatDuration, formatPace, HYDE_PARK_ROUTE, type CardioSummary } from "./tracking.ts";
import { formatDistance as formatDistanceIn, formatTonnage, METRIC, type Units } from "./units.ts";
import { setsVolume } from "./workout-session.ts";

export type ShareBackground = "brand" | "light" | "transparent";

export type ComparisonObject = "football-pitch" | "motorbike" | "grand-piano" | "small-car" | "adult-elephant" | "double-decker-bus";
export type WorkoutComparison = { object: ComparisonObject; count: number; text: string };

/** Lifting comparisons, lightest first, with typical weights: a sports motorbike, a baby grand, a supermini, a bull African elephant, a London double-decker. */
export const LIFT_LADDER: ReadonlyArray<{ object: ComparisonObject; kg: number; singular: string; plural: string; article: "a" | "an" }> = [
  { object: "motorbike", kg: 200, singular: "motorbike", plural: "motorbikes", article: "a" },
  { object: "grand-piano", kg: 450, get singular() { return t("share:share.grandPiano"); }, get plural() { return t("share:share.grandPianos"); }, article: "a" },
  { object: "small-car", kg: 1100, get singular() { return t("share:share.smallCar"); }, get plural() { return t("share:share.smallCars"); }, article: "a" },
  { object: "adult-elephant", kg: 6000, get singular() { return t("share:share.africanElephant"); }, get plural() { return t("share:share.africanElephants"); }, article: "an" },
  { object: "double-decker-bus", kg: 12500, get singular() { return t("share:share.doubleDeckerBus"); }, get plural() { return t("share:share.doubleDeckerBuses"); }, article: "a" },
];
const PITCHES_PER_KM = 10;

/** "an African elephant", "2 African elephants". Counts are whole numbers; one is "a" or "an". */
export function countNoun(count: number, singular: string, plural: string, article: "a" | "an" = /^[aeiou]/i.test(singular) ? "an" : "a"): string {
  const whole = Math.round(count);
  return whole === 1 ? `${article} ${singular}` : `${whole.toLocaleString(locale())} ${plural}`;
}

/**
 * Picks one comparison object for a workout. The share card draws the illustration for `object`, so text and picture
 * always agree. The amount is in the member's units, as Volume and Distance beside it are: the object is chosen from
 * the stored kg and km either way, so only the words change.
 */
export function describeComparison(workout: Pick<WorkoutEntry, "volumeKg" | "cardio">, units: Pick<Units, "weight" | "distance"> = METRIC): WorkoutComparison {
  if (workout.cardio) {
    const pitches = Math.round(workout.cardio.distanceKm * PITCHES_PER_KM);
    const what = pitches < 1 ? t("share:share.underAFootballPitch") : countNoun(pitches, t("share:share.footballPitch"), t("share:share.footballPitches"));
    return { object: "football-pitch", count: pitches, text: t("share:share.youWentThatS", { distance: shareDistance(workout.cardio.distanceKm, units.distance), what }) };
  }
  const kg = Math.max(0, workout.volumeKg);
  // The largest object the lift covers at least once in whole units, otherwise the smallest.
  const pick = [...LIFT_LADDER].reverse().find((o) => Math.floor(kg / o.kg) >= 1) ?? LIFT_LADDER[0]!;
  const count = Math.floor(kg / pick.kg);
  const what = count < 1 ? t("share:share.partOf", { article: pick.article, singular: pick.singular }) : countNoun(count, pick.singular, pick.plural, pick.article);
  return { object: pick.object, count, text: t("share:share.youLiftedThatS", { weight: formatTonnage(kg, units.weight), what }) };
}

export function workoutComparison(workout: Pick<WorkoutEntry, "volumeKg" | "cardio">, units: Pick<Units, "weight" | "distance"> = METRIC): string {
  return describeComparison(workout, units).text;
}

/** A distance in words for sharing: "8 km", "5.2 km", or in miles "4.97 mi". */
function shareDistance(km: number, unit: Units["distance"]): string {
  return unit === "mi" ? formatDistanceIn(km, "mi") : t("share:share.km", { distance: formatDistance(km) });
}

export function formatDistance(distanceKm: number): string {
  return Number.isInteger(distanceKm) ? String(distanceKm) : distanceKm.toFixed(2).replace(/0$/, "");
}

export function workoutShareText(workout: WorkoutEntry, firstName: string, units: Units = METRIC): string {
  const distance = shareDistance(workout.cardio?.distanceKm ?? 0, units.distance);
  const base = workout.cardio
    ? t("share:share.wentInAt", { firstName, distance, duration: formatDuration(workout.cardio.durationSec), pace: formatPace(workout.cardio.avgPaceSecKm, units.distance) })
    : t("share:share.finishedMinMoved", { firstName, title: workout.title, durationMin: workout.durationMin, tonnage: formatTonnage(workout.volumeKg, units.weight) });
  return t("share:share.trainTogetherOn4core", { base });
}

export function publicWorkout(id: string): WorkoutEntry {
  if (/run|cardio/i.test(id)) return DEMO_CARDIO_WORKOUT;
  return DEMO_STRENGTH_WORKOUT;
}

const DEMO_CARDIO: CardioSummary = {
  trackingType: "cardio",
  distanceKm: 8,
  durationSec: 2504,
  avgPaceSecKm: 313,
  avgHr: 154,
  maxHr: 176,
  heartRateZones: [3, 10, 18, 8, 2],
  steps: 10640,
  calories: 712,
  splits: Array.from({ length: 8 }, (_, idx) => ({ km: idx + 1, timeSec: [326, 315, 308, 312, 305, 310, 309, 319][idx] ?? 313, paceSecKm: [326, 315, 308, 312, 305, 310, 309, 319][idx] ?? 313 })),
  route: HYDE_PARK_ROUTE,
  source: "Apple Health",
};

export const DEMO_CARDIO_WORKOUT: WorkoutEntry = {
  id: "demo-jake-run",
  date: "2026-12-01",
  week: 3,
  programmeId: "perform-hybrid",
  dayId: "ph-run-1",
  get title() { return t("share:share.fastRun8Km"); },
  durationMin: 42,
  volumeKg: 0,
  prs: ["Fastest 1 km · 5:05"],
  exercises: [],
  cardio: DEMO_CARDIO,
};

const demoSets = (weightKg: number, reps: number[]) => reps.map((r) => ({ weightKg, reps: r, rpe: 8, done: true }));
const DEMO_STRENGTH_EXERCISES: WorkoutEntry["exercises"] = [
  { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg: 40, reps: 10, rpe: 4, done: true, setType: "warmup" }, ...demoSets(80, [8, 8, 7, 6])] },
  { exerciseId: "ohp", name: "Overhead press", isLower: false, sets: demoSets(50, [8, 8, 7]) },
  { exerciseId: "lateral-raise", name: "Lateral raise", isLower: false, sets: demoSets(10, [12, 12, 12]) },
];

export const DEMO_STRENGTH_WORKOUT: WorkoutEntry = {
  id: "demo-jake-strength",
  date: "2026-12-01",
  week: 3,
  programmeId: "build-upper-lower",
  dayId: "bul-upper-a",
  get title() { return t("share:share.chestAndShoulders"); },
  durationMin: 56,
  // Worked out from the sets, like a real workout, so the card's volume always matches them.
  volumeKg: setsVolume(DEMO_STRENGTH_EXERCISES),
  prs: ["Barbell bench press 80 kg × 8"],
  exercises: DEMO_STRENGTH_EXERCISES,
};
