// The member's badges with counts, for the list in Profile. The list itself is packages/core (badge-list.ts).
import { listEarnedBadges } from "@4core/api";
import { badgeSections } from "@4core/core/badge-list";
import { useQuery } from "@tanstack/react-query";
import { useGameState } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { useUnits } from "@/lib/prefs";
import { db } from "@/lib/supabase";

export function useBadgeSections() {
  const uid = useAuth().session?.user.id ?? null;
  // The volume badge's goal reads in the member's weight unit.
  const unit = useUnits().weight;
  // The longest streak the member has had, so a streak badge they have passed never asks them to reach it
  // (streakBadgeReached in core). Words only.
  const game = useGameState().data;
  const streakDays = Math.max(game?.best_streak ?? 0, game?.streak_days ?? 0);
  return useQuery({
    // The badges as saved; the list is worked out from them on each read (select), with the unit and streak of now.
    queryKey: [uid ?? "-", "badges", "earned-list"],
    queryFn: () => listEarnedBadges(db),
    select: (earned) => badgeSections(earned, undefined, unit, streakDays),
    enabled: uid !== null,
    // Read again each time Profile or Badges opens: a badge the database gave meanwhile (First friend, when a friend
    // accepts on their own phone) is in the list at once. One own-row read, no write and no game-sync. Its
    // celebration still waits for a tab where celebrations may show (recheckBadgesAt in core).
    refetchOnMount: "always",
  });
}
