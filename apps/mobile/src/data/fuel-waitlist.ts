// The 4Core Fuel waitlist: whether the member is on it, and joining or leaving with one tap.
// The rule and words are packages/core (fuel-waitlist.ts); the calls are packages/api (fuel-waitlist.ts).
import { getFuelWaitlist, joinFuelWaitlist, leaveFuelWaitlist } from "@4core/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const key = (uid: string) => [uid, "fuel-waitlist"] as const;

export function useFuelWaitlist(enabled: boolean) {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  const query = useQuery({ queryKey: key(uid ?? "-"), queryFn: () => getFuelWaitlist(db), enabled: enabled && uid !== null });
  const set = (joinedAt: string | null) => client.setQueryData(key(uid ?? "-"), joinedAt);
  const join = useMutation({ mutationFn: () => joinFuelWaitlist(db), onSuccess: set });
  const leave = useMutation({ mutationFn: () => leaveFuelWaitlist(db), onSuccess: () => set(null) });
  return { joinedAt: query.data ?? null, loaded: query.isSuccess, join, leave };
}
