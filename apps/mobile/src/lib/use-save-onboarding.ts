import { regeneratePlanFromProfile, saveOnboarding } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useOnboarding } from "@/lib/onboarding";
import { usePlanSave } from "@/lib/plan-save";
import { db } from "@/lib/supabase";

/**
 * Makes sure a signed-in member has a plan. The account created on this phone gets the answers
 * kept here (profile, consents, plan, first glass of water), which are then cleared. A member with
 * no plan and no answers here (another phone, or a save that stopped part way) gets one made again
 * from their saved profile. Signing in to an existing account never overwrites its plan.
 * Where the save stands, and what a failure shows, is usePlanSave (lib/plan-save.ts).
 */
export function useSaveOnboarding(session: Session | null, opts: { hasPlan: boolean | undefined }) {
  const queryClient = useQueryClient();
  const { answers, accountEmail, ready, finish } = useOnboarding();
  const email = session?.user.email?.toLowerCase() ?? null;
  const uid = session?.user.id ?? null;
  const fromAnswers = ready && email !== null && accountEmail !== null && accountEmail.toLowerCase() === email;
  const fromProfile = ready && uid !== null && !fromAnswers && opts.hasPlan === false;
  const due = fromAnswers || fromProfile;

  // The answers are cleared (finish) only after a save that went through.
  const run = useCallback(async () => {
    if (fromAnswers) await saveOnboarding(db, answers, { localDay: localDateKey() }).then(() => finish());
    else await regeneratePlanFromProfile(db);
    if (uid) await queryClient.invalidateQueries({ queryKey: [uid] });
  }, [fromAnswers, answers, finish, queryClient, uid]);

  const { saving, failed, retry } = usePlanSave({ due, uid, run });
  return { saving, failed, retry };
}
