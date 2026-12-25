// The Train tab, as pure rules: this week's sessions, the plan's reasoning and the workout history.
import { t, locale, translatedLabels, weekdayName } from "./i18n.ts";
import { weekSchedule, type ScheduledSession, type ScheduleStatus } from "./week-schedule.ts";
import { cardioActivityName, isCardioDay, isMinutesCardio } from "./cardio-entry.ts";
import { isOwnDay } from "./own-sessions.ts";
import { MONDAY_WEEK, weekPosition, weekWindow, type WeekSetting } from "./week-start.ts";
import { dayLabelToWeekday, weekdayNumber, type Programme, type ProgrammeDay, type WorkoutEntry } from "./programmes.ts";
import type { EquipmentType } from "./exercises.ts";
import { goalLabel, type ProfileGoalType } from "./goals.ts";
import { formatTonnage, type WeightUnit } from "./units.ts";
import { sessionLengthNote, sessionMinutesExact } from "./session-length.ts";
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
  return t("train:train.yourPlanStartsTomorrow", { count: gap, value: weekdayName(weekday) });
}

/**
 * The plan's sessions this week (Monday to Sunday, or Sunday to Saturday), on their days: done, today, upcoming or missed.
 * A session is done when a workout for it was finished this week, on any day. When one is done early, the rest of
 * the week moves forward (see week-schedule.ts). A plan begun mid-week shows only what is left, never “0 of 0 done”.
 */
export function trainWeek(prog: Pick<Programme, "id" | "days">, workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>, now = new Date(), startedAt: string | null | undefined, week: WeekSetting = MONDAY_WEEK): TrainWeek {
  // Sessions from before the plan began do not count against this week, and are not shown.
  const all = weekSchedule(prog, workouts, now, startedAt, week);
  const items = all.filter((i) => i.status !== "before");
  const done = items.filter((i) => i.status === "done").length;
  const total = items.length;
  // In the week a plan begins, the count is of what was left, so it says so beside the plan's full days a week. Only
  // when the plan began inside the week shown, as weekSchedule's firstLive works it out: a session left out by a
  // change of week start, months into a plan, is not the plan beginning.
  const firstWeek = beganThisWeek(startedAt, now, week) && items.length < all.length;
  if (total > 0 || prog.days.length === 0) return { items, done, total, label: total > 0 ? t(firstWeek ? "train:train.ofDoneSinceBegan" : "train:train.ofDone", { done, total }) : null, starts: null };
  const at = (label: string) => weekPosition(dayLabelToWeekday(label), week.weekStart);
  const first = [...prog.days].sort((a, b) => at(a.dayLabel) - at(b.dayLabel))[0]!;
  return { items, done, total, label: null, starts: { line: planStartsLine(now, dayLabelToWeekday(first.dayLabel), week), day: first } };
}

