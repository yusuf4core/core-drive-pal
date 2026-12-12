import { discoveryProgramme } from "./discovery.ts";
import { seedTwelveWeekHistory } from "./training-history.ts";
import type { GoalType, UserProfile } from "./goals.ts";
import type { CardioSummary } from "./tracking.ts";

export type ExerciseTemplate = {
  id: string;
  name: string;
  sets: number;
  reps: string;
  targetRpe: number;
  restSec: number;
  isLower: boolean;
  alternatives: string[];
};

export type ProgrammeDay = {
  id: string;
  dayLabel: string;
  title: string;
  estMinutes: number;
  load: "low" | "moderate" | "high";
  exercises: ExerciseTemplate[];
};

export type Programme = {
  id: string;
  goal: GoalType;
  name: string;
  daysPerWeek: number;
  deloadEvery: number;
  summary: string;
  days: ProgrammeDay[];
};

export type LoggedSet = {
  weightKg: number;
  reps: number;
  rpe: number;
  done: boolean;
  setType?: "working" | "warmup";
  /** When Start set was tapped, in ms. Missing when the set was ticked without Start set. */
  startedAt?: number | undefined;
  /** When the set was ticked, in ms. */
  completedAt?: number | undefined;
  /** Rest actually taken before this set: from the last tick to Start set. Missing when not measured. */
  restSeconds?: number | undefined;
};

export type LoggedExercise = {
  exerciseId: string;
  name: string;
  isLower: boolean;
  sets: LoggedSet[];
  note?: string | undefined;
  restSec?: number | undefined;
};

export type WorkoutEntry = {
  id: string;
  date: string;
  week: number;
  programmeId: string;
  dayId: string;
  title: string;
  durationMin: number;
  volumeKg: number;
  prs: string[];
  exercises: LoggedExercise[];
  cardio?: CardioSummary | undefined;
  /** When the workout started and finished, in ms. Older entries only have a date and a duration. */
  startedAt?: number | undefined;
  finishedAt?: number | undefined;
  /** Finished for the member after 30 minutes without a set, ending at the last set. */
  autoFinished?: boolean | undefined;
  /** Working sets planned when it started. Performance closes at half of them. Missing for older entries. */
  plannedSets?: number | undefined;
  /**
   * For a GPS session short of the plan session it was meant as (under 80%): the share of it that was done, 0 to 1.
   * It earns that share of Performance and workout XP, and never closes Performance. Missing everywhere else.
   */
  targetShare?: number | undefined;
};

export type ReadinessMetrics = {
  sleepHours: number;
  restingHr: number;
  hrvMs: number;
  lastLoad: "low" | "moderate" | "high";
};

