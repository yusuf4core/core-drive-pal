import { phoneAheadOfGame, foodLoggedToast, logStartsStreak } from "@4core/core/food-toast";
import { effectiveStreakDate } from "@4core/core/game";
import { keepStreakLine } from "@4core/core/keep-streak";
import { useFoodLog, useTodayCores } from "@/data/fuel";
import { useGameState, useWeekWorkouts } from "@/data/queries";
import { hasAnswer } from "@/lib/offline-reads";

/**
 * + Log's “Keep your streak” line: what keeps the streak, while the streak's day is not yet kept, from game-sync's own
 * record of the last day kept. Null once it is kept, and while the game state loads. A failed refresh (no signal)
 * keeps the line from the last answer.
 */
export function useKeepStreakLine(): string | null {
  const game = useGameState();
  const g = game.data;
  return keepStreakLine({ streakDays: g?.streak_days, securedOn: g?.streak_last_secured_on, nowMs: Date.now(), loaded: hasAnswer(game) });
}

/**
 * The words for the toast after food is logged (foodLoggedToast in core): a long name cut short, and “Your streak
 * starts today.” when this log starts the streak, from the same game state as the line above, and from what is already
 * on the phone for the day (phoneAheadOfGame): the food cache changes at once, the game state only after game-sync, so a
 * second quick log, or a log while offline, never says it again.
 */
export function useFoodLoggedToast(): (input: { ids: readonly string[]; names: readonly string[]; kinds: ReadonlyArray<"4core" | "food">; label: string; loggedOn: string }) => string {
  const game = useGameState();
  const g = game.data;
  const food = useFoodLog();
  const workouts = useWeekWorkouts();
  const today = useTodayCores();
  return (input) => {
    const nowMs = Date.now();
    const phoneAhead = food.isSuccess
      ? phoneAheadOfGame({
          day: effectiveStreakDate(nowMs),
          securedOn: g?.streak_last_secured_on,
          foods: food.data ?? [],
          loggingIds: input.ids,
          workoutDates: (workouts.data ?? []).map((w) => w.date),
          waterTargetMet: (today.cores?.hydration ?? 0) >= 100,
        })
      : undefined;
    return foodLoggedToast({
      names: input.names,
      label: input.label,
      startsStreak: logStartsStreak({ loaded: game.isSuccess, streakDays: g?.streak_days, securedOn: g?.streak_last_secured_on, freezes: g?.freezes, syncedAtMs: g?.updated_at ? Date.parse(g.updated_at) : null, nowMs, loggedOn: input.loggedOn, kinds: input.kinds, phoneAhead }),
    });
  };
}