/** One line under a session in the week: "8 exercises · 58 min", or "Outdoor · 35 min" for cardio. */
export function weekItemDetail(day: ProgrammeDay): string {
  if (isOwnDay(day)) return t("train:train.yourSessionMin", { estMinutes: day.estMinutes });
  // A planned cardio session names what it is ("Brisk walk · 40 min"), as the plan already knows.
  if (isCardioDay(day)) {
    const activity = cardioActivityName(day);
    return activity ? t("train:train.activityMin", { activity, estMinutes: day.estMinutes }) : t("train:train.outdoorMin", { estMinutes: day.estMinutes });
  }
  const n = day.exercises.length;
  return [n ? t("train:train.exercise", { count: n }) : null, day.estMinutes > 0 ? t("train:train.min", { estMinutes: day.estMinutes }) : null].filter(Boolean).join(" · ");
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

export const MUSCLE_LABEL: Record<PlanMuscle, string> = translatedLabels(
  ["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings", "glutes", "calves", "core"],
  "train:train.muscles",
);

/**
 * The plan line: “4 days a week, about 57 min a session.” The figure is the strength sessions' average, the same one
 * the length note under it, Getting started and onboarding use (sessionLengthNote, sessionLengthLabel). On a plan that
 * also has runs, rides or walks it would sit beside a 30-minute run as if every session took about 57, so there it
 * says which sessions it means: “5 days a week, about 57 min a strength session.” A plan of strength sessions only
 * reads as before. Display only.
 */
export function planDaysLine(plan: Pick<Programme, "daysPerWeek" | "days">, avgMinutes: number | null = sessionMinutesExact(plan.days.filter((d) => !isCardioDay(d)))): string {
  const count = planDays(plan);
  if (!avgMinutes) return t("train:train.dayAWeekNone", { count });
  return plan.days.some((d) => isCardioDay(d)) ? t("train:train.dayAWeekAboutMinStrength", { count, avgMinutes }) : t("train:train.dayAWeekAboutMinA", { count, avgMinutes });
}

/** "Why this plan": the split and why, weekly sets per muscle, the training rules and the research behind them. */
export function planReasoning(plan: Pick<Programme, "name" | "daysPerWeek" | "deloadEvery" | "days" | "summary">, opts: { split?: Split | null; details?: PlanDetails | null; age: number; chosenMinutes?: number | null; band?: [number, number] | null }): PlanReasoning {
  const split = SPLITS.find((s) => s.id === opts.split) ?? null;
  const strength = plan.days.filter((d) => !isCardioDay(d));
  const computed = weightedSets(strength.flatMap((d) => d.exercises.map((e) => ({ id: e.id, sets: e.sets }))));
  const sets = { ...computed, ...(opts.details?.muscleSets ?? {}) };
  const avgMinutes = sessionMinutesExact(strength);
  const chosen = opts.chosenMinutes ? (opts.age > 0 && opts.age < 18 ? Math.min(60, opts.chosenMinutes) : opts.chosenMinutes) : null;
  const band = opts.band ?? opts.details?.targetBand ?? [opts.age < 18 ? 10 : 12, 24];
  const deload = plan.deloadEvery > 0 ? t("train:train.everyWeekIsADeload", { ordinal: ordinal(plan.deloadEvery) }) : null;
  return {
    splitName: split && split.id !== "auto" ? split.label : plan.name,
    splitWhy: split?.explanation ?? t("train:train.balancesYourAvailableDaysAnd"),
    // Counted from the sessions on the plan, as This week counts them (trainWeek), so “4 days a week” never sits
    // beside “2 of 5 done” when a cardio day was added to a 4-day plan, or a saved plan's day count is out of date.
    days: planDaysLine(plan, avgMinutes),
    lengthNote: sessionLengthNote(plan.days, chosen, plan.summary === "Lighter week: fewer sets, same weights", true),
    muscles: PLAN_MUSCLES.filter((m) => (sets[m] ?? 0) > 0).map((m) => ({ muscle: m, label: MUSCLE_LABEL[m], sets: Math.round((sets[m] ?? 0) * 10) / 10 })),
    targetBand: band,
    rules: [
      t("train:train.twoOrMoreDifferentExercises"),
      t("train:train.n20To24WorkingSets"),
      t("train:train.leave2RepsInReserve"),
      t("train:train.addRepsUntilEverySet"),
      t("train:train.rest2To3Minutes"),
      ...(deload ? [deload] : []),
    ],
    youth: opts.age > 0 && opts.age < 18 ? t("train:train.under182To3") : null,
    issues: opts.details?.issues ?? [],
    evidence: PLAN_EVIDENCE.map((e) => ({ ...e })),
    disclaimer: t("train:train.researchGuidesThePlanIt"),
  };
}

/** Whether the plan began inside the week shown (after its first day, as weekSchedule's firstLive), up to today. */
function beganThisWeek(startedAt: string | null | undefined, now: Date, week: WeekSetting): boolean {
  if (!startedAt) return false;
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const began = key(new Date(startedAt));
  const today = key(now);
  return began > weekWindow(today, week).first && began <= today;
}

/**
 * How many days a week the plan trains, counted as This week counts them: one for each session on it. The daysPerWeek
 * kept with a plan can be out of date. A plan with no sessions yet keeps its own number.
 */
export function planDays(plan: Pick<Programme, "daysPerWeek" | "days">): number {
  return plan.days.length > 0 ? plan.days.length : plan.daysPerWeek;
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
  return new Date(Date.UTC(yr, m - 1, d)).toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export type HistoryRow = { id: string; title: string; date: string; detail: string; volume: string | null; prs: string | null; autoFinished: boolean };

/**
 * Past workouts, newest first, with date, duration, volume and PRs in words. Volume is in the member's weight unit,
 * as the workout itself shows it (formatTonnage).
 */
export function historyRows(workouts: WorkoutEntry[], now = new Date(), unit: WeightUnit = "kg"): HistoryRow[] {
  return [...workouts]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .map((w) => ({
      id: w.id,
      title: w.title,
      date: workoutDateLabel(w.date, now),
      detail: [workoutDateLabel(w.date, now), t("train:train.min2", { durationMin: w.durationMin }), setsCountText(w)].filter(Boolean).join(" · "),
      volume: w.volumeKg > 0 ? formatTonnage(w.volumeKg, unit) : null,
      prs: w.prs.length === 1 ? t("train:train.n1Pr") : w.prs.length > 1 ? t("train:train.prs", { prs: w.prs.length }) : null,
      autoFinished: w.autoFinished === true,
    }));
}

/**
 * The sets a past workout counts, the same in History and on the workout's own page: done working sets, without warm-ups and without blocks of minutes (a walk, a class, a club run is time,
 * not sets). Shown only, never scored.
 */
export function countedSets(w: { exercises: ReadonlyArray<{ exerciseId: string; sets: ReadonlyArray<{ done?: boolean; setType?: string }> }> }): number {
  return w.exercises
    .filter((e) => !isMinutesCardio(e.exerciseId))
    .reduce((sum, e) => sum + e.sets.filter((s) => s.done && s.setType !== "warmup").length, 0);
}

/**
 * The finish screen’s Sets figure. Wording only: the credit (what Performance and XP go by) is passed in and never
 * changed here. Sets are counted as History and the workout’s page count them (countedSets: no warm-ups, no blocks
 * of minutes), out of the plan’s sets less its rounds of minutes: “1 of 15” with or without a walk added. With no
 * plan, just the count. Null (no Sets figure) when there are no sets at all, only minutes. A summary from an older
 * build, which does not know the plan’s rounds, keeps the plain count once a block is done.
 */
export function finishSetsValue(entry: Parameters<typeof countedSets>[0], credit: { done: number; planned: number | null; plannedBlocks?: number | undefined }): string | null {
  const hasBlocks = entry.exercises.some((e) => isMinutesCardio(e.exerciseId) && e.sets.some((s) => s.done && s.setType !== "warmup"));
  if (!hasBlocks && !credit.plannedBlocks) return credit.planned ? t("screens:logger.index.of", { sets: credit.done, planned: credit.planned }) : String(credit.done);
  const n = countedSets(entry);
  if (n <= 0) return null;
  const planned = credit.planned && credit.plannedBlocks !== undefined ? credit.planned - credit.plannedBlocks : 0;
  return planned > 0 ? t("screens:logger.index.of", { sets: n, planned }) : String(n);
}

/**
 * The toast after a plan is rebuilt from answers. A new goal also changes the food targets (they are worked out from
 * the goal), so it says so; anything else changes the plan only.
 */
export function planRebuiltToast(goalChanged: boolean): string {
  return goalChanged ? t("plan:rebuilt.planAndFoodTargets") : t("plan:rebuilt.plan");
}

/**
 * Plan answers' toast, in one line: what the plan is now, from what the rebuild returned (the goal it saved and the
 * plan's days a week), so the member sees what changed. A new goal also changes the food targets, so it says so.
 */
export function planRebuiltLine(x: { goal: ProfileGoalType; days: number; goalChanged: boolean }): string {
  const values = { goal: goalLabel(x.goal), count: x.days };
  return x.goalChanged ? t("train:planRebuilt.planAndFoodFor", values) : t("train:planRebuilt.planFor", values);
}

/** "12 sets", or nothing: a workout that is only minutes never reads "1 set". */
function setsCountText(w: WorkoutEntry): string | null {
  const n = countedSets(w);
  return n > 0 ? t("train:train.set", { count: n }) : null;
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
