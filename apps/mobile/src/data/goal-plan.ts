// Event plans on the phone: where the plan is now, saving one, and the weekly rebuild. The rules are in
// packages/core/src/goal-plans.ts.
import { applyPlanFix, goalConfigOf, goalStampOf, planShortfall, refreshEnginePlan, refreshGoalPlan, regenerateEnginePlan, saveGoalPlan, type RegenerateOutcome, type SavedPlan } from "@4core/api";
import type { PlanFix } from "@4core/core/band-shortfall";
import { engineStampOf, engineWeekStamp, readEngineSetup } from "@4core/core/onboarding-flow";
import { localDateKey } from "@4core/core/data";
import { goalPlanState, type GoalPlanConfig, type GoalPlanState } from "@4core/core/goal-plans";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

/**
 * Builds this week of a plan the plan engine made, once the week moves on: the long run grows, a lighter week, a new
 * phase. Same care as the event plans: server data from this launch, never under a live workout, once per week.
 */
export function useEnginePlanSync() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const plan = useActivePlan();
  const live = useLive();
  const tried = useRef<string | null>(null);
  const fresh = plan.isSuccess && plan.isFetchedAfterMount && !plan.isFetching;
  useEffect(() => {
    const saved = plan.data;
    if (!saved || !fresh || live || !readEngineSetup(saved.plan.preferences)) return;
    const week = engineWeekStamp(new Date());
    const key = `${saved.plan.id}:${week}`;
    if (engineStampOf(saved.plan.details) === week || tried.current === key) return;
    tried.current = key;
    refreshEnginePlan(db, saved)
      .then((next) => (next ? client.setQueryData(queryKeys.activePlan(uid), next) : undefined))
      // Offline, or the database is not ready for it yet: the plan on the phone still works.
      .catch(() => undefined);
  }, [plan.data, fresh, live, client, uid]);
}

/**
 * A new plan from the member's saved answers, by this week's engine. Workouts, XP and levels are history, so they stay.
 * A plan they built or edited is never replaced without a yes: the first call says “ask”, the second passes replaceOwn.
 */
export function useRebuildPlan() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (replaceOwn: boolean): Promise<RegenerateOutcome> => regenerateEnginePlan(db, { replaceOwn }),
    onSuccess: (r) => {
      if (r.kind !== "saved") return;
      client.setQueryData(queryKeys.activePlan(uid), r.plan);
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
    },
  });
}

/** Main muscles the active engine plan leaves under their band, and the changes that would fix it. */
export function usePlanShortfall(saved: SavedPlan | null | undefined) {
  const uid = useUid() ?? "-";
  return useQuery({
    queryKey: ["plan-shortfall", uid, saved?.plan.id ?? "-", saved?.plan.updated_at ?? "-"],
    queryFn: () => (saved ? planShortfall(db, saved) : null),
    enabled: !!saved,
    staleTime: Infinity,
  });
}

/** One tap: more days or longer sessions, saved, and the plan made again. Asks first for a plan the member edited. */
export function useApplyPlanFix() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ fix, replaceOwn }: { fix: PlanFix; replaceOwn: boolean }): Promise<RegenerateOutcome> => applyPlanFix(db, fix, { replaceOwn }),
    onSuccess: (r) => {
      if (r.kind !== "saved") return;
      client.setQueryData(queryKeys.activePlan(uid), r.plan);
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
      void client.invalidateQueries({ queryKey: queryKeys.profile(uid) });
    },
  });
}
