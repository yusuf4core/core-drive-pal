import { saveOnboarding } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useOnboarding } from "@/lib/onboarding";
import { db } from "@/lib/supabase";

/**
 * Once the account made during onboarding is signed in, saves the answers, consents, plan and first
 * glass of water to it, then clears them from the device. Only the account created on this device
 * gets them: signing in to an existing account never overwrites its plan.
 */
export function useSaveOnboarding(session: Session | null) {
  const queryClient = useQueryClient();
  const { answers, accountEmail, ready, finish } = useOnboarding();
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const email = session?.user.email?.toLowerCase() ?? null;
  const uid = session?.user.id ?? null;
  const due = ready && email !== null && accountEmail !== null && accountEmail.toLowerCase() === email;

  useEffect(() => {
    if (!due || state !== "idle") return;
    setState("saving");
    saveOnboarding(db, answers, { localDay: localDateKey() })
      .then(async () => {
        finish();
        if (uid) await queryClient.invalidateQueries({ queryKey: [uid] });
        setState("idle");
      })
      .catch((error: unknown) => {
        if (__DEV__) console.warn("Saving onboarding failed", error);
        setState("failed");
      });
  }, [due, state, answers, finish, queryClient, uid]);

  const retry = useCallback(() => setState("idle"), []);
  return { saving: due && state !== "failed", failed: due && state === "failed", retry };
}