export const PROGRAMMES: Programme[] = [
  {
    id: "build-upper-lower",
    goal: "build",
    name: "Build: 4-day Upper/Lower",
    daysPerWeek: 4,
    deloadEvery: 5,
    summary: "Progressive hypertrophy split. Add 2.5kg upper or 5kg lower when all reps hit at RPE 8 or under. Deload every 5th week.",
    days: [
      {
        id: "bul-upper-a",
        dayLabel: "Mon",
        title: "Upper A · Push Focus",
        estMinutes: 58,
        load: "high",
        exercises: [
          { id: "bench-press", name: "Barbell Bench Press", sets: 4, reps: "6-8", targetRpe: 8, restSec: 150, isLower: false, alternatives: ["Dumbbell Bench Press", "Incline Barbell Press"] },
          { id: "incline-db", name: "Incline Dumbbell Press", sets: 4, reps: "8-10", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Dumbbell Bench Press", "Machine Chest Press"] },
          { id: "ohp", name: "Overhead Press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Seated Dumbbell Press", "Landmine Press"] },
          { id: "lateral-raise", name: "Lateral Raise", sets: 3, reps: "12-15", targetRpe: 8, restSec: 60, isLower: false, alternatives: ["Cable Lateral Raise"] },
        ],
      },
      {
        id: "bul-lower-a",
        dayLabel: "Tue",
        title: "Lower A · Squat Focus",
        estMinutes: 64,
        load: "high",
        exercises: [
          { id: "back-squat", name: "Back Squat", sets: 4, reps: "5-6", targetRpe: 8, restSec: 180, isLower: true, alternatives: ["Front Squat", "Hack Squat"] },
          { id: "rdl", name: "Romanian Deadlift", sets: 3, reps: "8-10", targetRpe: 8, restSec: 150, isLower: true, alternatives: ["Dumbbell RDL", "Trap Bar Deadlift"] },
          { id: "split-squat", name: "Bulgarian Split Squat", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: true, alternatives: ["Walking Lunges", "Leg Press"] },
          { id: "calf-raise", name: "Standing Calf Raise", sets: 3, reps: "12-15", targetRpe: 8, restSec: 60, isLower: true, alternatives: ["Seated Calf Raise"] },
        ],
      },
      {
        id: "bul-upper-b",
        dayLabel: "Thu",
        title: "Upper B · Pull Focus",
        estMinutes: 55,
        load: "high",
        exercises: [
          { id: "weighted-pull-up", name: "Weighted Pull-up", sets: 4, reps: "6-8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Lat Pulldown", "Neutral-Grip Pull-up"] },
          { id: "barbell-row", name: "Barbell Row", sets: 4, reps: "6-8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Single-Arm DB Row", "T-Bar Row"] },
          { id: "cable-seated-row", name: "Seated Cable Row", sets: 3, reps: "10-12", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Chest-Supported DB Row", "Seated Machine Row"] },
          { id: "face-pull", name: "Cable Face Pull", sets: 3, reps: "12-15", targetRpe: 7.5, restSec: 60, isLower: false, alternatives: ["Rear Delt Fly"] },
          { id: "hammer-curl", name: "Dumbbell Hammer Curl", sets: 3, reps: "10-12", targetRpe: 8, restSec: 60, isLower: false, alternatives: ["Alternating Dumbbell Curl", "EZ-Bar Curl"] },
        ],
      },
      {
        id: "bul-lower-b",
        dayLabel: "Sat",
        title: "Lower B · Hinge Focus",
        estMinutes: 62,
        load: "high",
        exercises: [
          { id: "rdl", name: "Romanian Deadlift", sets: 4, reps: "6-8", targetRpe: 8, restSec: 180, isLower: true, alternatives: ["Conventional Deadlift", "Hip Thrust"] },
          { id: "back-squat", name: "Back Squat", sets: 3, reps: "8", targetRpe: 7.5, restSec: 150, isLower: true, alternatives: ["Leg Press", "Goblet Squat"] },
          { id: "leg-curl", name: "Seated Leg Curl", sets: 3, reps: "10-12", targetRpe: 8, restSec: 75, isLower: true, alternatives: ["Lying Leg Curl"] },
        ],
      },
    ],
  },
  {
    id: "lean-full-body",
    goal: "lean",
    name: "Lean: 3-day Full Body + Conditioning",
    daysPerWeek: 3,
    deloadEvery: 5,
    summary: "Keep strength high in a calorie deficit with short conditioning finishers. Deload every 5th week.",
    days: [
      {
        id: "lfb-a",
        dayLabel: "Mon",
        title: "Full Body A + Intervals",
        estMinutes: 52,
        load: "high",
        exercises: [
          { id: "back-squat", name: "Back Squat", sets: 3, reps: "6-8", targetRpe: 8, restSec: 150, isLower: true, alternatives: ["Goblet Squat", "Leg Press"] },
          { id: "bench-press", name: "Barbell Bench Press", sets: 3, reps: "6-8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Dumbbell Bench Press"] },
          { id: "barbell-row", name: "Barbell Row", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Cable Seated Row"] },
        ],
      },
      {
        id: "lfb-b",
        dayLabel: "Wed",
        title: "Full Body B + Tempo",
        estMinutes: 50,
        load: "moderate",
        exercises: [
          { id: "rdl", name: "Romanian Deadlift", sets: 3, reps: "8-10", targetRpe: 8, restSec: 120, isLower: true, alternatives: ["Trap Bar Deadlift"] },
          { id: "ohp", name: "Overhead Press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Seated Dumbbell Press"] },
          { id: "weighted-pull-up", name: "Weighted Pull-up", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Lat Pulldown"] },
        ],
      },
      {
        id: "lfb-c",
        dayLabel: "Fri",
        title: "Full Body C + Metcon",
        estMinutes: 48,
        load: "high",
        exercises: [
          { id: "split-squat", name: "Bulgarian Split Squat", sets: 3, reps: "10", targetRpe: 8, restSec: 90, isLower: true, alternatives: ["Walking Lunges"] },
          { id: "incline-db", name: "Incline Dumbbell Press", sets: 3, reps: "10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Push-ups"] },
          { id: "barbell-row", name: "Barbell Row", sets: 3, reps: "10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Single-Arm DB Row"] },
        ],
      },
    ],
  },
  {
    id: "perform-hybrid",
    goal: "perform",
    name: "Perform: Hybrid Strength + Run",
    daysPerWeek: 4,
    deloadEvery: 5,
    summary: "Two heavy strength days paired with threshold and aerobic engine work. Deload every 5th week.",
    days: [
      {
        id: "ph-lower",
        dayLabel: "Mon",
        title: "Strength Lower",
        estMinutes: 55,
        load: "high",
        exercises: [
          { id: "back-squat", name: "Back Squat", sets: 4, reps: "5", targetRpe: 8, restSec: 180, isLower: true, alternatives: ["Trap Bar Deadlift"] },
          { id: "rdl", name: "Romanian Deadlift", sets: 3, reps: "8", targetRpe: 7.5, restSec: 120, isLower: true, alternatives: ["Single-Leg RDL"] },
          { id: "split-squat", name: "Bulgarian Split Squat", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: true, alternatives: ["Step-ups"] },
        ],
      },
      {
        id: "ph-run-1",
        dayLabel: "Tue",
        title: "Threshold Run · 8 km",
        estMinutes: 42,
        load: "high",
        exercises: [
          { id: "run-thresh", name: "Threshold Intervals (4 x 1km)", sets: 4, reps: "1000m", targetRpe: 8, restSec: 90, isLower: true, alternatives: ["Tempo 20 min"] },
        ],
      },
      {
        id: "ph-upper",
        dayLabel: "Thu",
        title: "Strength Upper",
        estMinutes: 50,
        load: "moderate",
        exercises: [
          { id: "bench-press", name: "Barbell Bench Press", sets: 4, reps: "6", targetRpe: 8, restSec: 150, isLower: false, alternatives: ["Dumbbell Bench Press"] },
          { id: "barbell-row", name: "Barbell Row", sets: 4, reps: "8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Chest-Supported Row"] },
          { id: "ohp", name: "Overhead Press", sets: 3, reps: "8", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Push Press"] },
        ],
      },
      {
        id: "ph-run-2",
        dayLabel: "Sat",
        title: "Long Zone 2 Run · 12 km",
        estMinutes: 68,
        load: "moderate",
        exercises: [
          { id: "run-z2", name: "Zone 2 Aerobic Run", sets: 1, reps: "12km", targetRpe: 6, restSec: 0, isLower: true, alternatives: ["Zone 2 Bike 75 min"] },
        ],
      },
    ],
  },
  {
    id: "maintain-minimal",
    goal: "maintain",
    name: "Maintain: 3-day Minimal",
    daysPerWeek: 3,
    deloadEvery: 5,
    summary: "Minimum effective dose to keep strength, muscle and energy sharp in 40 minutes.",
    days: [
      {
        id: "mm-1",
        dayLabel: "Mon",
        title: "Squat + Push",
        estMinutes: 40,
        load: "moderate",
        exercises: [
          { id: "back-squat", name: "Back Squat", sets: 3, reps: "6", targetRpe: 7.5, restSec: 150, isLower: true, alternatives: ["Leg Press"] },
          { id: "bench-press", name: "Barbell Bench Press", sets: 3, reps: "8", targetRpe: 7.5, restSec: 120, isLower: false, alternatives: ["Dumbbell Bench Press"] },
        ],
      },
      {
        id: "mm-2",
        dayLabel: "Wed",
        title: "Hinge + Pull",
        estMinutes: 40,
        load: "moderate",
        exercises: [
          { id: "rdl", name: "Romanian Deadlift", sets: 3, reps: "8", targetRpe: 7.5, restSec: 120, isLower: true, alternatives: ["Kettlebell Swing"] },
          { id: "barbell-row", name: "Barbell Row", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: false, alternatives: ["Lat Pulldown"] },
        ],
      },
      {
        id: "mm-3",
        dayLabel: "Fri",
        title: "Full Body Sharpener",
        estMinutes: 42,
        load: "moderate",
        exercises: [
          { id: "ohp", name: "Overhead Press", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: false, alternatives: ["Seated Dumbbell Press"] },
          { id: "split-squat", name: "Bulgarian Split Squat", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: true, alternatives: ["Walking Lunges"] },
          { id: "weighted-pull-up", name: "Weighted Pull-up", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: false, alternatives: ["Lat Pulldown"] },
        ],
      },
    ],
  },
];

