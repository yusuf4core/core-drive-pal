// The Train tab, as pure rules: this week's sessions, the plan's reasoning and the workout history.
import { weekSchedule, type ScheduledSession, type ScheduleStatus } from "./week-schedule.ts";
import { isCardioDay } from "./cardio-entry.ts";
import { isOwnDay } from "./own-sessions.ts";
import { MONDAY_WEEK, weekPosition, type WeekSetting } from "./week-start.ts";
import { dayLabelToWeekday, weekdayNumber, type Programme, type ProgrammeDay, type WorkoutEntry } from "./programmes.ts";
import type { EquipmentType } from "./exercises.ts";
import { fmtInt } from "./simple.ts";
import { averageSessionMinutes, sessionLengthNote } from "./session-length.ts";
import { PLAN_EVIDENCE, PLAN_MUSCLES, SPLITS, weightedSets, type PlanMuscle, type Split } from "./training-plan.ts";

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type WeekStatus = ScheduleStatus;
export type WeekItem = ScheduledSession;
export type TrainWeek = {
  /** This week's sessions from the day the plan began: ones before it are left out, not shown as missed. */
  items: WeekItem[];
  done: number;
  total: number;
  /** “2 of 4 done”, or null when the plan has nothing this week yet. */
  label: string | null;
  /** When the plan began after this week's last session: “Your plan starts tomorrow”, and that first session. */
  starts: { line: string; day: ProgrammeDay } | null;
};

const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** “Your plan starts tomorrow”, or on a weekday, for a first session on `weekday` (1 Monday to 7 Sunday) next week. */
export function planStartsLine(now: Date, weekday: number, week: WeekSetting = MONDAY_WEEK): string {
  const gap = 7 - weekPosition(weekdayNumber(now), week.weekStart) + weekPosition(weekday, week.weekStart);
  return gap === 1 ? "Your plan starts tomorrow" : `Your plan starts on ${WEEKDAY_NAMES[weekday - 1]}`;
}

/**
 * The plan's sessions this week (Monday to Sunday, or Sunday to Saturday), on their days: done, today, upcoming or missed.
 * A session is done when a workout for it was finished this week, on any day. When one is done early, the rest of
 * the week moves forward (see week-schedule.ts). A plan begun mid-week shows only what is left, never “0 of 0 done”.
 */
export function trainWeek(prog: Pick<Programme, "id" | "days">, workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>, now = new Date(), startedAt: string | null | undefined, week: WeekSetting = MONDAY_WEEK): TrainWeek {
  // Sessions from before the plan began do not count against this week, and are not shown.
  const items = weekSchedule(prog, workouts, now, startedAt, week).filter((i) => i.status !== "before");
  const done = items.filter((i) => i.status === "done").length;
  const total = items.length;
  if (total > 0 || prog.days.length === 0) return { items, done, total, label: total > 0 ? `${done} of ${total} done` : null, starts: null };
  const at = (label: string) => weekPosition(dayLabelToWeekday(label), week.weekStart);
  const first = [...prog.days].sort((a, b) => at(a.dayLabel) - at(b.dayLabel))[0]!;
  return { items, done, total, label: null, starts: { line: planStartsLine(now, dayLabelToWeekday(first.dayLabel), week), day: first } };
}

