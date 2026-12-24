// The “Keep your streak” line on + Log, and which logs offer Undo. Pure.
//
// What keeps a day is game-replay's rule (secure in replayGame): logging any food except a 4Core can, reaching the
// water target with water logged that day, or a finished workout (a quick activity or an own session is saved as one).
// The line names exactly those, and goes once the streak's day is kept.
import { effectiveStreakDate } from "./game.ts";
import { t } from "./i18n.ts";
import { offersWorkoutUndo, type LoggedWorkout } from "./workout-undo.ts";

/** The ways a day is kept, in the order the line names them. A test holds them to game-replay. */
export const KEEPS_A_DAY = ["food", "water-target", "workout"] as const;

/**
 * The line on + Log while the streak's day is not yet kept, or null once it is (or before the game state has loaded,
 * so it never flashes up and away). The streak's day is effectiveStreakDate: until 3am it is still yesterday. A log
 * made after midnight is dated today, so once yesterday is kept a second log moves `securedOn` to today, a day past
 * the streak's day: kept on or after the streak's day means there is nothing to ask for.
 */
export function keepStreakLine(input: { streakDays: number | null | undefined; securedOn: string | null | undefined; nowMs: number; timeZone?: string | undefined; loaded: boolean }): string | null {
  if (!input.loaded) return null;
  const today = effectiveStreakDate(input.nowMs, 0, input.timeZone);
  if (input.securedOn && input.securedOn >= today) return null;
  const days = Math.max(0, Math.floor(input.streakDays ?? 0));
  return days > 0 ? t("game:keepStreak.keep", { count: days }) : t("game:keepStreak.start");
}

/** A log just made, as far as Undo needs to know. */
export type JustLogged =
  | { kind: "food" }
  | { kind: "water" }
  /**
   * A workout just logged from + Log (Log activity, Log a session, Describe a workout): Undo only when nothing else
   * points at it (offersWorkoutUndo in workout-undo.ts). A strength workout finished in the logger and a GPS session
   * never reach a log toast, so they never offer Undo.
   */
  | ({ kind: "workout" } & LoggedWorkout)
  /** A weigh-in or body reading: removing it leaves the profile's weight as it was set, so it is not a clean undo. */
  | { kind: "body" }
  /** Sleep replaces the night's row: there is nothing to remove that would put the old one back. */
  | { kind: "sleep" }
  | { kind: "post" };

/**
 * Whether a log just made offers Undo: only when removing it through its delete path puts everything back as it was
 * (game-sync replays without it). Food, water, and a workout logged from + Log that nothing else points at. Each is
 * offered on the log's own toast, for its window only (toastDuration in display.ts: 8 seconds as a sheet closes),
 * and with VoiceOver on until it is used or dismissed.
 */
export function offersUndo(log: JustLogged): boolean {
  if (log.kind === "workout") return offersWorkoutUndo(log);
  return log.kind === "food" || log.kind === "water";
}
