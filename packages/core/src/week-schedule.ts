// This week's sessions on their days, in the member's week (Monday to Sunday, or Sunday to Saturday). A session counts as done when a workout for it was finished this week, on any
// day. When a session is done early, the sessions still ahead move forward into the free training days, in order,
// as long as no two sessions that train the same muscles land on back-to-back days. Pure.
import { t as tx, weekdayName } from "./i18n.ts";
import { isCardioDay } from "./cardio-entry.ts";
import { weekdayOfDate } from "./goal-phases.ts";
import { dayLabelToWeekday, type Programme, type ProgrammeDay, type WorkoutEntry } from "./programmes.ts";
import { datePosition, MONDAY_WEEK, weekdayAtPosition, weekPosition, weekWindow, type WeekSetting } from "./week-start.ts";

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
  /** Its place in the member's week: 1 for the first day to 7 for the last, 0 for the Sunday just before it. */
  position: number;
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

/**
 * `startedAt` is when the plan began (an ISO time): sessions this week before that day are "before", not "missed".
 * `week` is the member's week start: the week runs Monday to Sunday or Sunday to Saturday, with every session on the
 * same weekday either way. A workout on the Sunday between the two kinds of week counts where the setting in force
 * that day put it (see week-start.ts).
 */
export function weekSchedule(
  prog: Pick<Programme, "id" | "days">,
  workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>,
  now = new Date(),
  startedAt: string | null | undefined,
  week: WeekSetting = MONDAY_WEEK,
): ScheduledSession[] {
  const start = week.weekStart;
  const to = localKey(now);
  const win = weekWindow(to, week);
  const at = (date: string) => datePosition(date, win);
  const planned = (label: string) => weekPosition(dayLabelToWeekday(label), start);
  const today = at(to);
  const started = startedAt ? localKey(new Date(startedAt)) : null;
  // The first day the plan was live this week: 1 when it began before this week. After a switch to a Sunday start,
  // this week's Sunday was still last week's last day, so its session is not due again.
  const firstLive = Math.max(started && started > win.first && started <= to ? at(started) : 1, at(win.countFrom));
  const thisWeek = workouts.filter((w) => w.programmeId === prog.id && w.date >= win.countFrom && w.date <= to);
  const doneToday = thisWeek.some((w) => w.date === to);

  const items = prog.days
    .map((day) => {
      const plannedAt = planned(day.dayLabel);
      const workout = thisWeek.find((w) => w.dayId === day.id) ?? null;
      return { day, plannedAt, workout, focus: sessionFocus(day) };
    })
    .sort((a, b) => a.plannedAt - b.plannedAt);

  const done = items.filter((i) => i.workout);
  const doneEarly = done.some((i) => at(i.workout!.date) < i.plannedAt);
  const ahead = items.filter((i) => !i.workout && i.plannedAt >= today);
  const assigned = new Map<string, number>();

  if (doneEarly && ahead.length) {
    const slots = [...new Set(items.map((i) => i.plannedAt))].filter((d) => d > today || (d === today && !doneToday)).sort((a, b) => a - b);
    const taken: Array<{ at: number; focus: Focus }> = done.map((i) => ({ at: at(i.workout!.date), focus: i.focus }));
    const used = new Set<number>(done.map((i) => at(i.workout!.date)));
    for (const item of ahead) {
      const fits = (d: number) => !used.has(d) && taken.every((t) => Math.abs(t.at - d) >= 2 || !clash(t.focus, item.focus));
      const free = slots.filter((d) => d <= item.plannedAt);
      const pick = free.find(fits) ?? (used.has(item.plannedAt) ? (slots.find((d) => !used.has(d)) ?? item.plannedAt) : item.plannedAt);
      assigned.set(item.day.id, pick);
      used.add(pick);
      taken.push({ at: pick, focus: item.focus });
    }
  }

  return items
    .map((i): ScheduledSession => {
      const position = i.workout ? at(i.workout.date) : (assigned.get(i.day.id) ?? i.plannedAt);
      const weekday = i.workout ? weekdayOfDate(i.workout.date) : weekdayAtPosition(position, start);
      const status: ScheduleStatus = i.workout ? "done" : position === today ? "today" : position > today ? "upcoming" : position < firstLive ? "before" : "missed";
      return {
        day: i.day,
        plannedWeekday: dayLabelToWeekday(i.day.dayLabel),
        weekday,
        weekdayName: weekdayName(weekday),
        position,
        status,
        moved: !i.workout && position !== i.plannedAt,
        workoutId: i.workout?.id ?? null,
      };
    })
    .sort((a, b) => a.position - b.position || weekPosition(a.plannedWeekday, start) - weekPosition(b.plannedWeekday, start));
}

/** The line under a session's title: "Today", "Planned for Saturday", "Done this week". */
export function sessionDayText(item: Pick<ScheduledSession, "status" | "weekdayName">): string {
  if (item.status === "done") return tx("plan:weekSchedule.doneThisWeek");
  if (item.status === "today") return tx("plan:weekSchedule.today");
  return tx("plan:weekSchedule.plannedFor", { weekdayName: item.weekdayName });
}
