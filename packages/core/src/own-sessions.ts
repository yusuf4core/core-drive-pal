// A member's own sport sessions: a boxing class, a club run. Logged as a finished workout, so XP, streaks and the
// plan all count it. It stands in for a matching session in this week's plan when there is one. Pure.
import { t } from "./i18n.ts";
import { MONDAY_WEEK, weekPosition, type WeekSetting } from "./week-start.ts";
import { exerciseById } from "./exercises.ts";
import type { Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { isCardioDay } from "./cardio-entry.ts";
import { weekSchedule } from "./week-schedule.ts";

export const OWN_KINDS = [
  { id: "boxing", get label() { return t("plan:ownSessions.boxingClass"); }, exerciseId: "sport-boxing" },
  { id: "run", get label() { return t("plan:ownSessions.clubRun"); }, exerciseId: "sport-run" },
  { id: "class", get label() { return t("plan:ownSessions.fitnessClass"); }, exerciseId: "sport-class" },
  { id: "ride", get label() { return t("plan:ownSessions.ride"); }, exerciseId: "sport-ride" },
  { id: "swim", get label() { return t("plan:ownSessions.swim"); }, exerciseId: "sport-swim" },
  { id: "team", get label() { return t("plan:ownSessions.teamSport"); }, exerciseId: "sport-team" },
  { id: "other", get label() { return t("plan:ownSessions.somethingElse"); }, exerciseId: "sport-other" },
] as const;
export type OwnKind = (typeof OWN_KINDS)[number]["id"];

export const OWN_MINUTES: readonly [number, number] = [5, 300];
export const EFFORTS = [
  { id: "easy", get label() { return t("plan:ownSessions.easy"); }, rpe: 4 },
  { id: "steady", get label() { return t("plan:ownSessions.steady"); }, rpe: 6 },
  { id: "hard", get label() { return t("plan:ownSessions.hard"); }, rpe: 8 },
  { id: "max", get label() { return t("plan:ownSessions.allOut"); }, rpe: 10 },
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
  if (day) return t("plan:ownSessions.countsAsInYourPlan", { title: day.title });
  return prog ? t("plan:ownSessions.anExtraSessionItStill") : t("plan:ownSessions.itCountsTowardsYourTraining");
}

/**
 * The minutes a timer hands to Log a session, as they will be saved: ownSessionEntry never saves under 5 or over 300,
 * so the sheet starts on that, and `raised` says the timer counted less than the shortest session logged. Nothing
 * saved or scored changes: the member sees the number before saving instead of after.
 */
export function timedSessionMinutes(raw: unknown): { minutes: number; timed: number; raised: boolean } | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  const timed = Math.max(1, Math.round(n));
  const minutes = Math.min(OWN_MINUTES[1], Math.max(OWN_MINUTES[0], timed));
  return { minutes, timed, raised: timed < OWN_MINUTES[0] };
}

export function ownMinutesError(minutes: number): string | null {
  if (!Number.isFinite(minutes) || minutes < OWN_MINUTES[0]) return t("plan:ownSessions.atLeastMinutes", { value: OWN_MINUTES[0] });
  return minutes > OWN_MINUTES[1] ? t("plan:ownSessions.minutesAtMost", { value: OWN_MINUTES[1] }) : null;
}

export type OwnSessionInput = {
  id: string;
  /** What it was: an own kind, or the plan's cardio session. */
  exerciseId: string;
  title: string;
  /** The name on the session’s one exercise, when the screen that filled it in gave one (the intervals timer). */
  exerciseName?: string | null;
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
    exercises: [{ exerciseId: input.exerciseId, name: input.exerciseName || (ex?.name ?? input.title), isLower: ex?.isLower ?? false, ...(km ? { note: t("plan:ownSessions.km", { km }) } : {}), sets: [{ weightKg: 0, reps: minutes, rpe: EFFORTS.find((e) => e.id === input.effort)!.rpe, done: true, setType: "working", completedAt: input.now }] }],
    startedAt: input.now - minutes * 60_000,
    finishedAt: input.now,
    plannedSets: 1,
  };
}

/**
 * The effort a logged session starts at: the plan's own for a planned session (its hardest part, so a brick or an
 * interval day reads as planned), Steady otherwise. The member can still change it before saving.
 */
export function plannedEffort(day: Pick<ProgrammeDay, "exercises"> | null | undefined): Effort {
  const rpes = (day?.exercises ?? []).map((e) => e.targetRpe).filter((r): r is number => typeof r === "number" && Number.isFinite(r));
  if (!rpes.length) return "steady";
  const top = Math.max(...rpes);
  // The nearest of Easy 4, Steady 6, Hard 8 and All out 10; a tie goes to the easier word.
  let best: (typeof EFFORTS)[number] = EFFORTS[0];
  for (const e of EFFORTS) if (Math.abs(e.rpe - top) < Math.abs(best.rpe - top)) best = e;
  return best.id;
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

export type SessionPrefill = { kind: OwnKind | null; effort: Effort | null; title: string | null; fromIntervals: boolean };

/** Titles another screen may ask for, by key. The words come from the language files, never from the link. */
const PREFILL_TITLES: Readonly<Record<string, () => string>> = { intervals: () => t("intervals:setup.logTitle") };

/**
 * What another screen may fill in on Log a session, from its route parameters: the kind, the effort and a title key
 * (the intervals timer sends “other”, “hard” and “intervals”). Anything missing or unknown is null, so the sheet
 * starts as it always has, and no text from a link ever becomes a title. The title is used only while the kind it
 * came with is still picked. `from: "intervals"` marks the intervals timer (planned day or not), so the sheet shows
 * the minutes as they will be saved and the toast says them.
 */
export function sessionPrefill(p: { kind?: unknown; effort?: unknown; title?: unknown; from?: unknown }): SessionPrefill {
  const kind = OWN_KINDS.find((k) => k.id === p.kind)?.id ?? null;
  const effort = EFFORTS.find((e) => e.id === p.effort)?.id ?? null;
  const title = typeof p.title === "string" && Object.prototype.hasOwnProperty.call(PREFILL_TITLES, p.title) ? PREFILL_TITLES[p.title]!() : null;
  return { kind, effort, title: kind ? title : null, fromIntervals: p.from === "intervals" };
}