export function programmeById(id: string, generated?: Programme | null): Programme {
  if (generated?.id === id) return generated;
  return PROGRAMMES.find((p) => p.id === id) ?? PROGRAMMES[0]!;
}

export function programmeForGoal(goal: GoalType): Programme {
  return PROGRAMMES.find((p) => p.goal === goal) ?? PROGRAMMES[0]!;
}

export function dayById(dayId: string, generated?: Programme | null): { programme: Programme; day: ProgrammeDay } | null {
  if (dayId.startsWith("discovery-")) { const programme = discoveryProgramme(dayId); const day = programme?.days[0]; if (programme && day) return { programme, day }; }
  const customDay = generated?.days.find(d => d.id === dayId);
  if (generated && customDay) return { programme: generated, day: customDay };
  for (const programme of PROGRAMMES) {
    const day = programme.days.find((d) => d.id === dayId);
    if (day) return { programme, day };
  }
  return null;
}

const WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export function weekdayNumber(d = new Date()): number {
  return ((d.getDay() + 6) % 7) + 1;
}

export function dayLabelToWeekday(label: string): number {
  return WEEKDAY_MAP[label] ?? 1;
}

function localKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export type WeekDaySchedule = {
  day: ProgrammeDay;
  weekday: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  done: boolean;
};

