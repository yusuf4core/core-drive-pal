import type { WorkoutEntry } from "./programmes";
import { formatDuration, formatPace, HYDE_PARK_ROUTE, type CardioSummary } from "./tracking";

export type ShareBackground = "brand" | "light" | "transparent";

export function workoutComparison(workout: Pick<WorkoutEntry, "volumeKg" | "cardio">): string {
  if (workout.cardio) {
    const pitches = Math.round(workout.cardio.distanceKm * 10);
    return `You went ${formatDistance(workout.cardio.distanceKm)} km. That's ${pitches.toLocaleString("en-GB")} football pitches.`;
  }
  const buses = workout.volumeKg / 13264;
  const comparison = buses >= 0.85
    ? `${buses >= 1.15 ? `${buses.toFixed(1)} double-decker buses` : "a double-decker bus"}`
    : `${Math.max(1, Math.round(workout.volumeKg / 6000)).toLocaleString("en-GB")} adult elephants`;
  return `You lifted ${Math.round(workout.volumeKg).toLocaleString("en-GB")} kg. That's like lifting ${comparison}.`;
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
