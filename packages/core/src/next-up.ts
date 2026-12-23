// The Next up card on Today: which planned session comes next, and when. Pure.
// Same order as getWeekSchedule: today if not done, then the next undone day this week, then a missed day.
// A session counts as done when a workout for that day was logged this week (Monday to Sunday, or Sunday to Saturday).
import { t } from "./i18n.ts";
import { cardioActivityBesideTitle, isCardioDay } from "./cardio-entry.ts";
import { exerciseById } from "./exercises.ts";
import { dayLabelToWeekday, weekdayNumber, type Programme, type ProgrammeDay, type WorkoutEntry } from "./programmes.ts";
import { cardioPlanForDay } from "./tracking.ts";
import { weekSchedule } from "./week-schedule.ts";
import { addDays } from "./goal-phases.ts";
import { MONDAY_WEEK, weekPosition, weekWindow, type WeekSetting } from "./week-start.ts";

export type NextUpWhen = "Today" | "Tomorrow" | "Catch up" | "Next week" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
const WHEN_KEYS: Record<NextUpWhen, string> = {
  Today: "today", Tomorrow: "tomorrow", "Catch up": "catchUp", "Next week": "nextWeek", Monday: "monday", Tuesday: "tuesday",
  Wednesday: "wednesday", Thursday: "thursday", Friday: "friday", Saturday: "saturday", Sunday: "sunday",
};
/** When the next session is, in words: the codes above are never shown as they are. */
export function nextUpWhenLabel(when: NextUpWhen): string {
  return t(`plan:nextUp.when.${WHEN_KEYS[when]}`);
}

export type NextUp = {
  day: ProgrammeDay;
  when: NextUpWhen;
  isToday: boolean;
  doneThisWeek: number;
  sessionsThisWeek: number;
  todayDone: boolean;
  /**
   * The active plan began part way through this week (a new member, or a rebuilt plan), so this week holds fewer
   * sessions than the plan’s days.
   */
  firstWeek?: true;
  /** With firstWeek: the week's first day, YYYY-MM-DD, to tell a member who joined this week from a rebuilt plan. */
  weekFrom?: string;
};

const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * The days to load workouts for this week, as YYYY-MM-DD: from the Sunday before the week's Monday (a Sunday week
 * starts then, and after a switch it may still count), to the week's last day.
 */
export function weekRange(now: Date, week: WeekSetting = MONDAY_WEEK): { from: string; to: string } {
  const w = weekWindow(localKey(now), week);
  return { from: addDays(w.key, -1), to: w.last };
}

/** `startedAt` is when the plan began, as in weekSchedule. Every caller passes it, so this always agrees with the week view. */
export function nextUpSession(prog: Programme, workouts: Array<Pick<WorkoutEntry, "programmeId" | "dayId" | "date"> & { id?: string }>, now = new Date(), startedAt: string | null | undefined, week: WeekSetting = MONDAY_WEEK): NextUp | null {
  if (prog.days.length === 0) return null;
  const today = weekPosition(weekdayNumber(now), week.weekStart);
  // Sessions on their days this week, moved forward when one was done early.
  const items = weekSchedule(prog, workouts.map((w, i) => ({ id: w.id ?? `w${i}`, ...w })), now, startedAt, week);
  const doneThisWeek = items.filter((i) => i.status === "done").length;
  const todayDone = items.some((i) => i.status === "done" && i.position === today);
  const firstWeek = items.some((i) => i.status === "before");
  const base = { doneThisWeek, sessionsThisWeek: items.filter((i) => i.status !== "before").length, todayDone, ...(firstWeek ? { firstWeek: true as const, weekFrom: weekWindow(localKey(now), week).first } : {}) };

  const upcoming = items.find((i) => i.status !== "done" && i.position >= today);
  if (upcoming) {
    const gap = upcoming.position - today;
    const when: NextUpWhen = gap === 0 ? "Today" : gap === 1 ? "Tomorrow" : WEEKDAY_NAMES[upcoming.weekday - 1]!;
    return { day: upcoming.day, when, isToday: gap === 0, ...base };
  }
  // Only "missed" sessions: one from before the plan began ("before") was never there to catch up on.
  const missed = items.find((i) => i.status === "missed");
  if (missed) return { day: missed.day, when: "Catch up", isToday: false, ...base };
  const at = (i: (typeof items)[number]) => weekPosition(i.plannedWeekday, week.weekStart);
  const first = [...items].sort((a, b) => at(a) - at(b))[0]!;
  // A plan begun after this week's last session starts next week: tomorrow, when today is the week's last day.
  const when: NextUpWhen = base.sessionsThisWeek === 0 && today === 7 && at(first) === 1 ? "Tomorrow" : "Next week";
  return { day: first.day, when, isToday: false, ...base };
}

