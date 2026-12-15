// A member's own sport sessions: a boxing class, a club run. Logged as a finished workout, so XP, streaks and the
// plan all count it. It stands in for a matching session in this week's plan when there is one. Pure.
import { MONDAY_WEEK, weekPosition, type WeekSetting } from "./week-start.ts";
import { exerciseById } from "./exercises.ts";
import type { Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { isCardioDay } from "./cardio-entry.ts";
import { weekSchedule } from "./week-schedule.ts";

export const OWN_KINDS = [
  { id: "boxing", label: "Boxing class", exerciseId: "sport-boxing" },
  { id: "run", label: "Club run", exerciseId: "sport-run" },
  { id: "class", label: "Fitness class", exerciseId: "sport-class" },
  { id: "ride", label: "Ride", exerciseId: "sport-ride" },
  { id: "swim", label: "Swim", exerciseId: "sport-swim" },
  { id: "team", label: "Team sport", exerciseId: "sport-team" },
  { id: "other", label: "Something else", exerciseId: "sport-other" },
] as const;
export type OwnKind = (typeof OWN_KINDS)[number]["id"];

export const OWN_MINUTES: readonly [number, number] = [5, 300];
export const EFFORTS = [
  { id: "easy", label: "Easy", rpe: 4 },
  { id: "steady", label: "Steady", rpe: 6 },
  { id: "hard", label: "Hard", rpe: 8 },
  { id: "max", label: "All out", rpe: 10 },
] as const;
export type Effort = (typeof EFFORTS)[number]["id"];

/** Own sessions that match nothing in the plan. They still count towards the week. */
export const EXTRA_DAY_ID = "own-session";
const FREE = "free";

const RUNS = /^run-|shuttle|tempo-run|hill-sprints/;

/** The plan day an own session stands in for, nearest to its date and not done yet. */
export function matchOwnSession(prog: Pick<Programme, "id" | "days">, workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>, kind: OwnKind, date: Date, startedAt: string | null | undefined, week: WeekSetting = MONDAY_WEEK): ProgrammeDay | null {
  const exerciseId = OWN_KINDS.find((k) => k.id === kind)!.exerciseId;
  const suits = (d: ProgrammeDay) => d.exercises.some((e) => e.id === exerciseId) || (kind === "run" && isCardioDay(d) && d.exercises.every((e) => RUNS.test(e.id)));
  const today = weekPosition(date.getDay() || 7, week.weekStart);
  const open = weekSchedule(prog, workouts, date, startedAt, week).filter((i) => i.status !== "done" && i.status !== "before" && suits(i.day));
  return open.sort((a, b) => Math.abs(a.position - today) - Math.abs(b.position - today))[0]?.day ?? null;
}

/** "Counts as Wednesday’s boxing class", for the sheet. */
export function matchText(prog: Pick<Programme, "id"> | null, day: ProgrammeDay | null): string {
  if (day) return `Counts as ${day.title} in your plan.`;
  return prog ? "An extra session. It still counts towards your week." : "It counts towards your training.";
}

export function ownMinutesError(minutes: number): string | null {
  if (!Number.isFinite(minutes) || minutes < OWN_MINUTES[0]) return `At least ${OWN_MINUTES[0]} minutes.`;
  return minutes > OWN_MINUTES[1] ? `${OWN_MINUTES[1]} minutes at most.` : null;
}

export type OwnSessionInput = {
  id: string;
  /** What it was: an own kind, or the plan's cardio session. */
  exerciseId: string;
  title: string;
  minutes: number;
  effort: Effort;
  distanceKm?: number | null;
  date: string;
  now: number;
  programme: Pick<Programme, "id"> | null;
  day: Pick<ProgrammeDay, "id" | "title"> | null;
  week: number;
};

/** The session as a finished workout: one set, counted in minutes. */
export function ownSessionEntry(input: OwnSessionInput): WorkoutEntry {
  const minutes = Math.min(OWN_MINUTES[1], Math.max(OWN_MINUTES[0], Math.round(input.minutes)));
  const ex = exerciseById(input.exerciseId);
  const km = input.distanceKm && input.distanceKm > 0 ? Math.round(input.distanceKm * 100) / 100 : null;
  return {
    id: input.id,
    date: input.date,
    week: Math.max(1, input.week),
    programmeId: input.programme?.id ?? FREE,
    dayId: input.day?.id ?? EXTRA_DAY_ID,
    title: input.day?.title ?? input.title,
    durationMin: minutes,
    volumeKg: 0,
    prs: [],
    exercises: [{ exerciseId: input.exerciseId, name: ex?.name ?? input.title, isLower: ex?.isLower ?? false, ...(km ? { note: `${km} km` } : {}), sets: [{ weightKg: 0, reps: minutes, rpe: EFFORTS.find((e) => e.id === input.effort)!.rpe, done: true, setType: "working", completedAt: input.now }] }],
    startedAt: input.now - minutes * 60_000,
    finishedAt: input.now,
    plannedSets: 1,
  };
}

/** The exercise a planned cardio day logs as, when it is done without the logger. */
export function cardioLogExercise(day: ProgrammeDay): string {
  const first = day.exercises[0]?.id ?? "";
  if (first.startsWith("sport-")) return first;
  if (/walk|hike/.test(first)) return "sport-walk";
  if (/swim/.test(first)) return "sport-swim";
  return RUNS.test(first) || /run/.test(first) ? "run-minutes" : /bike|ride/.test(first) ? "sport-ride" : "sport-class";
}

/** Whether a planned day is the member's own sport. */
export function isOwnDay(day: Pick<ProgrammeDay, "exercises">): boolean {
  return day.exercises.length > 0 && day.exercises.every((e) => e.id.startsWith("sport-"));
}
