// The toast after food is logged: what was logged and where, and, when this log starts the member's streak, that it
// has started. Pure.
//
// Logging any food except a 4Core can keeps the streak's day (keep-streak.ts, game-replay's rule). With no streak yet
// and the day not yet kept, a food log starts one: the toast that is already there says so, so a first-time member
// knows it began. No new moment, sound or celebration.
import { toastName } from "./display.ts";
import { effectiveStreakDate } from "./game.ts";
import { t } from "./i18n.ts";

/** Whether this food log starts a streak: no streak yet, the streak's day not kept, real food logged on that day. */
export function logStartsStreak(input: {
  loaded: boolean;
  streakDays: number | null | undefined;
  securedOn: string | null | undefined;
  nowMs: number;
  timeZone?: string | undefined;
  /** The day the food is logged to. */
  loggedOn: string;
  /** The kinds logged: a 4Core can alone does not keep a day. */
  kinds: ReadonlyArray<"4core" | "food">;
}): boolean {
  if (!input.loaded) return false;
  if (!input.kinds.includes("food")) return false;
  const day = effectiveStreakDate(input.nowMs, 0, input.timeZone);
  // A past day does not start today's streak. After midnight and before 3am the streak's day is still yesterday,
  // and a log then is dated today.
  if (input.loggedOn < day) return false;
  if (input.securedOn && input.securedOn >= day) return false;
  return Math.max(0, Math.floor(input.streakDays ?? 0)) === 0;
}

/**
 * “Porridge oats logged to Breakfast”, or “3 items logged to Lunch”. A long name is cut (toastName), never the rest.
 * With `startsStreak`, “… Your streak starts today.”
 */
export function foodLoggedToast(input: { names: readonly string[]; label: string; startsStreak: boolean }): string {
  const count = input.names.length;
  const params = { count, name: toastName(input.names[0] ?? ""), label: input.label };
  return input.startsStreak ? t("fuel:loggedToast.streakStarts", params) : t("fuel:loggedToast.logged", params);
}
