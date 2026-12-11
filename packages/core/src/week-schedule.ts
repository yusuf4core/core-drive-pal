// This week's sessions on their days. A session counts as done when a workout for it was finished this week, on any
// day. When a session is done early, the sessions still ahead move forward into the free training days, in order,
// as long as no two sessions that train the same muscles land on back-to-back days. Pure.
import { isCardioDay } from "./cardio-entry.ts";
import { dayLabelToWeekday, weekdayNumber, type Programme, type ProgrammeDay, type WorkoutEntry } from "./programmes.ts";

export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** "before": the session fell this week but before the plan began, so it was never missed. */
export type ScheduleStatus = "done" | "today" | "upcoming" | "missed" | "before";

export type ScheduledSession = {
  day: ProgrammeDay;
  /** The weekday the plan gives it, 1 (Monday) to 7. */
  plannedWeekday: number;
  /** The weekday it is on now: the day it was done, or the day it moved to. */
  weekday: number;
  weekdayName: string;
  status: ScheduleStatus;
  /** Moved forward because a session was done early. */
  moved: boolean;
  workoutId: string | null;
};

type Focus = "upper" | "lower" | "full" | "cardio";

/** What a session mostly trains, for spacing: two sessions that share muscles need a day between them. */
export function sessionFocus(day: ProgrammeDay): Focus {
  if (isCardioDay(day)) return "cardio";
  const n = day.exercises.length;
  if (n === 0) return "full";
  const lower = day.exercises.filter((e) => e.isLower).length / n;
  return lower >= 2 / 3 ? "lower" : lower <= 1 / 3 ? "upper" : "full";
}

function clash(a: Focus, b: Focus): boolean {
  if (a === "cardio" || b === "cardio") return false;
  return a === b || a === "full" || b === "full";
}

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function weekStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (weekdayNumber(now) - 1));
}

function weekdayOf(date: string): number {
  const [y = 2000, m = 1, d = 1] = date.split("-").map(Number);
  return weekdayNumber(new Date(y, m - 1, d));
}

/** `startedAt` is when the plan began (an ISO time): sessions this week before that day are "before", not "missed". */
export function weekSchedule(prog: Pick<Programme, "id" | "days">, workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>, now = new Date(), startedAt: string | null | undefined): ScheduledSession[] {
  const today = weekdayNumber(now);
  const from = localKey(weekStart(now));
  const to = localKey(now);
  const started = startedAt ? localKey(new Date(startedAt)) : null;
  // The first weekday the plan was live this week: 1 when it began before this week.
  const firstLive = started && started > from && started <= to ? weekdayOf(started) : 1;
  const thisWeek = workouts.filter((w) => w.programmeId === prog.id && w.date >= from && w.date <= to);
  const doneToday = thisWeek.some((w) => w.date === to);

  const items = prog.days
    .map((day) => {
      const plannedWeekday = dayLabelToWeekday(day.dayLabel);
      const workout = thisWeek.find((w) => w.dayId === day.id) ?? null;
      return { day, plannedWeekday, workout, focus: sessionFocus(day) };
    })
    .sort((a, b) => a.plannedWeekday - b.plannedWeekday);

  const done = items.filter((i) => i.workout);
  const doneEarly = done.some((i) => weekdayOf(i.workout!.date) < i.plannedWeekday);
  const ahead = items.filter((i) => !i.workout && i.plannedWeekday >= today);
  const assigned = new Map<string, number>();

  if (doneEarly && ahead.length) {
    const slots = [...new Set(items.map((i) => i.plannedWeekday))].filter((d) => d > today || (d === today && !doneToday)).sort((a, b) => a - b);
    const taken: Array<{ weekday: number; focus: Focus }> = done.map((i) => ({ weekday: weekdayOf(i.workout!.date), focus: i.focus }));
    const used = new Set<number>(done.map((i) => weekdayOf(i.workout!.date)));
    for (const item of ahead) {
      const fits = (d: number) => !used.has(d) && taken.every((t) => Math.abs(t.weekday - d) >= 2 || !clash(t.focus, item.focus));
      const free = slots.filter((d) => d <= item.plannedWeekday);
      const pick = free.find(fits) ?? (used.has(item.plannedWeekday) ? (slots.find((d) => !used.has(d)) ?? item.plannedWeekday) : item.plannedWeekday);
      assigned.set(item.day.id, pick);
      used.add(pick);
      taken.push({ weekday: pick, focus: item.focus });
    }
  }

  return items
    .map((i): ScheduledSession => {
      const weekday = i.workout ? weekdayOf(i.workout.date) : (assigned.get(i.day.id) ?? i.plannedWeekday);
      const status: ScheduleStatus = i.workout ? "done" : weekday === today ? "today" : weekday > today ? "upcoming" : weekday < firstLive ? "before" : "missed";
      return {
        day: i.day,
        plannedWeekday: i.plannedWeekday,
        weekday,
        weekdayName: WEEKDAY_NAMES[weekday - 1] ?? "Monday",
        status,
        moved: !i.workout && weekday !== i.plannedWeekday,
        workoutId: i.workout?.id ?? null,
      };
    })
    .sort((a, b) => a.weekday - b.weekday || a.plannedWeekday - b.plannedWeekday);
}

/** The line under a session's title: "Today", "Planned for Saturday", "Done this week". */
export function sessionDayText(item: Pick<ScheduledSession, "status" | "weekdayName">): string {
  if (item.status === "done") return "Done this week";
  if (item.status === "today") return "Today";
  return `Planned for ${item.weekdayName}`;
}