/**
 * The line under Next up: the week so far, or when the plan starts, never “0 of 0 done”. In a plan’s first, part
 * week it says the count runs from the plan’s start, so “0 of 2” never reads as a mistake against a 3-day plan. True
 * for a new member and for a long-standing one whose plan was rebuilt mid-week.
 */
/**
 * The plan line under Next up. `joinedOn` is the day the account was made (YYYY-MM-DD): only a member who joined this
 * week is told their plan started part way through it. A long-standing member whose plan was rebuilt mid-week, or one
 * whose join day is not known yet, sees the plain count.
 */
export function nextUpLine(next: Pick<NextUp, "doneThisWeek" | "sessionsThisWeek" | "when" | "firstWeek" | "weekFrom">, planName: string, joinedOn?: string | null): string {
  const newThisWeek = !!next.firstWeek && !!next.weekFrom && !!joinedOn && /^\d{4}-\d{2}-\d{2}$/.test(joinedOn) && joinedOn >= next.weekFrom;
  if (next.sessionsThisWeek > 0 && newThisWeek) return t("plan:nextUp.ofDoneFirstWeek", { planName, doneThisWeek: next.doneThisWeek, sessionsThisWeek: next.sessionsThisWeek });
  if (next.sessionsThisWeek > 0) return t("plan:nextUp.ofDoneThisWeek", { planName, doneThisWeek: next.doneThisWeek, sessionsThisWeek: next.sessionsThisWeek });
  return (next.when === "Tomorrow" ? t("plan:nextUp.yourPlanStartsTomorrow", { planName }) : t("plan:nextUp.yourPlanStartsNextWeek", { planName }));
}

export type LogWorkoutTile = { kind: "resume" | "today" | "next" | "catch-up" | "empty" | "train"; dayId: string | null; title: string; detail: string };

/**
 * The Start workout tile in + Log: says what a tap will do. A workout running is resumed; today’s planned session
 * is opened; on a rest day the next planned session is offered by name; with nothing planned (or today already done)
 * it starts an empty workout. Until the plan and the week have loaded (`ready`), it opens Train, as before: it never
 * starts an empty workout in place of today’s session.
 */
export function logWorkoutTile(next: Pick<NextUp, "day" | "when" | "isToday" | "todayDone"> | null, live: { title: string } | null, ready: boolean): LogWorkoutTile {
  if (live) return { kind: "resume", dayId: null, title: t("plan:nextUp.logTile.resume"), detail: live.title };
  const start = t("plan:nextUp.logTile.start");
  if (!ready) return { kind: "train", dayId: null, title: start, detail: t("plan:nextUp.logTile.loading") };
  if (!next || next.todayDone) return { kind: "empty", dayId: null, title: start, detail: t("plan:nextUp.logTile.empty") };
  if (next.isToday) return { kind: "today", dayId: next.day.id, title: start, detail: t("plan:nextUp.logTile.today", { title: next.day.title }) };
  if (next.when === "Catch up") return { kind: "catch-up", dayId: next.day.id, title: start, detail: t("plan:nextUp.logTile.catchUp", { title: next.day.title }) };
  return { kind: "next", dayId: next.day.id, title: start, detail: t("plan:nextUp.logTile.next", { title: next.day.title }) };
}

