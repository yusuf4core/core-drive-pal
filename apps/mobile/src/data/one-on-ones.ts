// 1v1 challenges on the phone. Scores are counted by game-sync from each member's own logs; results by the hourly job.
import { answerOneOnOne, cancelOneOnOne, listOneOnOnes, startOneOnOne, syncGame } from "@4core/api";
import type { OneOnOneMetric } from "@4core/core/one-on-one";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useConnectedApps } from "@/data/connections";
import { queryKeys } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { healthConnectReady } from "@/lib/health-connect";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
export const oneOnOneKeys = { all: (uid: string) => [uid, "squad", "one-on-ones"] as const };

/** Results already synced on this phone since it opened, so each is synced once wherever the list shows. */
const synced = new Set<string>();

export function useOneOnOnes() {
  const uid = useUid();
  const client = useQueryClient();
  const query = useQuery({ queryKey: oneOnOneKeys.all(uid ?? "-"), queryFn: () => listOneOnOnes(db), enabled: uid !== null });
  // A result settled since the last sync: sync once, so its XP shows without waiting for the next log.
  const fresh = (query.data ?? []).filter((x) => x.status === "settled" && !synced.has(x.id) && (x.settledAt ?? 0) > Date.now() - 2 * 86_400_000);
  const freshKey = fresh.map((x) => x.id).join();
  useEffect(() => {
    if (!uid || !freshKey) return;
    freshKey.split(",").forEach((id) => synced.add(id));
    void syncGame(db).then(() => client.invalidateQueries({ queryKey: queryKeys.gameState(uid) })).catch(() => {});
  }, [uid, freshKey, client]);
  return query;
}

/** Whether this member has a health app connected, for steps. */
export function useHealthConnected(): boolean {
  const apps = useConnectedApps().data ?? [];
  // A Health Connect link from a build with the feature on counts only while it is on.
  return apps.some((a) => (a.provider === "google_health" || (a.provider === "health_connect" && healthConnectReady())) && a.status === "connected");
}

export function useOneOnOneActions() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: oneOnOneKeys.all(uid) });
  return {
    start: useMutation({ mutationFn: (x: { friendId: string; metric: OneOnOneMetric }) => startOneOnOne(db, x.friendId, x.metric), onSuccess: refresh }),
    answer: useMutation({ mutationFn: (x: { id: string; accept: boolean }) => answerOneOnOne(db, x.id, x.accept), onSuccess: refresh }),
    cancel: useMutation({ mutationFn: (id: string) => cancelOneOnOne(db, id), onSuccess: refresh }),
  };
}
