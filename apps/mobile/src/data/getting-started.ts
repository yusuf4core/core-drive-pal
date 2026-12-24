// Getting started on Today: the first glass of water, the questions skipped in onboarding and the session length.
// The rules are packages/core (getting-started.ts); what was dismissed is kept on the account (settings.getting_started).
import { addWater, answerSkippedStep, dismissGettingStarted, fineTunePlan, getGettingStarted, putOffUsername, type RegenerateOutcome } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { ageOn } from "@4core/core/game-replay";
import { FIRST_GLASS_ML, gettingStarted, type GettingStarted, type GettingStartedId } from "@4core/core/getting-started";
import { readEngineSetup, type OnboardingAnswers, type SavedEngineAnswers, type SkippableStep } from "@4core/core/onboarding-flow";
import { plannedStrengthMinutes } from "@4core/core/session-length";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { libraryKeys } from "./library";
import { progressKeys } from "./progress";
import { queryKeys, useActivePlan, useProfile } from "./queries";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { FEATURES } from "@/lib/features";

const key = (uid: string) => ["getting-started", uid] as const;
type Saved = Awaited<ReturnType<typeof getGettingStarted>>;

/** What is kept on the account: dismissed items, a skipped username, and whether any water was ever logged. */
export function useGettingStartedState() {
  const uid = useAuth().session?.user.id ?? null;
  return useQuery({ queryKey: key(uid ?? "-"), queryFn: () => getGettingStarted(db), enabled: uid !== null });
}

/** Skip on the username step. */
export function usePutOffUsername() {
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  return async () => {
    const state = await putOffUsername(db);
    client.setQueryData(key(uid), (old: Saved | undefined) => ({ waterLogged: old?.waterLogged ?? false, state }));
  };
}

export type GettingStartedView = GettingStarted & { age: number; answers: Partial<SavedEngineAnswers> } | null;

/** Null for a plan the engine did not make (an event plan, a custom one): there is nothing to set up. */
export function useGettingStarted(): GettingStartedView {
  const plan = useActivePlan();
  const profile = useProfile();
  const saved = useGettingStartedState();
  return useMemo(() => {
    const setup = plan.data && plan.data.plan.source === "generated" ? readEngineSetup(plan.data.plan.preferences) : null;
    if (!setup || !profile.data || !saved.data) return null;
    const age = ageOn(profile.data.date_of_birth, Date.now());
    const view = gettingStarted({ answers: setup.answers, age, plannedMinutes: plannedStrengthMinutes(plan.data!.programme.days), waterLogged: saved.data.waterLogged, hasUsername: Boolean(profile.data.username), state: saved.data.state, plain: FEATURES.onboardingPlainWords });
    return { ...view, age, answers: setup.answers };
  }, [plan.data, profile.data, saved.data]);
}

function useAfterRebuild() {
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  return (r: RegenerateOutcome) => {
    if (r.kind !== "saved") return r;
    client.setQueryData(queryKeys.activePlan(uid), r.plan);
    void client.invalidateQueries({ queryKey: queryKeys.profile(uid) });
    void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
    void client.invalidateQueries({ queryKey: ["plan-answers", uid] });
    void client.invalidateQueries({ queryKey: progressKeys.knownLifts(uid) });
    return r;
  };
}

/** Session length, injuries or best lifts: saves the answer and rebuilds the plan. "ask": the plan is their own. */
export function useSaveFineTune() {
  const after = useAfterRebuild();
  return async (change: Partial<Pick<OnboardingAnswers, "sessionMinutes" | "injuryAnswer" | "injuries" | "bestLifts">>, replaceOwn = false) =>
    after(await fineTunePlan(db, change, { replaceOwn, localDay: localDateKey() }));
}

/** A question skipped in onboarding, answered now: saved, off the list, and the plan rebuilt. */
export function useAnswerSkipped() {
  const after = useAfterRebuild();
  return async (step: SkippableStep, change: Partial<OnboardingAnswers>, replaceOwn = false) =>
    after(await answerSkippedStep(db, step, change, { replaceOwn, localDay: localDateKey() }));
}

export function useDismissGettingStarted() {
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  return async (ids: readonly GettingStartedId[]) => {
    const state = await dismissGettingStarted(db, ids);
    client.setQueryData(key(uid), (old: Saved | undefined) => (old ? { ...old, state } : old));
  };
}

/** The first glass of water: logged today, which earns its XP and starts the streak through game-sync. */
export function useLogFirstWater() {
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  return async () => {
    await addWater(db, localDateKey(), FIRST_GLASS_ML);
    client.setQueryData(key(uid), (old: Saved | undefined) => (old ? { ...old, waterLogged: true } : old));
    void client.invalidateQueries();
  };
}
