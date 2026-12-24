// Recap and Wrapped pushes: when one is due, for which period, which days it looks at, and who gets one. The words
// are push-text.ts, the switch, quiet hours, the daily cap and where a tap goes are push.ts. Pure.
//
// The database queues them (private.queue_recap_pushes, every hour from pg_cron) and must agree with these rules:
// packages/api/tests/recap-push.ts checks the two give the same periods and days.
//
// - When: Monday for last week, the 1st for last month (Wrapped), from 09:00 UK time, like leagues on the UK date.
//   The next day is a catch-up, in case the hourly job missed the whole first day. Once per period: the queue is
//   unique on member, type and period, so a re-run queues nothing.
// - Who: only a member whose recap has something in it worked out without Strava (recap.ts `shared`), so a push never
//   opens an empty screen and a Strava import never decides that one is sent.
// - The push carries no figures: only its type and period.
//
// Imports use explicit .ts paths so Deno can bundle it.
import { addDays, weekdayOfDate } from "./goal-phases.ts";
import { periodStats, recapWeek, type PeriodInput } from "./recap.ts";
import { wallClock } from "./time-zones.ts";
import { monthRange, previousMonth } from "./wrapped.ts";
import type { WeekSetting } from "./week-start.ts";

export type RecapPushType = "week" | "month";

/** What a recap push carries (notification_queue.payload): the type, and the period it is for. */
export type RecapPush = { type: RecapPushType; period: string };

/** The UK hour from which a recap push may be queued on its day, so nobody gets one at midnight. */
export const RECAP_PUSH_HOUR = 9;

/** Days a recap push may still be queued: its own day, and one more in case the hourly job missed it. */
export const RECAP_PUSH_DAYS = 2;

/**
 * The recap pushes that may be queued at this moment, by the UK date and hour. A week is named by the Monday the push
 * goes out on, a month as "2026-12".
 */
export function recapPushesDue(nowMs: number): RecapPush[] {
  const uk = wallClock(nowMs, "Europe/London");
  const due: RecapPush[] = [];
  for (let back = 0; back < RECAP_PUSH_DAYS; back++) {
    const day = addDays(uk.date, -back);
    if (back === 0 && uk.hour < RECAP_PUSH_HOUR) continue;
    if (weekdayOfDate(day) === 1) due.push({ type: "week", period: day });
    if (day.endsWith("-01")) due.push({ type: "month", period: previousMonth(day) });
  }
  return due;
}

/**
 * The member's week setting as the account holds it (settings.units), or null when it is not saved there: the phone
 * then follows its region, which the server does not know.
 */
export function savedWeekSetting(units: unknown): WeekSetting | null {
  const u = units && typeof units === "object" ? (units as Record<string, unknown>) : null;
  const start = u?.["weekStart"];
  if (start !== "monday" && start !== "sunday") return null;
  const since = u?.["weekStartSince"];
  return { weekStart: start, ...(typeof since === "string" && /^\d{4}-\d{2}-\d{2}$/.test(since) ? { weekStartSince: since } : {}) };
}

/**
 * The days a recap push looks at: the ones the screen will show when the push is tapped. A week push goes on Monday,
 * when the recap screen shows the week before (recap.ts recapWeek), for a Monday or a Sunday start alike. With no
 * saved setting, only the days both starts share (Monday to Saturday), so the screen has them whichever it is.
 */
export function recapPushDays(push: RecapPush, setting: WeekSetting | null): { from: string; to: string } {
  if (push.type === "month") return monthRange(push.period);
  if (setting) return recapWeek(push.period, setting);
  return { from: addDays(push.period, -7), to: addDays(push.period, -2) };
}

/**
 * Whether a member gets the push: something in the period worked out without Strava (any XP event, which Strava never
 * earns, or a finished workout that is not a Strava import). That also means the screen is never the empty one.
 */
export function recapPushWorthIt(input: PeriodInput): boolean {
  return periodStats(input).shared.activeDays > 0;
}

/** Whether a queued payload is a recap push this app can open. */
export function isRecapPush(payload: Record<string, unknown>): payload is RecapPush {
  return (payload["type"] === "week" || payload["type"] === "month") && typeof payload["period"] === "string";
}