/** One line under a session in the week: "8 exercises · 58 min", or "Outdoor · 35 min" for cardio. */
export function weekItemDetail(day: ProgrammeDay): string {
  if (isOwnDay(day)) return `Your session · ${day.estMinutes} min`;
  if (isCardioDay(day)) return `Outdoor · ${day.estMinutes} min`;
  const n = day.exercises.length;
  return [n ? `${n} ${n === 1 ? "exercise" : "exercises"}` : null, day.estMinutes > 0 ? `${day.estMinutes} min` : null].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------- Why this plan

export type PlanDetails = { muscleSets?: Partial<Record<PlanMuscle, number>>; targetBand?: [number, number]; issues?: string[]; age?: number };

export type PlanReasoning = {
  /** Sessions well under the chosen length, and why. Null otherwise. */
  lengthNote: string | null;
  splitName: string;
  splitWhy: string;
  days: string;
  /** Weekly hard sets per muscle, in plan order, with the target band. */
  muscles: Array<{ muscle: PlanMuscle; label: string; sets: number }>;
  targetBand: [number, number];
  rules: string[];
  youth: string | null;
  issues: string[];
  evidence: Array<{ title: string; text: string; url: string }>;
  disclaimer: string;
};

export const MUSCLE_LABEL: Record<PlanMuscle, string> = {
  chest: "Chest", back: "Back", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps",
  quads: "Quads", hamstrings: "Hamstrings", glutes: "Glutes", calves: "Calves", core: "Abs",
};

/** "Why this plan": the split and why, weekly sets per muscle, the training rules and the research behind them. */
export function planReasoning(plan: Pick<Programme, "name" | "daysPerWeek" | "deloadEvery" | "days" | "summary">, opts: { split?: Split | null; details?: PlanDetails | null; age: number; chosenMinutes?: number | null; band?: [number, number] | null }): PlanReasoning {
  const split = SPLITS.find((s) => s.id === opts.split) ?? null;
  const strength = plan.days.filter((d) => !isCardioDay(d));
  const computed = weightedSets(strength.flatMap((d) => d.exercises.map((e) => ({ id: e.id, sets: e.sets }))));
  const sets = { ...computed, ...(opts.details?.muscleSets ?? {}) };
  const avgMinutes = averageSessionMinutes(strength);
  const chosen = opts.chosenMinutes ? (opts.age > 0 && opts.age < 18 ? Math.min(60, opts.chosenMinutes) : opts.chosenMinutes) : null;
  const band = opts.band ?? opts.details?.targetBand ?? [opts.age < 18 ? 10 : 12, 24];
  const deload = plan.deloadEvery > 0 ? `Every ${ordinal(plan.deloadEvery)} week is a deload: lighter weights, same reps.` : null;
  return {
    splitName: split && split.id !== "auto" ? split.label : plan.name,
    splitWhy: split?.explanation ?? "Balances your available days and recovery.",
    days: `${plan.daysPerWeek} ${plan.daysPerWeek === 1 ? "day" : "days"} a week${avgMinutes ? `, about ${avgMinutes} min a session` : ""}.`,
    lengthNote: sessionLengthNote(plan.days, chosen, plan.summary === "Lighter week: fewer sets, same weights"),
    muscles: PLAN_MUSCLES.filter((m) => (sets[m] ?? 0) > 0).map((m) => ({ muscle: m, label: MUSCLE_LABEL[m], sets: Math.round((sets[m] ?? 0) * 10) / 10 })),
    targetBand: band,
    rules: [
      "Two or more different exercises a week for chest, back, shoulders, quads, hamstrings and glutes. One a session for biceps, triceps, calves and abs.",
      "20 to 24 working sets a session, 8 exercises at most, heavy compounds first. Mostly 5 to 12 reps.",
      "Leave 2 reps in reserve on compounds and 1 on isolation work.",
      "Add reps until every set reaches the top of its range, then add the smallest load and go back to the bottom.",
      "Rest 2 to 3 minutes on compounds and 1 to 2 on isolation.",
      ...(deload ? [deload] : []),
    ],
    youth: opts.age > 0 && opts.age < 18 ? "Under 18: 2 to 3 reps left in reserve, supervised technique, no max-out records, and 60 minutes at most." : null,
    issues: opts.details?.issues ?? [],
    evidence: PLAN_EVIDENCE.map((e) => ({ ...e })),
    disclaimer: "Research guides the plan. It does not guarantee an individual result. Guidance, not medical advice.",
  };
}

/** 1st, 2nd, 3rd, 4th, 11th, 22nd. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}

// ---------------------------------------------------------------- History

/** "Today", "Yesterday", "Mon 7 Dec". */
export function workoutDateLabel(date: string, now = new Date()): string {
  const today = localKey(now);
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date === today) return "Today";
  if (date === localKey(y)) return "Yesterday";
  const [yr = 1970, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(yr, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export type HistoryRow = { id: string; title: string; date: string; detail: string; volume: string | null; prs: string | null; autoFinished: boolean };

/** Past workouts, newest first, with date, duration, volume and PRs in words. */
export function historyRows(workouts: WorkoutEntry[], now = new Date()): HistoryRow[] {
  return [...workouts]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .map((w) => ({
      id: w.id,
      title: w.title,
      date: workoutDateLabel(w.date, now),
      detail: [workoutDateLabel(w.date, now), `${w.durationMin} min`, setsCountText(w)].filter(Boolean).join(" · "),
      volume: w.volumeKg > 0 ? `${fmtInt(w.volumeKg)} kg` : null,
      prs: w.prs.length === 1 ? "1 PR" : w.prs.length > 1 ? `${w.prs.length} PRs` : null,
      autoFinished: w.autoFinished === true,
    }));
}

function setsCountText(w: WorkoutEntry): string | null {
  const n = w.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.done && s.setType !== "warmup").length, 0);
  return n > 0 ? `${n} ${n === 1 ? "set" : "sets"}` : null;
}

// ---------------------------------------------------------------- Plan facts

/** Equipment the member has, from the plan's equipment choice. Unknown means a full gym. */
export function equipmentForPreference(pref: string | null | undefined): EquipmentType[] {
  if (pref === "bodyweight") return ["bodyweight", "band"];
  if (pref === "dumbbells") return ["dumbbell", "kettlebell", "bodyweight", "band"];
  return ["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "band"];
}

/**
 * The plan's week number: week 1 is the calendar week (Monday to Sunday) the plan started in. Always from Monday,
 * whatever the member's week start: it is saved with each workout and drives the plan's progression.
 */
export function planWeek(createdAt: string | number, now = new Date()): number {
  const start = new Date(typeof createdAt === "number" ? createdAt : Date.parse(createdAt));
  if (Number.isNaN(start.getTime())) return 1;
  const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (weekdayNumber(d) - 1));
  const weeks = Math.round((monday(now).getTime() - monday(start).getTime()) / (7 * 86_400_000));
  return Math.max(1, weeks + 1);
}
