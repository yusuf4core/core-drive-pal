// The “Keep your streak” line on + Log, and which logs offer Undo. Pure.
//
// What keeps a day is game-replay's rule (secure in replayGame): any food log except a 4Core can, reaching the water
// target (cans' fluid counts), or a finished workout (a quick activity or an own session is saved as one). The line
// names exactly those, and goes once today is kept.
import { t } from "./i18n.ts";

/** The ways a day is kept, in the order the line names them. A test holds them to game-replay. */
export const KEEPS_A_DAY = ["food", "water-target", "workout"] as const;

/**
 * The line under + Log's title while today is not yet kept, or null once it is (or before the game state has loaded,
 * so it never flashes up and away). `today` is the streak's day (effectiveStreakDate: until 3am it is still yesterday).
 */
export function keepStreakLine(input: { streakDays: number | null | undefined; securedOn: string | null | undefined; today: string; loaded: boolean }): string | null {
  if (!input.loaded) return null;
  if (input.securedOn === input.today) return null;
  const days = Math.max(0, Math.floor(input.streakDays ?? 0));
  return days > 0 ? t("game:keepStreak.keep", { count: days }) : t("game:keepStreak.start");
}

/** A log just made, as far as Undo needs to know. */
export type JustLogged =
  | { kind: "food" }
  | { kind: "water" }
  /** A quick activity, an own session or a described workout, saved as a finished workout. */
  | { kind: "workout"; feedback: boolean; shared: boolean; imported: boolean; together: boolean }
  /** A weigh-in or body reading: removing it leaves the profile's weight as it was set, so it is not a clean undo. */
  | { kind: "body" }
  /** Sleep replaces the night's row: there is nothing to remove that would put the old one back. */
  | { kind: "sleep" }
  | { kind: "post" };

/**
 * Whether a log just made offers Undo: only when removing it through its delete path puts everything back as it was
 * (game-sync replays without it). Never for a workout with feedback, one shared, imported or trained together, a
 * post, a body reading or sleep.
 */
export function offersUndo(log: JustLogged): boolean {
  switch (log.kind) {
    case "food":
    case "water":
      return true;
    case "workout":
      return !log.feedback && !log.shared && !log.imported && !log.together;
    default:
      return false;
  }
}
