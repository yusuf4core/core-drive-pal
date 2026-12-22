// Fuel on an earlier day (a proposal behind FEATURES.fuelPastDay in the app): which days can be seen, which can be
// changed, how a day is named, and which day a log sheet writes to. Pure: apps/mobile/src/app/(tabs)/fuel/index.tsx and
// the log sheets show it.
//
// Days are the member's own calendar days as Fuel keeps them (YYYY-MM-DD from the phone's local date, localDateKey in
// data.ts). The sums here work on those keys in UTC, so a clock change never makes a day 23 or 25 hours long.
//
// Why only yesterday can be changed (the game, read from game-replay.ts and game.ts, unchanged here):
// - A log dated more than 24 hours before now earns no XP (awardXp). Anything dated yesterday is inside that window
//   until midnight tonight, so a meal added to yesterday earns what it would have earned last night, no more.
// - A back-dated log secures the streak only before 3am (streakDay's grace), as any late log does today.
// - Challenges and 1v1s count each day's closed cores from every log (game-sync). They keep a 36-hour grace after the
//   last day for late logs; a day older than yesterday could move a live score with no such grace, so it is read-only.
// - A closed league week is never rewritten: game-sync only writes this UK week's row.
import { previousDay } from "./fuel.ts";
import { formatDate, t } from "./i18n.ts";
import { mealMenu, type MealMenuKey, type MenuPick } from "./meal-menu.ts";

/** How many days before today Fuel lets a member look back (a proposal for the owner). */
export const PAST_DAY_VIEW_DAYS = 30;
/** How many days before today can be changed: yesterday only (a proposal for the owner, see the note above). */
export const PAST_DAY_EDIT_DAYS = 1;

export type DayRules = { viewDays: number; editDays: number };
export const PAST_DAY_RULES: DayRules = { viewDays: PAST_DAY_VIEW_DAYS, editDays: PAST_DAY_EDIT_DAYS };

