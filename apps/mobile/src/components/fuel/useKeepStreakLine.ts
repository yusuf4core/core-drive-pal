import { effectiveStreakDate } from "@4core/core/game";
import { keepStreakLine } from "@4core/core/keep-streak";
import { useGameState } from "@/data/queries";

/**
 * + Log's “Keep your streak” line: what keeps today's streak, while today is not yet kept, from game-sync's own record
 * of the last day kept. Null once it is kept, and while the game state loads.
 */
export function useKeepStreakLine(): string | null {
  const game = useGameState();
  const g = game.data;
  return keepStreakLine({ streakDays: g?.streak_days, securedOn: g?.streak_last_secured_on, today: effectiveStreakDate(), loaded: game.isSuccess });
}
