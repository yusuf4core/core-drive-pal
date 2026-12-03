import type { WorkoutEntry } from "./programmes";
import { formatDuration, formatPace, HYDE_PARK_ROUTE, type CardioSummary } from "./tracking";

export type ShareBackground = "brand" | "light" | "transparent";

export type ComparisonObject = "football-pitch" | "double-decker-bus" | "adult-elephant";
export type WorkoutComparison = { object: ComparisonObject; count: number; text: string };

const KG_PER_BUS = 13264;
const KG_PER_ELEPHANT = 6000;
const PITCHES_PER_KM = 10;

/** "1 adult elephant", "2 adult elephants". */
export function countNoun(count: number, singular: string, plural: string, digits = 0): string {
  const shown = digits ? count.toFixed(digits).replace(/\.0+$/, "") : Math.round(count).toLocaleString("en-GB");
  return `${shown} ${Number(shown.replace(/,/g, "")) === 1 ? singular : plural}`;
}

/** Picks one comparison object for a workout. The share card draws the illustration for `object`, so text and picture always agree. */
export function describeComparison(workout: Pick<WorkoutEntry, "volumeKg" | "cardio">): WorkoutComparison {
  if (workout.cardio) {
    const pitches = Math.round(workout.cardio.distanceKm * PITCHES_PER_KM);
    const what = pitches < 1 ? "under 1 football pitch" : countNoun(pitches, "football pitch", "football pitches");
    return { object: "football-pitch", count: pitches, text: `You went ${formatDistance(workout.cardio.distanceKm)} km. That's ${what}.` };
  }
  const lifted = `You lifted ${Math.round(workout.volumeKg).toLocaleString("en-GB")} kg. That's like lifting`;
  const buses = workout.volumeKg / KG_PER_BUS;
  if (buses >= 0.85) {
    const count = buses >= 1.15 ? Number(buses.toFixed(1)) : 1;
    const what = count === 1 ? "a double-decker bus" : countNoun(count, "double-decker bus", "double-decker buses", 1);
    return { object: "double-decker-bus", count, text: `${lifted} ${what}.` };
  }
  const elephants = Math.max(1, Math.round(workout.volumeKg / KG_PER_ELEPHANT));
  return { object: "adult-elephant", count: elephants, text: `${lifted} ${countNoun(elephants, "adult elephant", "adult elephants")}.` };
}

export function workoutComparison(workout: Pick<WorkoutEntry, "volumeKg" | "cardio">): string {
  return describeComparison(workout).text;
}

export function formatDistance(distanceKm: number): string {
  return Number.isInteger(distanceKm) ? String(distanceKm) : distanceKm.toFixed(2).replace(/0$/, "");
}

export function workoutShareText(workout: WorkoutEntry, firstName: string): string {
  const base = workout.cardio
    ? `${firstName} went ${formatDistance(workout.cardio.distanceKm)} km in ${formatDuration(workout.cardio.durationSec)} at ${formatPace(workout.cardio.avgPaceSecKm)}.`
    : `${firstName} finished ${workout.title}: ${workout.durationMin} min, ${Math.round(workout.volumeKg).toLocaleString("en-GB")} kg moved.`;
  return `${base} Train together on 4Core.`;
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
  title: "Fast run · 8 km",
  durationMin: 42,
  volumeKg: 0,
  prs: ["Fastest 1 km · 5:05"],
  exercises: [],
  cardio: DEMO_CARDIO,
};

export const DEMO_STRENGTH_WORKOUT: WorkoutEntry = {
  id: "demo-jake-strength",
  date: "2026-12-01",
  week: 3,
  programmeId: "build-upper-lower",
  dayId: "bul-upper-a",
  title: "Chest and shoulders",
  durationMin: 56,
  volumeKg: 13264,
  prs: ["Barbell Bench Press 80 kg × 8"],
  exercises: [
    { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [{ weightKg: 80, reps: 8, rpe: 8, done: true }] },
    { exerciseId: "ohp", name: "Overhead Press", isLower: false, sets: [{ weightKg: 50, reps: 8, rpe: 8, done: true }] },
  ],
};