/** What a member may do on a day: today; an earlier day they can change; one they can only see; or out of range. */
export type DayAccess = "today" | "edit" | "view" | "outside";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date written YYYY-MM-DD. */
export function isDateKey(x: unknown): x is string {
  if (typeof x !== "string" || !DATE_KEY.test(x)) return false;
  const [y = 0, m = 0, d = 0] = x.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

const utcDay = (key: string) => {
  const [y = 1970, m = 1, d = 1] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/** Whole days from `day` to `today`: 0 for today, 1 for yesterday, negative for a day still to come. */
export function daysBefore(day: string, today: string): number {
  return Math.round(utcDay(today) - utcDay(day));
}

/** The earliest day Fuel shows. */
export function earliestDay(today: string, rules: DayRules = PAST_DAY_RULES): string {
  return previousDay(today, rules.viewDays);
}

export function dayAccess(day: string, today: string, rules: DayRules = PAST_DAY_RULES): DayAccess {
  if (!isDateKey(day) || !isDateKey(today)) return "outside";
  const back = daysBefore(day, today);
  if (back === 0) return "today";
  if (back < 0 || back > rules.viewDays) return "outside";
  return back <= rules.editDays ? "edit" : "view";
}

/** Whether food and water on this day can be added, changed or removed. */
export function canChange(day: string, today: string, rules: DayRules = PAST_DAY_RULES): boolean {
  const a = dayAccess(day, today, rules);
  return a === "today" || a === "edit";
}

/**
 * The day Fuel shows, from the one the member picked (null for today). Anything unreadable, still to come or out of
 * range shows today: after midnight a picked “today” becomes yesterday, which is still in range.
 */
export function shownDay(picked: string | null | undefined, today: string, rules: DayRules = PAST_DAY_RULES): string {
  if (!picked) return today;
  return dayAccess(picked, today, rules) === "outside" ? today : picked;
}

/** Whether the selector can move by one day that way: never past today, never before the earliest day. */
export function canStep(day: string, today: string, by: -1 | 1, rules: DayRules = PAST_DAY_RULES): boolean {
  const next = by === 1 ? previousDay(day, -1) : previousDay(day, 1);
  return dayAccess(next, today, rules) !== "outside";
}

/** One day back or forward, staying where it is at either end. */
export function stepDay(day: string, today: string, by: -1 | 1, rules: DayRules = PAST_DAY_RULES): string {
  const from = shownDay(day, today, rules);
  return canStep(from, today, by, rules) ? previousDay(from, -by) : from;
}

const noon = (key: string) => utcDay(key) * 86_400_000 + 12 * 3_600_000;

/** The day in words for the selector: “Today”, “Yesterday”, or “Mon 21 Dec” in the language in use. */
export function dayTitle(day: string, today: string): string {
  const back = daysBefore(day, today);
  if (back === 0) return t("fuelPastDay:today");
  if (back === 1) return t("fuelPastDay:yesterday");
  return formatDate(noon(day), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** The full date: “Monday 21 December”. */
export function dayFullDate(day: string): string {
  return formatDate(noon(day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/**
 * The line under the selector's title: the full date for yesterday, and nothing for an older day, whose title is
 * already its date. Today keeps Fuel's own line.
 */
export function daySubtitle(day: string, today: string): string | null {
  return daysBefore(day, today) === 1 ? dayFullDate(day) : null;
}

/** The day for a screen reader, with its full date: “Yesterday, Monday 21 December”. */
export function daySpoken(day: string, today: string): string {
  const date = dayFullDate(day);
  const back = daysBefore(day, today);
  return t(back === 0 ? "fuelPastDay:spoken.today" : back === 1 ? "fuelPastDay:spoken.yesterday" : "fuelPastDay:spoken.other", { date });
}

/** The line under the selector on an earlier day. None on today. */
export function dayLine(day: string, today: string, rules: DayRules = PAST_DAY_RULES): string | null {
  const a = dayAccess(day, today, rules);
  if (a === "edit") return t("fuelPastDay:line.edit");
  if (a === "view") return t("fuelPastDay:line.view");
  return null;
}

/** The meals heading on an earlier day. Today keeps Fuel's own. */
export function mealsHeading(day: string, today: string): string {
  return daysBefore(day, today) === 1 ? t("fuelPastDay:meals.yesterday") : t("fuelPastDay:meals.other", { day: dayTitle(day, today) });
}

/** The empty state of an earlier day: what to do next when it can be changed. */
export function emptyLine(day: string, today: string, rules: DayRules = PAST_DAY_RULES): string {
  return canChange(day, today, rules) ? t("fuelPastDay:empty.edit") : t("fuelPastDay:empty.view");
}

/** The tag on a log sheet that writes to an earlier day. None for today. */
export function logToLabel(day: string, today: string): string | null {
  const back = daysBefore(day, today);
  if (back === 0) return null;
  return back === 1 ? t("fuelPastDay:logTo.yesterday") : t("fuelPastDay:logTo.other", { day: dayTitle(day, today) });
}

/**
 * The day a log sheet writes to, from its `date` route parameter. Only a day that can be changed, and only with the
 * feature on; anything else (missing, unreadable, too old, still to come) is today, as before.
 */
export function logDay(param: unknown, today: string, enabled: boolean, rules: DayRules = PAST_DAY_RULES): string {
  const value = Array.isArray(param) ? param[0] : param;
  if (!enabled || !isDateKey(value)) return today;
  return dayAccess(value, today, rules) === "edit" ? value : today;
}

/**
 * The note on + Log while Fuel shows an earlier day that can be changed: + Log always adds to today, because it also
 * starts workouts and logs sleep and weight, which have no earlier day. Null when Fuel is on today or a read-only day.
 */
export function logSheetNote(fuelDay: string | null, today: string, rules: DayRules = PAST_DAY_RULES): string | null {
  if (!fuelDay || dayAccess(fuelDay, today, rules) !== "edit") return null;
  return daysBefore(fuelDay, today) === 1 ? t("fuelPastDay:logSheetToday.yesterday") : t("fuelPastDay:logSheetToday.other", { day: dayTitle(fuelDay, today) });
}

/** A meal's menu on this day. On an earlier day the first pick copies from the day before it, and says so. */
export function dayMealMenu(entries: number, day: string, today: string): Array<MenuPick<MealMenuKey>> {
  const picks = mealMenu(entries);
  if (daysBefore(day, today) === 0) return picks;
  return picks.map((p) => (p.key === "copyYesterday" ? { ...p, label: t("fuelPastDay:copyFromDayBefore") } : p));
}

/** The first-use tip under the selector: shown until dismissed, and never on a read-only preview. */
export function showDayHint(dismissed: boolean | null): boolean {
  return dismissed === false;
}
