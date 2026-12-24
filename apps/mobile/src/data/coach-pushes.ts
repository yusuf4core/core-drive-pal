// Coach pushes on the phone: the three switches and the reminder time, read from and saved on the account. The rules
// are packages/core/src/coach-push.ts; the server queues and sends. Saved on their own, so they never hold up or
// overwrite the other notification switches (lib/prefs.ts).
import { getCoachPushes, getTrainingTimeSlot, saveCoachPushes, type CoachPushSettings } from "@4core/api";
import type { CoachSwitches } from "@4core/core/coach-push";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
export const coachPushKeys = {
  switches: (uid: string) => [uid, "coach-pushes"] as const,
  slot: (uid: string) => [uid, "training-time-slot"] as const,
};

/** The switches, or undefined while loading. available is false until the account has the columns. */
export function useCoachPushes() {
  const uid = useUid();
  return useQuery({ queryKey: coachPushKeys.switches(uid ?? "-"), queryFn: () => getCoachPushes(db), enabled: uid !== null });
}

/** The answer to "When do you usually train?", for the reminder's usual time. */
export function useTrainingTimeSlot() {
  const uid = useUid();
  return useQuery({ queryKey: coachPushKeys.slot(uid ?? "-"), queryFn: () => getTrainingTimeSlot(db), enabled: uid !== null });
}

/** Saves one change at once on screen, and puts it back if the account refuses it. */
export function useSaveCoachPushes() {
  const uid = useUid();
  const client = useQueryClient();
  const key = coachPushKeys.switches(uid ?? "-");
  return useMutation({
    mutationFn: (change: Partial<CoachSwitches>) => saveCoachPushes(db, change),
    onMutate: async (change) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<CoachPushSettings>(key);
      if (before) client.setQueryData<CoachPushSettings>(key, { ...before, ...change });
      return { before };
    },
    onError: (_e, _change, context) => {
      if (context?.before) client.setQueryData(key, context.before);
    },
    onSuccess: (saved) => client.setQueryData(key, saved),
  });
}
