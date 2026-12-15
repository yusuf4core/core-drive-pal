// Fine-tune your plan: what onboarding left for later (session length, best lifts, where an injury is), read from the
// answers saved with the active plan. Answering rebuilds the plan through packages/api (fineTunePlan).
import { fineTunePlan } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { fineTune, readEngineSetup, type FineTune, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { localDateKey } from "@4core/core/data";
import { libraryKeys } from "./library";
import { progressKeys } from "./progress";
import { queryKeys, useActivePlan, useProfile } from "./queries";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

export type FineTuneState = { tune: FineTune; answers: ReturnType<typeof readEngineSetup>; age: number } | null;

/** Null for a plan the engine did not make (an event plan, a custom one): there is nothing to fine-tune. */
export function useFineTune(): FineTuneState {
  const plan = useActivePlan();
  const profile = useProfile();
  return useMemo(() => {
    const setup = plan.data && plan.data.plan.source === "generated" ? readEngineSetup(plan.data.plan.preferences) : null;
    if (!setup || !profile.data) return null;
    const age = ageOn(profile.data.date_of_birth, Date.now());
    return { tune: fineTune(setup.answers, age), answers: setup, age };
  }, [plan.data, profile.data]);
}

/** Saves one answer and rebuilds the plan. "ask": the plan is the member's own, so they confirm first. */
export function useSaveFineTune() {
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  return async (change: Partial<Pick<OnboardingAnswers, "sessionMinutes" | "injuryAnswer" | "injuries" | "bestLifts">>, replaceOwn = false) => {
    const r = await fineTunePlan(db, change, { replaceOwn, localDay: localDateKey() });
    if (r.kind === "saved") {
      client.setQueryData(queryKeys.activePlan(uid), r.plan);
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
      void client.invalidateQueries({ queryKey: ["plan-answers", uid] });
      void client.invalidateQueries({ queryKey: progressKeys.knownLifts(uid) });
    }
    return r;
  };
}
