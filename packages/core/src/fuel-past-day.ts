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
// The rule is checked when a sheet opens and again at the moment of a write (writeCheck), so midnight passing with a
// sheet open never lets a write land on the day before yesterday.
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

/**
 * What a screen reader hears as the selector's value: the day, and on an earlier day what can be done there
 * (“Tuesday 15 December. This day is to look back on. …”).
 */
export function daySelectorValue(day: string, today: string, rules: DayRules = PAST_DAY_RULES): string {
  const line = dayLine(day, today, rules);
  const spoken = daySpoken(day, today);
  return line ? t("fuelPastDay:spoken.withLine", { day: spoken, line }) : spoken;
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

/** The tag on a log sheet that writes to an earlier day: adding, or changing an entry already there. None for today. */
export function logToLabel(day: string, today: string, mode: "add" | "change" = "add"): string | null {
  const back = daysBefore(day, today);
  if (back === 0) return null;
  if (mode === "change") return back === 1 ? t("fuelPastDay:logTo.changeYesterday") : t("fuelPastDay:logTo.changeOther", { day: dayTitle(day, today) });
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
 * The line at the top of + Log when it is opened from Fuel while Fuel shows an earlier day that can be changed. + Log
 * always adds to today, because it also starts workouts and logs sleep and weight, which have no earlier day; the
 * line says so and offers food on that day instead (Fuel's own Add). Null when + Log is opened anywhere else, or Fuel
 * is on today or a read-only day.
 */
export function plusLogPill(fuelDay: string | null, fromFuel: boolean, today: string, rules: DayRules = PAST_DAY_RULES): { text: string; action: string; day: string } | null {
  if (!fromFuel || !fuelDay || dayAccess(fuelDay, today, rules) !== "edit") return null;
  return { text: t("fuelPastDay:plusLog.today"), action: t("fuelPastDay:plusLog.yesterdayInstead"), day: fuelDay };
}

/** A meal's menu on this day. On an earlier day the first pick copies from the day before it, and says so. */
export function dayMealMenu(entries: number, day: string, today: string): Array<MenuPick<MealMenuKey>> {
  const picks = mealMenu(entries);
  if (daysBefore(day, today) === 0) return picks;
  return picks.map((p) => (p.key === "copyYesterday" ? { ...p, label: t("fuelPastDay:copyFromDayBefore") } : p));
}

/**
 * The first-use tip under the selector (“Forgot something yesterday?”): from the second day of use, when there is a
 * yesterday to go back to, until dismissed. `firstDay` is the member's first day (their account's date); null while
 * unknown, which shows nothing.
 */
export function showDayHint(dismissed: boolean | null, firstDay: string | null, today: string): boolean {
  return dismissed === false && isDateKey(firstDay) && daysBefore(firstDay, today) >= 1;
}

// ---------------------------------------------------------------- What each day shows

/** After this long away from the app, Fuel opens on today again (a proposal for the owner). */
export const BACK_TO_TODAY_MS = 15 * 60_000;

/** Whether Fuel goes back to today when the app comes back: after BACK_TO_TODAY_MS or more away. */
export function backToToday(leftAt: number | null, now: number): boolean {
  return leftAt !== null && now - leftAt >= BACK_TO_TODAY_MS;
}

/** What Fuel draws for a day. Today is Fuel as on main; an earlier day drops anything that speaks about today. */
export type DayView = {
  today: boolean;
  /** Add, the meal menus, edit, delete and the water buttons. */
  editable: boolean;
  /** “Over by …” under the ring: today only, an earlier day is never told what it went over by. */
  overNote: boolean;
  /** The red caffeine total and its message speak about today. */
  caffeineWarning: boolean;
  /** Edit on Daily targets changes today's targets, so it shows on today only. */
  editTargets: boolean;
  /** Sleep and recovery are read only for a day whose 4 Cores row may be saved again (today and yesterday). */
  recovery: boolean;
};

export function dayView(day: string, today: string, rules: DayRules = PAST_DAY_RULES): DayView {
  const isToday = dayAccess(day, today, rules) === "today";
  const editable = canChange(day, today, rules);
  return { today: isToday, editable, overNote: isToday, caffeineWarning: isToday, editTargets: isToday, recovery: editable };
}

// ---------------------------------------------------------------- At the moment of a write

/**
 * Checked again when a write happens, not only when a sheet opens: a sheet opened on yesterday at 23:59 and saved after
 * midnight would otherwise write to the day before yesterday. With the feature off every write goes ahead, as on main.
 */
export function writeCheck(day: string, today: string, enabled: boolean, rules: DayRules = PAST_DAY_RULES): "ok" | "closed" {
  if (!enabled) return "ok";
  return canChange(day, today, rules) ? "ok" : "closed";
}

/** A day as a short date, never “Today” or “Yesterday”: “Tue 22 Dec”. */
export function dayDate(day: string): string {
  return formatDate(noon(day), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * The words when a write is refused because the day can no longer be changed. `offer`: a new entry can go to the new
 * yesterday, `move` is its button. Every day is named by its date, never “yesterday”: just after midnight the member
 * may still think of the day before as today, so “yesterday” would point at the wrong day.
 */
export function closedWords(day: string, today: string, offer: boolean): { title: string; body: string; move: string; moveTo: string } {
  const name = dayDate(day);
  // The day the move button writes to: the day it names, worked out once from the same `today`.
  const moveTo = previousDay(today);
  const to = dayDate(moveTo);
  return {
    title: t("fuelPastDay:closed.title"),
    body: offer ? t("fuelPastDay:closed.offer", { day: name, to }) : t("fuelPastDay:closed.line", { day: name }),
    move: t("fuelPastDay:closed.move", { to }),
    moveTo,
  };
}

// ---------------------------------------------------------------- Loading a day

/**
 * Whether a read failed with nothing to show. TanStack Query marks a read as an error both when it never loaded and
 * when a refresh fails over data it already holds; only the first stands in for the day. A failed refresh keeps
 * showing what was read, as Fuel on main does.
 */
export function loadFailed(read: { isError: boolean; data: unknown }): boolean {
  return read.isError && read.data === undefined;
}

/**
 * What Fuel draws for a day: the skeleton while it loads, the error with Try again if it did not load, else the day.
 * The day's figures and every button that writes to it show only when it is "ready": never zeros for a day not read.
 */
export function dayLoad(loading: boolean, failed: boolean): "loading" | "failed" | "ready" {
  if (loading) return "loading";
  return failed ? "failed" : "ready";
}

// ---------------------------------------------------------------- Which food list a day can be read from

/**
 * Whether the recent food list (the last `days` days, newest first, cut at `limit` rows) holds every entry of `day`.
 * When the list hit the limit its oldest day may be cut short, so only the days after that one are complete.
 */
export function recentCovers(day: string, today: string, recent: { days: number; limit: number; dates: string[] } | null): boolean {
  if (!recent) return false;
  const back = daysBefore(day, today);
  if (back < 0 || back > recent.days) return false;
  if (recent.dates.length < recent.limit) return true;
  const oldest = recent.dates.reduce((a, b) => (b < a ? b : a), recent.dates[0] ?? today);
  return day > oldest;
}
