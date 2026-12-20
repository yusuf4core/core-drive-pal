// The member's badges with counts, for the list in Profile. The list itself is packages/core (badge-list.ts).
import { listEarnedBadges } from "@4core/api";
import { badgeSections } from "@4core/core/badge-list";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

export function useBadgeSections() {
  const uid = useAuth().session?.user.id ?? null;
  return useQuery({
    queryKey: [uid ?? "-", "badges", "list"],
    queryFn: async () => badgeSections(await listEarnedBadges(db)),
    enabled: uid !== null,
  });
}
