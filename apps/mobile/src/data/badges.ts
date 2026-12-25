// The member's badges with counts, for the list in Profile. The list itself is packages/core (badge-list.ts).
import { listEarnedBadges } from "@4core/api";
import { badgeSections } from "@4core/core/badge-list";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useUnits } from "@/lib/prefs";
import { db } from "@/lib/supabase";

export function useBadgeSections() {
  const uid = useAuth().session?.user.id ?? null;
  // The volume badge's goal reads in the member's weight unit.
  const unit = useUnits().weight;
  return useQuery({
    queryKey: [uid ?? "-", "badges", "list", unit],
    queryFn: async () => badgeSections(await listEarnedBadges(db), undefined, unit),
    enabled: uid !== null,
    // Read again each time Profile or Badges opens: a badge the database gave meanwhile (First friend, when a friend
    // accepts on their own phone) is in the list at once. One own-row read, no write and no game-sync. Its
    // celebration still waits for a tab where celebrations may show (recheckBadgesAt in core).
    refetchOnMount: "always",
  });
}
