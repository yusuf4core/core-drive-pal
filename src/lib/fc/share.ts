import type { WorkoutEntry } from "./programmes";
import { formatDuration, formatPace, HYDE_PARK_ROUTE, type CardioSummary } from "./tracking";
import { LOGO } from "./data";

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

export function shareUrl(workoutId: string): string {
  const origin = typeof window === "undefined" ? "https://app.4corefuel.com" : window.location.origin;
  return `${origin}/w/${encodeURIComponent(workoutId)}`;
}

export async function renderWorkoutShareImage(args: {
  workout: WorkoutEntry;
  firstName: string;
  cardIndex: number;
  background: ShareBackground;
  streakDays: number;
  coresClosed: number;
  height?: 1350 | 1920;
}): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = args.height ?? 1920;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const dark = args.background === "brand";
  if (args.background !== "transparent") {
    ctx.fillStyle = dark ? "#0a0a0a" : "#f5f5f5";
    ctx.fillRect(0, 0, 1080, 1920);
  }
  const fg = dark ? "#ffffff" : "#000000";
  const muted = dark ? "#c4c4c4" : "#4a4a4a";
  const purple = dark ? "#9b5cff" : "#5802ae";
  const logo = new Image();
  logo.src = LOGO;
  await logo.decode();
  ctx.save(); ctx.filter = dark ? "brightness(0) invert(1)" : "brightness(0)";
  ctx.drawImage(logo, 70, 60, 260, 260 * logo.height / logo.width); ctx.restore();
  ctx.fillStyle = fg; ctx.font = "700 34px Saira, sans-serif";
  ctx.fillText(args.firstName, 70, 205);
  ctx.font = "600 30px Geist, sans-serif";
  ctx.fillStyle = muted;
  ctx.fillText(["Workout summary", "Training detail", "Perspective", "4 Cores"][args.cardIndex] ?? "Workout", 70, h === 1350 ? 285 : 310);
  ctx.fillStyle = fg;
  ctx.font = "800 76px Saira, sans-serif";
  const headline = args.cardIndex === 3 ? `${args.coresClosed} of 4 closed` : args.workout.title;
  wrapCanvasText(ctx, headline, 70, h === 1350 ? 390 : 450, 930, 88);
  if (args.cardIndex === 3) {
    const labels = ["Energy", "Performance", "Hydration", "Recovery"];
    labels.forEach((label, i) => {
      const x = h === 1350 ? 310 + (i % 2) * 460 : 180 + i * 240;
      const y = h === 1350 ? 565 + Math.floor(i / 2) * 245 : 760;
      const r = h === 1350 ? 85 : 90;
      ctx.beginPath(); for (let j = 0; j < 6; j++) {const angle = -Math.PI / 2 + j * Math.PI / 3; const px = x + Math.cos(angle)*r; const py = y + Math.sin(angle)*r; if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);} ctx.closePath();
      ctx.strokeStyle = purple; ctx.lineWidth = 12; ctx.stroke();
      ctx.fillStyle = fg; ctx.font = "600 28px Geist"; ctx.textAlign = "center"; ctx.fillText(label,x,y+r+44);ctx.textAlign = "left";
    });
    ctx.fillStyle = fg; ctx.font = "800 106px Saira";ctx.fillText(`${args.streakDays}-day streak`,70,h === 1350 ? 1100 : 1200);
    ctx.font = "500 42px Geist";ctx.fillText(`${args.coresClosed} of 4 closed today`,70,h === 1350 ? 1175 : 1310);
    ctx.font = "600 30px Geist";ctx.fillStyle = muted;ctx.fillText("Fuel, train and recover.",70,h-100);
    return canvas.toDataURL("image/png");
  }
  ctx.font = "800 106px Saira, sans-serif";
  ctx.fillStyle = purple;
  const value = args.cardIndex === 2
    ? args.workout.cardio ? `${formatDistance(args.workout.cardio.distanceKm)} km` : `${Math.round(args.workout.volumeKg).toLocaleString("en-GB")} kg`
    : args.cardIndex === 3 ? `${args.streakDays} days` : args.workout.cardio ? formatDuration(args.workout.cardio.durationSec) : `${args.workout.durationMin} min`;
  wrapCanvasText(ctx, value, 70, h === 1350 ? 650 : 790, 940, 120);
  ctx.font = "500 42px Geist, sans-serif";
  ctx.fillStyle = fg;
  const detail = args.cardIndex === 0
    ? args.workout.cardio
      ? `${formatDistance(args.workout.cardio.distanceKm)} km · ${formatPace(args.workout.cardio.avgPaceSecKm)}`
      : `${Math.round(args.workout.volumeKg).toLocaleString("en-GB")} kg moved · ${args.workout.exercises.reduce((sum, ex) => sum + ex.sets.length, 0)} sets`
    : args.cardIndex === 2 ? workoutComparison(args.workout) : args.cardIndex === 3 ? `${args.streakDays}-day streak · Every angle, one app.` : args.workout.prs.join(" · ") || "Session complete. Nice work.";
  wrapCanvasText(ctx, detail, 70, h === 1350 ? 910 : 1120, 900, 58);
  ctx.font = "600 30px Geist, sans-serif";
  ctx.fillStyle = muted;
  ctx.fillText("Fuel, train and recover.", 70, h - 100);
  return canvas.toDataURL("image/png");
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): void {
  const words = text.split(" ");
  let line = "";
  let row = 0;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, y + row * lineHeight);
      line = word;
      row += 1;
    } else line = next;
  }
  if (line) ctx.fillText(line, x, y + row * lineHeight);
}