export function getWeekSchedule(
  prog: Programme,
  workoutLog: WorkoutEntry[],
  week: number,
  now = new Date(),
): {
  items: WeekDaySchedule[];
  todaySession: ProgrammeDay | null;
  nextSession: ProgrammeDay;
  doneCount: number;
} {
  const todayWd = weekdayNumber(now);
  const todayStr = localKey(now);
  const items: WeekDaySchedule[] = prog.days.map((day) => {
    const wd = dayLabelToWeekday(day.dayLabel);
    const done = workoutLog.some(
      (w) => w.programmeId === prog.id && w.week === week && w.dayId === day.id && w.date <= todayStr,
    );
    return { day, weekday: wd, isToday: wd === todayWd, isPast: wd < todayWd, isFuture: wd > todayWd, done };
  }).sort((a, b) => a.weekday - b.weekday);
  const todayItem = items.find((i) => i.isToday) ?? null;
  const todaySession = todayItem ? todayItem.day : null;
  const nextItem =
    (todayItem && !todayItem.done ? todayItem : null) ??
    items.find((i) => !i.done && i.weekday >= todayWd) ??
    items.find((i) => !i.done) ??
    items[0]!;
  return { items, todaySession, nextSession: nextItem.day, doneCount: items.filter((i) => i.done).length };
}

/** An estimated 1RM is only shown, and only counts for levels, from sets of this many reps or fewer. */
export const MAX_REPS_FOR_1RM = 10;

/** Epley. Callers that show the number or set a level from it check MAX_REPS_FOR_1RM; ranking sets does not need to. */
export function est1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg);
  return Math.round(weightKg * (1 + reps / 30));
}

