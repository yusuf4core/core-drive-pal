// The member's week: Monday to Sunday, or Sunday to Saturday (Settings > Units and formats > Week starts on). Pure.
//
// Plans keep their sessions on the same weekdays whichever day the week starts on: only the order of the days and
// where the week begins change. Leagues are not affected: they always close on Monday at 00:00 UK time.
//
// Each week is named by its Monday. A Monday week is named by its own Monday; a Sunday week by the Monday after its
// Sunday. So the two kinds of week overlap on six days and differ only on one Sunday. A workout on that Sunday
// belongs to the week the setting in force that day said, which is how a switch mid-week neither drops a session
// done on that Sunday nor counts last week's one again.
import { addDays, mondayOf } from "./goal-phases.ts";
import type { WeekStart } from "./units.ts";

export type { WeekStart } from "./units.ts";

/** The setting, and the day it last changed (YYYY-MM-DD) when it has. Before that day the other start applied. */
export type WeekSetting = { weekStart: WeekStart; weekStartSince?: string | null | undefined };

export const MONDAY_WEEK: WeekSetting = { weekStart: "monday" };

const other = (s: WeekStart): WeekStart => (s === "sunday" ? "monday" : "sunday");

/** The start the member had on a date. */
export function startInForce(date: string, setting: WeekSetting): WeekStart {
  return setting.weekStartSince && date < setting.weekStartSince ? other(setting.weekStart) : setting.weekStart;
}

/** The Monday that names the week a date is in. */
export function weekKey(date: string, start: WeekStart): string {
  return mondayOf(start === "sunday" ? addDays(date, 1) : date);
}

export type WeekWindow = {
  /** The Monday that names this week. */
  key: string;
  /** The week's first and last day under the setting now. */
  first: string;
  last: string;
  /**
   * The first day whose workouts count this week: `first`, or the day before it or after it when that Sunday fell
   * under the other setting (a switch this week).
   */
  countFrom: string;
};

/** This week for a member, from today's date (YYYY-MM-DD). */
export function weekWindow(today: string, setting: WeekSetting = MONDAY_WEEK): WeekWindow {
  const key = weekKey(today, setting.weekStart);
  const first = setting.weekStart === "sunday" ? addDays(key, -1) : key;
  const sunday = addDays(key, -1);
  const countFrom = startInForce(sunday, setting) === "sunday" ? sunday : key;
  return { key, first, last: addDays(first, 6), countFrom };
}

/** Where a weekday (1 Monday to 7 Sunday) falls in the member's week: 1 is the first day, 7 the last. */
export function weekPosition(weekday: number, start: WeekStart): number {
  return start === "sunday" ? (weekday % 7) + 1 : weekday;
}

/** The weekday (1 Monday to 7 Sunday) at a position in the member's week. */
export function weekdayAtPosition(position: number, start: WeekStart): number {
  return start === "sunday" ? ((position + 5) % 7) + 1 : position;
}

/** Days from the week's first day to a date, plus one: 1 for the first day, 0 for the Sunday before it. */
export function datePosition(date: string, window: Pick<WeekWindow, "first">): number {
  return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${window.first}T12:00:00Z`)) / 864e5) + 1;
}

/** The setting after a change on `today`: the day is kept only when the start really changes. */
export function changeWeekStart(current: WeekSetting, next: WeekStart, today: string): WeekSetting {
  if (next === current.weekStart) return current;
  return { weekStart: next, weekStartSince: today };
}

/** Items in the member's week order, by their weekday (1 Monday to 7 Sunday). Stable for items on the same day. */
export function inWeekOrder<T>(items: readonly T[], weekdayOf: (item: T) => number, start: WeekStart): T[] {
  return items
    .map((item, i) => ({ item, i, at: weekPosition(weekdayOf(item), start) }))
    .sort((a, b) => a.at - b.at || a.i - b.i)
    .map((x) => x.item);
}

/** The seven weekdays (1 Monday to 7 Sunday) in the member's week order. */
export const weekdaysInOrder = (start: WeekStart): number[] => inWeekOrder([1, 2, 3, 4, 5, 6, 7], (d) => d, start);
