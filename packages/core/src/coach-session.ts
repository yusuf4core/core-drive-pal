// The session a coach push names: exactly the one Today and Train show as today's. Both read weekSchedule
// (week-schedule.ts), so a push can never say “Your 45-minute session is ready” on a day Today calls a rest day, or
// open a session Train shows as missed.
//
// The database works this out for itself (private.coach_week_session, which coach_push_facts calls), and
// packages/api/tests/coach-push.ts runs both over a grid of plans, workouts, week starts and dates and needs every
// answer to match. Pure.
import type { Programme, WorkoutEntry } from "./programmes.ts";
import { weekSchedule } from "./week-schedule.ts";
import type { WeekSetting } from "./week-start.ts";

export type CoachSession = { dayId: string; minutes: number };

/**
 * Today's session on the member's local date (YYYY-MM-DD), or null: the first of the week's sessions whose status is
 * "today", after sessions move forward for one done early. Null on a rest day, once today's session is done, and once
 * the week's sessions are all done. `workouts` are the member's finished workouts, newest first, as Today reads them.
 */
export function coachTodaySession(
  prog: Pick<Programme, "id" | "days">,
  workouts: ReadonlyArray<Pick<WorkoutEntry, "programmeId" | "dayId" | "date">>,
  date: string,
  week: WeekSetting,
): CoachSession | null {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  // Noon on that date wherever this runs: weekSchedule reads the date from the clock's own calendar.
  const now = new Date(y, m - 1, d, 12);
  const item = weekSchedule(prog, workouts.map((w, i) => ({ id: `w${i}`, ...w })), now, null, week).find((i) => i.status === "today");
  return item ? { dayId: item.day.id, minutes: item.day.estMinutes } : null;
}
