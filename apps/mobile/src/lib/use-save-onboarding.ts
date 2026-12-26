import { quietSignOut, regeneratePlanFromProfile, saveOnboarding } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOnboarding } from "@/lib/onboarding";
import { db } from "@/lib/supabase";

/**
 * Makes sure a signed-in member has a plan. The account created on this phone gets the answers
 * kept here (profile, consents, plan, first glass of water), which are then cleared. A member with
 * no plan and no answers here (another phone, or a save that stopped part way) gets one made again
 * from their saved profile. Signing in to an existing account never overwrites its plan.
 */
export function useSaveOnboarding(session: Session | null, opts: { hasPlan: boolean | undefined }) {
  const queryClient = useQueryClient();
  const { answers, accountEmail, ready, finish } = useOnboarding();
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const email = session?.user.email?.toLowerCase() ?? null;
  const uid = session?.user.id ?? null;
  const fromAnswers = ready && email !== null && accountEmail !== null && accountEmail.toLowerCase() === email;
  const fromProfile = ready && uid !== null && !fromAnswers && opts.hasPlan === false;
  const due = fromAnswers || fromProfile;

  // A new member (or signing out) starts afresh: a failure belongs to the account it happened to.
  const current = useRef(uid);
  useEffect(() => {
    current.current = uid;
    setState("idle");
  }, [uid]);

  useEffect(() => {
    if (!due || state !== "idle") return;
    setState("saving");
    const work = fromAnswers ? saveOnboarding(db, answers, { localDay: localDateKey() }).then(() => finish()) : regeneratePlanFromProfile(db);
    work
      .then(async () => {
        if (uid) await queryClient.invalidateQueries({ queryKey: [uid] });
        setState("idle");
      })
      .catch((error: unknown) => {
        // Signed out (or switched account) while saving: not this account's failure.
        if (current.current !== uid) return;
        // The session's account is gone (deleted, or a reset database): auth signs it out, which changes uid and starts
        // afresh. Not a failure, so nothing is logged or shown, and the answers on the phone stay for the next account.
        if (quietSignOut(error)) return;
        console.error("Saving the plan failed", error);
        setState("failed");
      });
  }, [due, fromAnswers, state, answers, finish, queryClient, uid]);

  const retry = useCallback(() => setState("idle"), []);
  return { saving: due && state !== "failed", failed: due && state === "failed", retry };
}