export function progressionRule(ex: ExerciseTemplate, lastSets: LoggedSet[] | null, week: number): string {
  if (week > 0 && week % 5 === 0) return "Deload week: drop load 20-30% and stop at RPE 6.";
  const inc = ex.isLower ? 5 : 2.5;
  if (!lastSets || lastSets.length === 0) return `Hit all reps at RPE 8 or under to add ${inc} kg next week.`;
  const maxRpe = Math.max(...lastSets.map((s) => s.rpe));
  const targetMin = parseInt(ex.reps, 10) || 6;
  const hitAll = lastSets.every((s) => s.reps >= targetMin);
  if (hitAll && maxRpe <= 8) return `Ready to progress: add ${inc} kg today (last max RPE ${maxRpe}).`;
  return `Hold weight and aim for cleaner reps at RPE 8 or under.`;
}

export function computeReadiness(m: ReadinessMetrics): { score: number; label: string; color: string } {
  const sleepPts = Math.min(35, Math.max(0, ((m.sleepHours - 4.5) / 3.5) * 35));
  const hrPts = Math.min(25, Math.max(0, ((72 - m.restingHr) / 24) * 25));
  const hrvPts = Math.min(25, Math.max(0, ((m.hrvMs - 25) / 55) * 25));
  const loadPts = m.lastLoad === "low" ? 15 : m.lastLoad === "moderate" ? 11 : 7;
  const score = Math.round(Math.min(100, Math.max(20, sleepPts + hrPts + hrvPts + loadPts)));
  if (score >= 82) return { score, label: "Peak", color: "#5802ae" };
  if (score >= 68) return { score, label: "Ready", color: "#5802ae" };
  if (score >= 52) return { score, label: "Steady", color: "#ef6003" };
  return { score, label: "Recover", color: "#eb0448" };
}

export type FuellingPlan = {
  pre: string;
  canNote: string;
  intra: string;
  post: string;
};

export function buildFuellingPlan(
  day: ProgrammeDay,
  profile: UserProfile,
  caffeineToday: number,
  under16: boolean,
  sessionHour = new Date().getHours(),
): FuellingPlan {
  const postProtein = Math.round(profile.weightKg * 0.35);
  const preCarbs = day.load === "high" ? "40-60g" : "25-40g";
  const pre = `60-90 min before: ${preCarbs} carbs plus 20-30g protein (e.g. oats and yogurt, or banana and toast).`;

  let canNote: string;
  if (under16) {
    canNote = "30-45 min before: skip stim cans (16+ only). Stick to water or non-stim when available.";
  } else if (caffeineToday + 180 <= 400 && sessionHour < 14) {
    canNote = "30-45 min before: one high-stim 4Core can fits your 400mg budget (contains 30g protein, 5g creatine, 180mg caffeine).";
  } else if (caffeineToday + 60 <= 400 && sessionHour < 16) {
    canNote = "30-45 min before: go low-stim (60mg) or non-stim to protect sleep and stay under 400mg.";
  } else {
    canNote = "Skip caffeine for this session (past cut-off or near 400mg). Go non-stim or water plus whole food.";
  }

  const intra =
    day.estMinutes > 60
      ? `Over 60 min (${day.estMinutes} min): sip 500-750ml water with electrolytes during the session.`
      : `${day.estMinutes} min session: sip 400-500ml plain water between sets.`;

  const post = `Within 2 hours: aim for ${postProtein} g protein (0.35 g/kg) plus carbs to refill glycogen.`;

  return { pre, canNote, intra, post };
}

function daysAgoIso(n: number, base = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() - n);
  return localKey(d);
}

