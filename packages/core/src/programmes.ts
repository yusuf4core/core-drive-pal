import { t } from "./i18n.ts";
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
  /**
   * In the plan editor only: the session this one was copied from (copyDay in plan-editor-extras.ts), so its minutes
   * keep that session’s warm-up until it is saved. finalisePlan drops it, and it is never stored.
   */
  copiedFrom?: string | undefined;
  /**
   * In the plan editor only: a session added or copied in this edit (addDay, copyDay). It is always checked as a new
   * session, whatever id it has, never as a session of the plan as it opened. finalisePlan drops it.
   */
  newInEditor?: true | undefined;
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
    get name() { return t("plan:programmes.build4DayUpperLower"); },
    daysPerWeek: 4,
    deloadEvery: 5,
    get summary() { return t("plan:programmes.progressiveHypertrophySplitAdd2"); },
    days: [
      {
        id: "bul-upper-a",
        dayLabel: "Mon",
        get title() { return t("plan:programmes.upperAPushFocus"); },
        estMinutes: 58,
        load: "high",
        exercises: [
          { id: "bench-press", name: "Barbell bench press", sets: 4, reps: "6-8", targetRpe: 8, restSec: 150, isLower: false, alternatives: ["Dumbbell bench press", "Incline barbell press"] },
          { id: "incline-db", name: "Incline dumbbell press", sets: 4, reps: "8-10", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Dumbbell bench press", "Machine chest press"] },
          { id: "ohp", name: "Overhead press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Seated dumbbell press", "Landmine press"] },
          { id: "lateral-raise", name: "Lateral raise", sets: 3, reps: "12-15", targetRpe: 8, restSec: 60, isLower: false, alternatives: ["Cable lateral raise"] },
        ],
      },
      {
        id: "bul-lower-a",
        dayLabel: "Tue",
        get title() { return t("plan:programmes.lowerASquatFocus"); },
        estMinutes: 64,
        load: "high",
        exercises: [
          { id: "back-squat", name: "Back squat", sets: 4, reps: "5-6", targetRpe: 8, restSec: 180, isLower: true, alternatives: ["Front squat", "Hack squat"] },
          { id: "rdl", name: "Romanian deadlift", sets: 3, reps: "8-10", targetRpe: 8, restSec: 150, isLower: true, alternatives: ["Dumbbell RDL", "Trap bar deadlift"] },
          { id: "split-squat", name: "Bulgarian split squat", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: true, alternatives: ["Walking lunges", "Leg press"] },
          { id: "calf-raise", name: "Standing calf raise", sets: 3, reps: "12-15", targetRpe: 8, restSec: 60, isLower: true, alternatives: ["Seated calf raise"] },
        ],
      },
      {
        id: "bul-upper-b",
        dayLabel: "Thu",
        get title() { return t("plan:programmes.upperBPullFocus"); },
        estMinutes: 55,
        load: "high",
        exercises: [
          { id: "weighted-pull-up", name: "Weighted pull-up", sets: 4, reps: "6-8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Lat pulldown", "Neutral-grip pull-up"] },
          { id: "barbell-row", name: "Barbell row", sets: 4, reps: "6-8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Single-arm DB row", "T-bar row"] },
          { id: "cable-seated-row", name: "Seated cable row", sets: 3, reps: "10-12", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Chest-supported DB row", "Seated machine row"] },
          { id: "face-pull", name: "Cable face pull", sets: 3, reps: "12-15", targetRpe: 7.5, restSec: 60, isLower: false, alternatives: ["Rear delt fly"] },
          { id: "hammer-curl", name: "Dumbbell hammer curl", sets: 3, reps: "10-12", targetRpe: 8, restSec: 60, isLower: false, alternatives: ["Alternating dumbbell curl", "EZ-bar curl"] },
        ],
      },
      {
        id: "bul-lower-b",
        dayLabel: "Sat",
        get title() { return t("plan:programmes.lowerBHingeFocus"); },
        estMinutes: 62,
        load: "high",
        exercises: [
          { id: "rdl", name: "Romanian deadlift", sets: 4, reps: "6-8", targetRpe: 8, restSec: 180, isLower: true, alternatives: ["Conventional deadlift", "Hip thrust"] },
          { id: "back-squat", name: "Back squat", sets: 3, reps: "8", targetRpe: 7.5, restSec: 150, isLower: true, alternatives: ["Leg press", "Goblet squat"] },
          { id: "leg-curl", name: "Seated leg curl", sets: 3, reps: "10-12", targetRpe: 8, restSec: 75, isLower: true, alternatives: ["Lying leg curl"] },
        ],
      },
    ],
  },
  {
    id: "lean-full-body",
    goal: "lean",
    get name() { return t("plan:programmes.lean3DayFullBody"); },
    daysPerWeek: 3,
    deloadEvery: 5,
    get summary() { return t("plan:programmes.keepStrengthHighInA"); },
    days: [
      {
        id: "lfb-a",
        dayLabel: "Mon",
        get title() { return t("plan:programmes.fullBodyAIntervals"); },
        estMinutes: 52,
        load: "high",
        exercises: [
          { id: "back-squat", name: "Back squat", sets: 3, reps: "6-8", targetRpe: 8, restSec: 150, isLower: true, alternatives: ["Goblet squat", "Leg press"] },
          { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Dumbbell bench press"] },
          { id: "barbell-row", name: "Barbell row", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Cable seated row"] },
        ],
      },
      {
        id: "lfb-b",
        dayLabel: "Wed",
        get title() { return t("plan:programmes.fullBodyBTempo"); },
        estMinutes: 50,
        load: "moderate",
        exercises: [
          { id: "rdl", name: "Romanian deadlift", sets: 3, reps: "8-10", targetRpe: 8, restSec: 120, isLower: true, alternatives: ["Trap bar deadlift"] },
          { id: "ohp", name: "Overhead press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Seated dumbbell press"] },
          { id: "weighted-pull-up", name: "Weighted pull-up", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Lat pulldown"] },
        ],
      },
      {
        id: "lfb-c",
        dayLabel: "Fri",
        get title() { return t("plan:programmes.fullBodyCMetcon"); },
        estMinutes: 48,
        load: "high",
        exercises: [
          { id: "split-squat", name: "Bulgarian split squat", sets: 3, reps: "10", targetRpe: 8, restSec: 90, isLower: true, alternatives: ["Walking lunges"] },
          { id: "incline-db", name: "Incline dumbbell press", sets: 3, reps: "10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Push-ups"] },
          { id: "barbell-row", name: "Barbell row", sets: 3, reps: "10", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Single-arm DB row"] },
        ],
      },
    ],
  },
  {
    id: "perform-hybrid",
    goal: "perform",
    get name() { return t("plan:programmes.performHybridStrengthRun"); },
    daysPerWeek: 4,
    deloadEvery: 5,
    get summary() { return t("plan:programmes.twoHeavyStrengthDaysPaired"); },
    days: [
      {
        id: "ph-lower",
        dayLabel: "Mon",
        get title() { return t("plan:programmes.strengthLower"); },
        estMinutes: 55,
        load: "high",
        exercises: [
          { id: "back-squat", name: "Back squat", sets: 4, reps: "5", targetRpe: 8, restSec: 180, isLower: true, alternatives: ["Trap bar deadlift"] },
          { id: "rdl", name: "Romanian deadlift", sets: 3, reps: "8", targetRpe: 7.5, restSec: 120, isLower: true, alternatives: ["Single-leg RDL"] },
          { id: "split-squat", name: "Bulgarian split squat", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: true, alternatives: ["Step-ups"] },
        ],
      },
      {
        id: "ph-run-1",
        dayLabel: "Tue",
        get title() { return t("plan:programmes.thresholdRun8Km"); },
        estMinutes: 42,
        load: "high",
        exercises: [
          { id: "run-thresh", name: "Threshold intervals (4 x 1km)", sets: 4, reps: "1000m", targetRpe: 8, restSec: 90, isLower: true, alternatives: ["Tempo 20 min"] },
        ],
      },
      {
        id: "ph-upper",
        dayLabel: "Thu",
        get title() { return t("plan:programmes.strengthUpper"); },
        estMinutes: 50,
        load: "moderate",
        exercises: [
          { id: "bench-press", name: "Barbell bench press", sets: 4, reps: "6", targetRpe: 8, restSec: 150, isLower: false, alternatives: ["Dumbbell bench press"] },
          { id: "barbell-row", name: "Barbell row", sets: 4, reps: "8", targetRpe: 8, restSec: 120, isLower: false, alternatives: ["Chest-supported row"] },
          { id: "ohp", name: "Overhead press", sets: 3, reps: "8", targetRpe: 8, restSec: 90, isLower: false, alternatives: ["Push press"] },
        ],
      },
      {
        id: "ph-run-2",
        dayLabel: "Sat",
        get title() { return t("plan:programmes.longZone2Run12"); },
        estMinutes: 68,
        load: "moderate",
        exercises: [
          { id: "run-z2", name: "Zone 2 aerobic run", sets: 1, reps: "12km", targetRpe: 6, restSec: 0, isLower: true, alternatives: ["Zone 2 bike 75 min"] },
        ],
      },
    ],
  },
  {
    id: "maintain-minimal",
    goal: "maintain",
    get name() { return t("plan:programmes.maintain3DayMinimal"); },
    daysPerWeek: 3,
    deloadEvery: 5,
    get summary() { return t("plan:programmes.minimumEffectiveDoseToKeep"); },
    days: [
      {
        id: "mm-1",
        dayLabel: "Mon",
        get title() { return t("plan:programmes.squatPush"); },
        estMinutes: 40,
        load: "moderate",
        exercises: [
          { id: "back-squat", name: "Back squat", sets: 3, reps: "6", targetRpe: 7.5, restSec: 150, isLower: true, alternatives: ["Leg press"] },
          { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "8", targetRpe: 7.5, restSec: 120, isLower: false, alternatives: ["Dumbbell bench press"] },
        ],
      },
      {
        id: "mm-2",
        dayLabel: "Wed",
        get title() { return t("plan:programmes.hingePull"); },
        estMinutes: 40,
        load: "moderate",
        exercises: [
          { id: "rdl", name: "Romanian deadlift", sets: 3, reps: "8", targetRpe: 7.5, restSec: 120, isLower: true, alternatives: ["Kettlebell swing"] },
          { id: "barbell-row", name: "Barbell row", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: false, alternatives: ["Lat pulldown"] },
        ],
      },
      {
        id: "mm-3",
        dayLabel: "Fri",
        get title() { return t("plan:programmes.fullBodySharpener"); },
        estMinutes: 42,
        load: "moderate",
        exercises: [
          { id: "ohp", name: "Overhead press", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: false, alternatives: ["Seated dumbbell press"] },
          { id: "split-squat", name: "Bulgarian split squat", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: true, alternatives: ["Walking lunges"] },
          { id: "weighted-pull-up", name: "Weighted pull-up", sets: 3, reps: "8", targetRpe: 7.5, restSec: 90, isLower: false, alternatives: ["Lat pulldown"] },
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
  if (week > 0 && week % 5 === 0) return t("plan:programmes.deloadWeekDropLoad20");
  const inc = ex.isLower ? 5 : 2.5;
  if (!lastSets || lastSets.length === 0) return t("plan:programmes.hitAllRepsAtRpe", { inc });
  const maxRpe = Math.max(...lastSets.map((s) => s.rpe));
  const targetMin = parseInt(ex.reps, 10) || 6;
  const hitAll = lastSets.every((s) => s.reps >= targetMin);
  if (hitAll && maxRpe <= 8) return t("plan:programmes.readyToProgressAddKg", { inc, maxRpe });
  return t("plan:programmes.holdWeightAndAimFor");
}

export function computeReadiness(m: ReadinessMetrics): { score: number; label: string; color: string } {
  const sleepPts = Math.min(35, Math.max(0, ((m.sleepHours - 4.5) / 3.5) * 35));
  const hrPts = Math.min(25, Math.max(0, ((72 - m.restingHr) / 24) * 25));
  const hrvPts = Math.min(25, Math.max(0, ((m.hrvMs - 25) / 55) * 25));
  const loadPts = m.lastLoad === "low" ? 15 : m.lastLoad === "moderate" ? 11 : 7;
  const score = Math.round(Math.min(100, Math.max(20, sleepPts + hrPts + hrvPts + loadPts)));
  if (score >= 82) return { score, label: t("plan:programmes.peak"), color: "#5802ae" };
  if (score >= 68) return { score, label: t("plan:programmes.ready"), color: "#5802ae" };
  if (score >= 52) return { score, label: t("plan:programmes.steady"), color: "#ef6003" };
  return { score, label: t("plan:programmes.recover"), color: "#eb0448" };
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
  const pre = t("plan:programmes.n6090MinBeforeCarbs", { preCarbs });

  let canNote: string;
  if (under16) {
    canNote = t("plan:programmes.n3045MinBeforeSkip");
  } else if (caffeineToday + 180 <= 400 && sessionHour < 14) {
    canNote = t("plan:programmes.n3045MinBeforeOne");
  } else if (caffeineToday + 60 <= 400 && sessionHour < 16) {
    canNote = t("plan:programmes.n3045MinBeforeGo");
  } else {
    canNote = t("plan:programmes.skipCaffeineForThisSession");
  }

  const intra =
    day.estMinutes > 60
      ? t("plan:programmes.over60MinMinSip", { estMinutes: day.estMinutes })
      : t("plan:programmes.minSessionSip400500ml", { estMinutes: day.estMinutes });

  const post = t("plan:programmes.within2HoursAimFor", { postProtein });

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
      mk("w3-ua", todayWd - 1, 3, "tailored-upper-lower-0", t("plan:programmes.upperA"), 68, [
        { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg: 80, reps: 8, rpe: 7.5, done: true }, { weightKg: 80, reps: 8, rpe: 8, done: true }, { weightKg: 80, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [{ weightKg: 67.5, reps: 10, rpe: 8, done: true }, { weightKg: 67.5, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "cable-seated-row", name: "Seated cable row", isLower: false, sets: [{ weightKg: 62.5, reps: 10, rpe: 8, done: true }, { weightKg: 62.5, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "seated-db-press", name: "Seated dumbbell press", isLower: false, sets: [{ weightKg: 26, reps: 10, rpe: 8, done: true }, { weightKg: 26, reps: 10, rpe: 8, done: true }, { weightKg: 26, reps: 9, rpe: 8.5, done: true }] },
        { exerciseId: "db-bicep-curl", name: "Alternating dumbbell curl", isLower: false, sets: [{ weightKg: 16, reps: 10, rpe: 8, done: true }, { weightKg: 16, reps: 10, rpe: 8, done: true }, { weightKg: 16, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "cable-tricep-pushdown", name: "Cable tricep pushdown", isLower: false, sets: [{ weightKg: 30, reps: 12, rpe: 8, done: true }, { weightKg: 30, reps: 12, rpe: 8, done: true }, { weightKg: 30, reps: 11, rpe: 8, done: true }] },
      ], [t("plan:programmes.barbellBenchPress80kgX")]),
    );
  }
  if (todayWd > 2) {
    week3.push(
      mk("w3-la", todayWd - 2, 3, "tailored-upper-lower-1", t("plan:programmes.lowerA"), 66, [
        { exerciseId: "back-squat", name: "Back squat", isLower: true, sets: [{ weightKg: 112.5, reps: 8, rpe: 8, done: true }, { weightKg: 112.5, reps: 8, rpe: 8, done: true }, { weightKg: 112.5, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "hack-squat", name: "Machine hack squat", isLower: true, sets: [{ weightKg: 105, reps: 10, rpe: 8, done: true }, { weightKg: 105, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "rdl", name: "Romanian deadlift", isLower: true, sets: [{ weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "leg-curl", name: "Seated leg curl", isLower: true, sets: [{ weightKg: 47.5, reps: 10, rpe: 8, done: true }, { weightKg: 47.5, reps: 10, rpe: 8, done: true }, { weightKg: 47.5, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "calf-raise", name: "Standing calf raise", isLower: true, sets: [{ weightKg: 60, reps: 12, rpe: 8, done: true }, { weightKg: 60, reps: 12, rpe: 8, done: true }, { weightKg: 60, reps: 12, rpe: 8, done: true }] },
      ], [t("plan:programmes.backSquat1125kgX"), t("plan:programmes.romanianDeadlift105kgX8")]),
    );
  }
  if (todayWd > 4) {
    week3.push(
      mk("w3-ub", todayWd - 4, 3, "tailored-upper-lower-2", t("plan:programmes.upperB"), 67, [
        { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg: 80, reps: 8, rpe: 8, done: true }, { weightKg: 80, reps: 8, rpe: 8, done: true }] },
        { exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [{ weightKg: 70, reps: 10, rpe: 8, done: true }, { weightKg: 70, reps: 10, rpe: 8, done: true }] },
        { exerciseId: "cable-seated-row", name: "Seated cable row", isLower: false, sets: [{ weightKg: 65, reps: 10, rpe: 8, done: true }, { weightKg: 65, reps: 10, rpe: 8, done: true }] },
      ]),
    );
  }

  return [
    ...seedTwelveWeekHistory(now),
    // Week 1
    mk("w1-ua", 18, 1, "tailored-upper-lower-0", t("plan:programmes.upperA"), 66, [
      { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg: 75, reps: 8, rpe: 8, done: true }, { weightKg: 75, reps: 8, rpe: 8, done: true }, { weightKg: 75, reps: 8, rpe: 8.5, done: true }] },
      { exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [{ weightKg: 62.5, reps: 10, rpe: 8, done: true }, { weightKg: 62.5, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "seated-db-press", name: "Seated dumbbell press", isLower: false, sets: [{ weightKg: 24, reps: 10, rpe: 8, done: true }, { weightKg: 24, reps: 10, rpe: 8, done: true }, { weightKg: 24, reps: 9, rpe: 8.5, done: true }] },
    ]),
    mk("w1-la", 16, 1, "tailored-upper-lower-1", t("plan:programmes.lowerA"), 64, [
      { exerciseId: "back-squat", name: "Back squat", isLower: true, sets: [{ weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }, { weightKg: 105, reps: 8, rpe: 8, done: true }] },
      { exerciseId: "rdl", name: "Romanian deadlift", isLower: true, sets: [{ weightKg: 95, reps: 8, rpe: 7.5, done: true }, { weightKg: 95, reps: 8, rpe: 8, done: true }, { weightKg: 95, reps: 8, rpe: 8, done: true }] },
    ]),
    mk("w1-ub", 14, 1, "tailored-upper-lower-2", t("plan:programmes.upperB"), 65, [
      { exerciseId: "cable-seated-row", name: "Seated cable row", isLower: false, sets: [{ weightKg: 57.5, reps: 10, rpe: 8, done: true }, { weightKg: 57.5, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "db-bicep-curl", name: "Alternating dumbbell curl", isLower: false, sets: [{ weightKg: 14, reps: 10, rpe: 8, done: true }, { weightKg: 14, reps: 10, rpe: 8, done: true }] },
    ]),
    // Week 2
    mk("w2-ua", 11, 2, "tailored-upper-lower-0", t("plan:programmes.upperA"), 67, [
      { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [{ weightKg: 77.5, reps: 8, rpe: 7.5, done: true }, { weightKg: 77.5, reps: 8, rpe: 8, done: true }, { weightKg: 77.5, reps: 8, rpe: 8, done: true }] },
      { exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [{ weightKg: 65, reps: 10, rpe: 8, done: true }, { weightKg: 65, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "seated-db-press", name: "Seated dumbbell press", isLower: false, sets: [{ weightKg: 26, reps: 9, rpe: 8, done: true }, { weightKg: 26, reps: 9, rpe: 8, done: true }, { weightKg: 26, reps: 8, rpe: 8, done: true }] },
    ]),
    mk("w2-la", 9, 2, "tailored-upper-lower-1", t("plan:programmes.lowerA"), 65, [
      { exerciseId: "back-squat", name: "Back squat", isLower: true, sets: [{ weightKg: 110, reps: 8, rpe: 8, done: true }, { weightKg: 110, reps: 8, rpe: 8, done: true }, { weightKg: 110, reps: 8, rpe: 8.5, done: true }] },
      { exerciseId: "rdl", name: "Romanian deadlift", isLower: true, sets: [{ weightKg: 100, reps: 8, rpe: 8, done: true }, { weightKg: 100, reps: 8, rpe: 8, done: true }, { weightKg: 100, reps: 8, rpe: 8, done: true }] },
    ], [t("plan:programmes.backSquat110kgX8")]),
    mk("w2-ub", 7, 2, "tailored-upper-lower-2", t("plan:programmes.upperB"), 66, [
      { exerciseId: "cable-seated-row", name: "Seated cable row", isLower: false, sets: [{ weightKg: 60, reps: 10, rpe: 7.5, done: true }, { weightKg: 60, reps: 10, rpe: 8, done: true }] },
      { exerciseId: "db-bicep-curl", name: "Alternating dumbbell curl", isLower: false, sets: [{ weightKg: 16, reps: 9, rpe: 8, done: true }, { weightKg: 16, reps: 9, rpe: 8, done: true }] },
    ]),
    ...week3,
  ];
}