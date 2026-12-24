import { getActivePlan, getGameState, getProfile, listDailyProgress, listWorkouts } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { weekRange } from "@4core/core/next-up";
import { withHeld } from "@4core/core/workout-outbox";
import { heldWorkouts } from "@/lib/held-workouts";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { useWeekSetting } from "@/lib/prefs";

// Every key starts with the member's id, so one member's cache is never read as another's.
export const queryKeys = {
  profile: (uid: string) => [uid, "profile"] as const,
  dailyProgress: (uid: string, day: string) => [uid, "daily-progress", day] as const,
  gameState: (uid: string) => [uid, "game-state"] as const,
  activePlan: (uid: string) => [uid, "active-plan"] as const,
  workouts: (uid: string, from: string, to: string) => [uid, "workouts", from, to] as const,
};

function useUserId() {
  return useAuth().session?.user.id ?? null;
}

export function useProfile() {
  const uid = useUserId();
  return useQuery({ queryKey: queryKeys.profile(uid ?? "-"), queryFn: () => getProfile(db), enabled: uid !== null });
}

export function useDailyProgress(day = localDateKey()) {
  const uid = useUserId();
  return useQuery({
    queryKey: queryKeys.dailyProgress(uid ?? "-", day),
    queryFn: async () => (await listDailyProgress(db, day, day))[0] ?? null,
    enabled: uid !== null,
  });
}

export function useGameState() {
  const uid = useUserId();
  return useQuery({ queryKey: queryKeys.gameState(uid ?? "-"), queryFn: () => getGameState(db), enabled: uid !== null });
}

export function useActivePlan() {
  const uid = useUserId();
  return useQuery({ queryKey: queryKeys.activePlan(uid ?? "-"), queryFn: () => getActivePlan(db), enabled: uid !== null });
}

export function useWeekWorkouts(now = new Date()) {
  const uid = useUserId();
  const { from, to } = weekRange(now, useWeekSetting());
  // A finish the server has not confirmed yet counts as the phone has it (rules in core workout-outbox.ts).
  return useQuery({ queryKey: queryKeys.workouts(uid ?? "-", from, to), queryFn: async () => withHeld(await listWorkouts(db, from, to), heldWorkouts.entries(uid), { from, to }), enabled: uid !== null });
}