export type SessionSummary = { kind: "cardio" | "strength"; title: string; detail: string };

const DISTANCE_IN_TITLE = /\s*\b\d+(?:[.,]\d+)?\s*(?:km|k|mi|miles?|m)\b/gi;
const TIME_IN_TITLE = /\s*\b\d+\s*(?:-\s*)?(?:min|mins|minutes?|h|hr|hrs|hours?)\b/gi;

/** Drops a distance or time from a session name when the detail line already shows it. */
function titleWithout(title: string, { distance, time }: { distance: boolean; time: boolean }): string {
  let out = title;
  if (distance) out = out.replace(DISTANCE_IN_TITLE, "");
  if (time) out = out.replace(TIME_IN_TITLE, "");
  out = out.replace(/\(\s*[,·:/-]*\s*\)/g, "").replace(/\s*[,·:(-]\s*$/, "").replace(/\s{2,}/g, " ").trim();
  return out.length > 0 ? out : title;
}

/** One line under the session name: distance and time for cardio, exercises and time for lifting. */
export function sessionSummary(day: ProgrammeDay): SessionSummary {
  if (isCardioDay(day)) {
    // Event plans set the work in their exercises, so the minutes are what there is to say.
    if (day.exercises.some((e) => exerciseById(e.id)?.event)) {
      // The plan's own cardio ("Brisk walk") is named before its minutes, unless the title already says it.
      const named = cardioActivityBesideTitle(day);
      const detail = day.estMinutes > 0 ? (named ? t("plan:nextUp.activityAboutMinOnly", { activity: named, estMinutes: day.estMinutes }) : t("plan:nextUp.aboutMin", { estMinutes: day.estMinutes })) : named;
      return { kind: "cardio", title: day.title, detail };
    }
    const km = cardioPlanForDay(day).targetDistanceKm;
    const distance = t("plan:nextUp.km", { value: Number.isInteger(km) ? km : km.toFixed(1) });
    const title = titleWithout(day.title, { distance: true, time: day.estMinutes > 0 });
    // The activity comes first, unless the title already says it ("Easy run").
    const activity = cardioActivityBesideTitle({ exercises: day.exercises, title });
    if (activity) return { kind: "cardio", title, detail: day.estMinutes > 0 ? t("plan:nextUp.activityAboutMin", { activity, distance, estMinutes: day.estMinutes }) : t("plan:nextUp.activityKm", { activity, distance }) };
    return { kind: "cardio", title, detail: day.estMinutes > 0 ? t("plan:nextUp.aboutMin2", { distance, estMinutes: day.estMinutes }) : distance };
  }
  const n = day.exercises.length;
  const parts = [n > 0 ? t("plan:nextUp.exercise", { count: n }) : null, day.estMinutes > 0 ? t("plan:nextUp.min", { estMinutes: day.estMinutes }) : null].filter(Boolean);
  return { kind: "strength", title: titleWithout(day.title, { distance: false, time: day.estMinutes > 0 }), detail: parts.join(" · ") };
}

/**
 * Whether today holds a session: the plan's day, or one the week moved forward to after a session done early.
 * Without workouts it reads the plan alone.
 */
export function isTrainingDay(prog: Pick<Programme, "id" | "days"> | Pick<Programme, "days">, now = new Date(), workouts: Array<Pick<WorkoutEntry, "programmeId" | "dayId" | "date"> & { id?: string }> = [], week: WeekSetting = MONDAY_WEEK): boolean {
  const today = weekdayNumber(now);
  if (!workouts.length || !("id" in prog)) return prog.days.some((day) => dayLabelToWeekday(day.dayLabel) === today);
  const at = weekPosition(today, week.weekStart);
  return weekSchedule(prog, workouts.map((w, i) => ({ id: w.id ?? `w${i}`, ...w })), now, null, week).some((i) => i.position === at);
}
