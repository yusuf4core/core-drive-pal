// Event plans on the phone: where the plan is now, saving one, and the weekly rebuild. The rules are in
// packages/core/src/goal-plans.ts.
import { goalConfigOf, goalStampOf, refreshGoalPlan, saveGoalPlan, type SavedPlan } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { goalPlanState, type GoalPlanConfig, type GoalPlanState } from "@4core/core/goal-plans";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { useLive } from "@/lib/live-workout";
import { db } from "@/lib/supabase";
import { libraryKeys } from "./library";
import { queryKeys, useActivePlan } from "./queries";
import { useWorkoutHistory } from "./train";

const useUid = () => useAuth().session?.user.id ?? null;

/** The active event plan and where it is today, or null when the plan is any other kind. */
export function useGoalPlan(): { saved: SavedPlan; state: GoalPlanState } | null {
  const plan = useActivePlan();
  const history = useWorkoutHistory();
  const today = localDateKey();
  return useMemo(() => {
    const config = plan.data ? goalConfigOf(plan.data.plan) : null;
    return config && plan.data ? { saved: plan.data, state: goalPlanState(config, history.data ?? [], today) } : null;
  }, [plan.data, history.data, today]);
}

export function useSaveGoalPlan() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const plan = useActivePlan();
  const history = useWorkoutHistory();
  return useMutation({
    mutationFn: (config: GoalPlanConfig) => saveGoalPlan(db, config, { today: localDateKey(), workouts: history.data ?? [], preferences: plan.data?.plan.preferences ?? null }),
    onSuccess: (saved: SavedPlan) => {
      client.setQueryData(queryKeys.activePlan(uid), saved);
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
    },
  });
}

/**
 * Rebuilds the event plan's sessions when its week moves on: a new week, a new phase, or a change after a missed
 * one. Waits for the server's workouts from this launch, so an old cache never reads as a missed week, and never
 * changes a plan under a workout that is still going.
 */
export function useGoalPlanSync() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const goal = useGoalPlan();
  const plan = useActivePlan();
  const history = useWorkoutHistory();
  const live = useLive();
  const tried = useRef<string | null>(null);
  const fresh = [plan, history].every((q) => q.isSuccess && q.isFetchedAfterMount && !q.isFetching);
  useEffect(() => {
    if (!goal || !fresh || live || goal.state.finished) return;
    const { saved, state } = goal;
    const key = `${saved.plan.id}:${state.stamp}`;
    if (goalStampOf(saved.plan) === state.stamp || tried.current === key) return;
    tried.current = key;
    refreshGoalPlan(db, saved, state)
      .then((next) => client.setQueryData(queryKeys.activePlan(uid), next))
      // Offline or refused: try again on the next launch, the plan on the phone still works.
      .catch(() => undefined);
  }, [goal, fresh, live, client, uid]);
}
