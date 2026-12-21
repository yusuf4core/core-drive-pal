// Weigh-ins and the calorie changes made so far. Changes now come only from the weekly check-in, which the member
// answers with Apply or Keep (data/body.ts, packages/core/src/nutrition-checkin.ts).
import { listCalorieChanges, listWeighIns, saveWeighIn } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { queryKeys } from "./queries";

const useUid = () => useAuth().session?.user.id ?? null;
const keys = {
  weighIns: (uid: string) => [uid, "weigh-ins"] as const,
  changes: (uid: string) => [uid, "calorie-changes"] as const,
};
const LOOK_BACK_DAYS = 60;

export function useWeighIns() {
  const uid = useUid();
  return useQuery({ queryKey: keys.weighIns(uid ?? "-"), queryFn: () => listWeighIns(db, previousDay(localDateKey(), LOOK_BACK_DAYS)), enabled: uid !== null });
}

export function useCalorieChanges() {
  const uid = useUid();
  return useQuery({ queryKey: keys.changes(uid ?? "-"), queryFn: () => listCalorieChanges(db), enabled: uid !== null });
}

export function useSaveWeighIn() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (kg: number) => saveWeighIn(db, { date: localDateKey(), kg }),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: keys.weighIns(uid) }), client.invalidateQueries({ queryKey: queryKeys.profile(uid) }), client.invalidateQueries({ queryKey: [uid, "body", "entries"] })]),
  });
}
