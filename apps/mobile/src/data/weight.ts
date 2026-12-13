// Weigh-ins, and the calorie changes that follow them. The rules are packages/core/src/body-response.ts.
import { listCalorieChanges, listWeighIns, saveCalorieChange, saveWeighIn } from "@4core/api";
import { adaptCalories } from "@4core/core/body-response";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { ageOn, userProfileFromRow } from "@4core/core/game-replay";
import { profileDayTargets } from "@4core/core/plan-nutrition";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";
import { queryKeys, useProfile } from "./queries";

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
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: keys.weighIns(uid) }), client.invalidateQueries({ queryKey: queryKeys.profile(uid) })]),
  });
}

/** Changes calories when two weeks of weigh-ins say to, and tells the member why. */
export function useAdaptiveCalories(): void {
  const uid = useUid();
  const client = useQueryClient();
  const toast = useToast();
  const { data: profile } = useProfile();
  const weighIns = useWeighIns();
  const changes = useCalorieChanges();
  const busy = useRef(false);
  // Both from the server this launch: a saved cache could miss a change made on another phone.
  const fresh = weighIns.isFetchedAfterMount && weighIns.isSuccess && changes.isFetchedAfterMount && changes.isSuccess;

  useEffect(() => {
    if (!uid || !profile?.sex || !fresh || busy.current) return;
    const p = userProfileFromRow(profile);
    const age = ageOn(profile.date_of_birth, Date.now());
    const change = adaptCalories({ weighIns: weighIns.data, changes: changes.data, goal: p.goal, sex: p.sex, age, kcal: profileDayTargets(p, age, false).kcal, today: localDateKey() });
    if (!change) return;
    busy.current = true;
    saveCalorieChange(db, change)
      .then(async () => {
        await Promise.all([client.invalidateQueries({ queryKey: keys.changes(uid) }), client.invalidateQueries({ queryKey: queryKeys.profile(uid) })]);
        toast(change.message);
      })
      .catch(() => undefined)
      .finally(() => {
        busy.current = false;
      });
  }, [uid, profile, fresh, weighIns.data, changes.data, client, toast]);
}
