// Squad challenges on the phone. Progress is worked out by game-sync from the member's own logs.
import { joinChallenge, leaveChallenge, listChallenges, startChallenge } from "@4core/api";
import type { ChallengeId } from "@4core/core/challenges";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
export const challengeKeys = { all: (uid: string) => [uid, "squad", "challenges"] as const };

export function useChallenges() {
  const uid = useUid();
  return useQuery({ queryKey: challengeKeys.all(uid ?? "-"), queryFn: () => listChallenges(db), enabled: uid !== null });
}

export function useChallengeActions() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: challengeKeys.all(uid) });
  return {
    start: useMutation({ mutationFn: (x: { challenge: ChallengeId; to: { groupId: string } | { friendIds: string[] } }) => startChallenge(db, x.challenge, x.to), onSuccess: refresh }),
    join: useMutation({ mutationFn: (id: string) => joinChallenge(db, id), onSuccess: refresh }),
    leave: useMutation({ mutationFn: (id: string) => leaveChallenge(db, id), onSuccess: refresh }),
  };
}
