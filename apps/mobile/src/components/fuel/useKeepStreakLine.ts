import { foodLoggedToast, logStartsStreak } from "@4core/core/food-toast";
import { keepStreakLine } from "@4core/core/keep-streak";
import { useGameState } from "@/data/queries";

/**
 * + Log's “Keep your streak” line: what keeps the streak, while the streak's day is not yet kept, from game-sync's own
 * record of the last day kept. Null once it is kept, and while the game state loads.
 */
export function useKeepStreakLine(): string | null {
  const game = useGameState();
  const g = game.data;
  return keepStreakLine({ streakDays: g?.streak_days, securedOn: g?.streak_last_secured_on, nowMs: Date.now(), loaded: game.isSuccess });
}

/**
 * The words for the toast after food is logged (foodLoggedToast in core): a long name cut short, and “Your streak
 * starts today.” when this log starts the streak, from the same game state as the line above.
 */
export function useFoodLoggedToast(): (input: { names: readonly string[]; kinds: ReadonlyArray<"4core" | "food">; label: string; loggedOn: string }) => string {
  const game = useGameState();
  const g = game.data;
  return (input) =>
    foodLoggedToast({
      names: input.names,
      label: input.label,
      startsStreak: logStartsStreak({ loaded: game.isSuccess, streakDays: g?.streak_days, securedOn: g?.streak_last_secured_on, freezes: g?.freezes, syncedAtMs: g?.updated_at ? Date.parse(g.updated_at) : null, nowMs: Date.now(), loggedOn: input.loggedOn, kinds: input.kinds }),
    });
}
