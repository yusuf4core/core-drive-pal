// The toast after food is logged: what was logged and where, and, when this log starts the member's streak, that it
// has started. Pure.
//
// Logging any food except a 4Core can keeps the streak's day (keep-streak.ts, game-replay's rule). When game-sync will
// count this log as day 1 of a streak, the toast that is already there says so, so the member knows it began. No new
// moment, sound or celebration.
//
// The saved game state is only as new as the last sync, and a sync only runs on a write. So a streak saved as 5 can
// already have lapsed: the missed days since are worked out here with game-sync's own rule (reconcileStreak, freezes
// first) before asking whether the streak is at 0.
import { toastName } from "./display.ts";
import { effectiveStreakDate, freshUserGameState, reconcileStreak, type StreakDayStatus } from "./game.ts";
import { t } from "./i18n.ts";
import { addDays } from "./time-zones.ts";

/**
 * The streak as game-sync will find it at `nowMs`, before this log: the saved streak with the days missed since it was
 * saved applied, each one using a freeze if there is one, as reconcileStreak does. Days before the day of the last sync
 * (`syncedAtMs`) were already settled by that sync, freezes included, so they are not counted again.
 */
export function streakBeforeLog(input: {
  streakDays: number | null | undefined;
  securedOn: string | null | undefined;
  freezes?: number | null | undefined;
  syncedAtMs?: number | null | undefined;
  nowMs: number;
  timeZone?: string | undefined;
}): number {
  const days = Math.max(0, Math.floor(input.streakDays ?? 0));
  const last = input.securedOn ?? null;
  if (days === 0 || !last) return 0;
  const today = effectiveStreakDate(input.nowMs, 0, input.timeZone);
  const synced = input.syncedAtMs != null && Number.isFinite(input.syncedAtMs) ? effectiveStreakDate(input.syncedAtMs, 0, input.timeZone) : last;
  // The days the last sync already found missed, and froze (the streak was still running when it was saved).
  const settled: Record<string, StreakDayStatus> = {};
  for (let key = addDays(last, 1), i = 0; i < 370 && key < synced && key < today; i++, key = addDays(key, 1)) settled[key] = "frozen";
  const state = {
    ...freshUserGameState(input.nowMs),
    streakDays: days,
    freezes: Math.max(0, Math.floor(input.freezes ?? 0)),
    streakLastSecuredDate: last,
    streakCalendar: settled,
    timeZone: input.timeZone,
  };
  return reconcileStreak(state, input.nowMs, today).streakDays;
}

/** Whether game-sync will start a streak at 1 with this food log: real food, on the streak's day, with the streak at 0. */
export function logStartsStreak(input: {
  loaded: boolean;
  streakDays: number | null | undefined;
  securedOn: string | null | undefined;
  /** Freezes held when the game state was saved. */
  freezes?: number | null | undefined;
  /** When the game state was last saved (game_state.updated_at). */
  syncedAtMs?: number | null | undefined;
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
  return streakBeforeLog(input) === 0;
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
