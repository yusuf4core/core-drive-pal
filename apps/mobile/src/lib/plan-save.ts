// Runs the plan save after sign-in and keeps where it stands (rules in core plan-save.ts). Only React here, so a test
// can render it; useSaveOnboarding gives it the save to run.
import { planSaveAfterError, planSaveView, SIGNING_OUT_GRACE_MS, type PlanSaveState } from "@4core/core/plan-save";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * `due`: a save is needed now. `uid`: the signed-in account (a change starts afresh: a failure belongs to the account
 * it happened to). `run`: the save, resolving once it went through.
 */
export function usePlanSave({ due, uid, run, graceMs = SIGNING_OUT_GRACE_MS }: { due: boolean; uid: string | null; run: () => Promise<void>; graceMs?: number }) {
  const [state, setState] = useState<PlanSaveState>("idle");

  const current = useRef(uid);
  useEffect(() => {
    current.current = uid;
    setState("idle");
  }, [uid]);

  useEffect(() => {
    if (!due || state !== "idle") return;
    setState("saving");
    run()
      .then(() => setState("idle"))
      .catch((error: unknown) => {
        // Signed out (or switched account) while saving: not this account's failure.
        if (current.current !== uid) return;
        const next = planSaveAfterError(error);
        // The session already off the phone: the app is signing out. Nothing is logged or shown, and the answers on
        // the phone stay for the next account.
        if (next === "failed") console.error("Saving the plan failed", error);
        setState(next);
      });
  }, [due, state, run, uid]);

  // Never left waiting: if the sign-out has not reached the app in time, the failure shows with Retry.
  useEffect(() => {
    if (state !== "signingOut") return;
    const wait = setTimeout(() => setState("failed"), graceMs);
    return () => clearTimeout(wait);
  }, [state, graceMs]);

  const retry = useCallback(() => setState("idle"), []);
  return { ...planSaveView(due, state), retry, state };
}