export function seedJakeWorkouts(now = new Date()): WorkoutEntry[] {
  const mk = (
    id: string,
    ago: number,
    week: number,
    dayId: string,
    title: string,
    durationMin: number,
    exercises: LoggedExercise[],
    prs: string[] = [],
  ): WorkoutEntry => {
    const volumeKg = exercises.reduce(
      (tot, ex) => tot + ex.sets.reduce((s, st) => s + st.weightKg * st.reps, 0),
      0,
    );
    return { id, date: daysAgoIso(ago, now), week, programmeId: "tailored-upper-lower", dayId, title, durationMin, volumeKg, prs, exercises };
  };

  const todayWd = weekdayNumber(now);
  const week3: WorkoutEntry[] = [];
  if (todayWd > 1) {
    week3.push(
      mk("w3-ua", todayWd - 1, 3, "tailored-upper-lower-0", "Upper A", 68, [
        { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [{ weightKg: 80, reps: 8, rpe: 7.5, done: true }, { weightKg: 80, reps: 8, rpe: 8, done: true }, { weightKg: 80, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "lat-pulldown", name: "Lat Pulldown", isLower: false, sets: [{ weightKg: 67.5, reps: 10, rpe: 8, done: true }, { weightKg: 67.5, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "cable-seated-row", name: "Seated Cable Row", isLower: false, sets: [{ weightKg: 62.5, reps: 10, rpe: 8, done: true }, { weightKg: 62.5, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "seated-db-press", name: "Seated Dumbbell Press", isLower: false, sets: [{ weightKg: 26, reps: 10, rpe: 8, done: true }, { weightKg: 26, reps: 10, rpe: 8, done: true }, { weightKg: 26, reps: 9, rpe: 8.5, done: true }] },
        { exerciseId: "db-bicep-curl", name: "Alternating Dumbbell Curl", isLower: false, sets: [{ weightKg: 16, reps: 10, rpe: 8, done: true }, { weightKg: 16, reps: 10, rpe: 8, done: true }, { weightKg: 16, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "cable-tricep-pushdown", name: "Cable Tricep Pushdown", isLower: false, sets: [{ weightKg: 30, reps: 12, rpe: 8, done: true }, { weightKg: 30, reps: 12, rpe: 8, done: true }, { weightKg: 30, reps: 11, rpe: 8, done: true }] },
      ], ["Barbell Bench Press 80kg x 8"]),
    );
  }
  if (todayWd > 2) {
    week3.push(
      mk("w3-la", todayWd - 2, 3, "tailored-upper-lower-1", "Lower A", 66, [
        { exerciseId: "back-squat", name: "Back Squat", isLower: true, sets: [{ weightKg: 112.5, reps: 8, rpe: 8, done: true }, { weightKg: 112.5, reps: 8, rpe: 8, done: true }, { weightKg: 112.5, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "hack-squat", name: "Machine Hack Squat", isLower: true, sets: [{ weightKg: 105, reps: 10, rpe: 8, done: true }, { weightKg: 105, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "rdl", name: "Romanian Deadlift", isLower: true, sets: [{ weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "leg-curl", name: "Seated Leg Curl", isLower: true, sets: [{ weightKg: 47.5, reps: 10, rpe: 8, done: true }, { weightKg: 47.5, reps: 10, rpe: 8, done: true }, { weightKg: 47.5, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "calf-raise", name: "Standing Calf Raise", isLower: true, sets: [{ weightKg: 60, reps: 12, rpe: 8, done: true }, { weightKg: 60, reps: 12, rpe: 8, done: true }, { weightKg: 60, reps: 12, rpe: 8, done: true }] },
      ], ["Back Squat 112.5kg x 8", "Romanian Deadlift 105kg x 8"]),
    );
  }
  if (todayWd > 4) {
    week3.push(
      mk("w3-ub", todayWd - 4, 3, "tailored-upper-lower-2", "Upper B", 67, [
        { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [{ weightKg: 80, reps: 8, rpe: 8, done: true }, { weightKg: 80, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "lat-pulldown", name: "Lat Pulldown", isLower: false, sets: [{ weightKg: 70, reps: 10, rpe: 8, done: true }, { weightKg: 70, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "cable-seated-row", name: "Seated Cable Row", isLower: false, sets: [{ weightKg: 65, reps: 10, rpe: 8, done: true }, { weightKg: 65, reps: 10, rpe: 8, done: true }] },
      ]),
    );
  }

  return [
    ...seedTwelveWeekHistory(now),
    // Week 1
    mk("w1-ua", 18, 1, "tailored-upper-lower-0", "Upper A", 66, [
      { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [{ weightKg: 75, reps: 8, rpe: 8, done: true }, { weightKg: 75, reps: 8, rpe: 8, done: true }, { weightKg: 75, reps: 8, rpe: 8.5, done: true }] },
      { exerciseId: "lat-pulldown", name: "Lat Pulldown", isLower: false, sets: [{ weightKg: 62.5, reps: 10, rpe: 8, done: true }, { weightKg: 62.5, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "seated-db-press", name: "Seated Dumbbell Press", isLower: false, sets: [{ weightKg: 24, reps: 10, rpe: 8, done: true }, { weightKg: 24, reps: 10, rpe: 8, done: true }, { weightKg: 24, reps: 9, rpe: 8.5, done: true }] },
    ]),
    mk("w1-la", 16, 1, "tailored-upper-lower-1", "Lower A", 64, [
      { exerciseId: "back-squat", name: "Back Squat", isLower: true, sets: [{ weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }] },
      { exerciseId: "rdl", name: "Romanian Deadlift", isLower: true, sets: [{ weightKg: 95, reps: 8, rpe: 7.5, done: true }, { weightKg: 95, reps: 8, rpe: 8, done: true }, { weightKg: 95, reps: 8, rpe: 8, done: true }] },
    ]),
    mk("w1-ub", 14, 1, "tailored-upper-lower-2", "Upper B", 65, [
      { exerciseId: "cable-seated-row", name: "Seated Cable Row", isLower: false, sets: [{ weightKg: 57.5, reps: 10, rpe: 8, done: true }, { weightKg: 57.5, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "db-bicep-curl", name: "Alternating Dumbbell Curl", isLower: false, sets: [{ weightKg: 14, reps: 10, rpe: 8, done: true }, { weightKg: 14, reps: 10, rpe: 8, done: true }] },
    ]),
    // Week 2
    mk("w2-ua", 11, 2, "tailored-upper-lower-0", "Upper A", 67, [
      { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [{ weightKg: 77.5, reps: 8, rpe: 7.5, done: true }, { weightKg: 77.5, reps: 8, rpe: 8, done: true }, { weightKg: 77.5, reps: 8, rpe: 8, done: true }] },
      { exerciseId: "lat-pulldown", name: "Lat Pulldown", isLower: false, sets: [{ weightKg: 65, reps: 10, rpe: 8, done: true }, { weightKg: 65, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "seated-db-press", name: "Seated Dumbbell Press", isLower: false, sets: [{ weightKg: 26, reps: 9, rpe: 8, done: true }, { weightKg: 26, reps: 9, rpe: 8, done: true }, { weightKg: 26, reps: 8, rpe: 8, done: true }] },
    ]),
    mk("w2-la", 9, 2, "tailored-upper-lower-1", "Lower A", 65, [
      { exerciseId: "back-squat", name: "Back Squat", isLower: true, sets: [{ weightKg: 110, reps: 8, rpe: 8, done: true }, { weightKg: 110, reps: 8, rpe: 8, done: true }, { weightKg: 110, reps: 8, rpe: 8.5, done: true }] },
      { exerciseId: "rdl", name: "Romanian Deadlift", isLower: true, sets: [{ weightKg: 100, reps: 8, rpe: 8, done: true }, { weightKg: 100, reps: 8, rpe: 8, done: true }, { weightKg: 100, reps: 8, rpe: 8, done: true }] },
    ], ["Back Squat 110kg x 8"]),
    mk("w2-ub", 7, 2, "tailored-upper-lower-2", "Upper B", 66, [
      { exerciseId: "cable-seated-row", name: "Seated Cable Row", isLower: false, sets: [{ weightKg: 60, reps: 10, rpe: 7.5, done: true }, { weightKg: 60, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "db-bicep-curl", name: "Alternating Dumbbell Curl", isLower: false, sets: [{ weightKg: 16, reps: 9, rpe: 8, done: true }, { weightKg: 16, reps: 9, rpe: 8, done: true }] },
    ]),
    ...week3,
  ];
}