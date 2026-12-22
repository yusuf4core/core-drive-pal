// Undo for a workout logged from + Log (Log activity, Log a session, Describe a workout): removes exactly that workout
// through deleteWorkout in packages/api, which runs game-sync again. It shares the workout queue with the finish, so
// an Undo made at once, or offline, never lands before the save it removes. Which logs may offer Undo is offersUndo
// in core (keep-streak.ts).
import { t } from "@/lib/i18n";
import { deleteWorkout } from "@4core/api";
import { offersUndo, type JustLogged } from "@4core/core/keep-streak";
import type { WorkoutEntry } from "@4core/core/programmes";
import { useMutation, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";
import { refreshTodayProgress } from "./fuel";
import { queryKeys } from "./queries";

type RemoveVars = { uid: string; id: string };

const REMOVE = ["train", "remove-logged"] as const;
/** The same queue as the workout writes in data/train.ts. */
const WORKOUT_SCOPE = { id: "workout" };

/** Registered with the other writes, before the saved cache is restored, so a queued Undo knows how to run. */
export function registerUndoWorkoutMutations(client: QueryClient) {
  client.setMutationDefaults(REMOVE, {
    scope: WORKOUT_SCOPE,
    mutationFn: ({ id }: RemoveVars) => deleteWorkout(db, id),
    onMutate: async ({ uid, id }: RemoveVars) => {
      // Today and Train stop counting it straight away, offline too.
      await client.cancelQueries({ queryKey: [uid, "workouts"] });
      for (const [key] of client.getQueriesData<WorkoutEntry[]>({ queryKey: [uid, "workouts"] })) {
        client.setQueryData<WorkoutEntry[]>(key, (old) => (Array.isArray(old) ? old.filter((w) => w.id !== id) : old));
      }
    },
    onSettled: (_d, _e, { uid }: RemoveVars) => {
      void Promise.allSettled([
        client.invalidateQueries({ queryKey: [uid, "workouts"] }),
        client.invalidateQueries({ queryKey: [uid, "train"] }),
        client.invalidateQueries({ queryKey: queryKeys.gameState(uid) }),
      ]).then(() => refreshTodayProgress(client, uid));
    },
    retry: 3,
  });
}

/**
 * Says a workout was logged, with Undo when offersUndo allows it. Call it after the finish has been queued. The toast
 * stays 5 seconds, and with VoiceOver on until it is used or dismissed (Toast in @/ui).
 */
export function useLoggedWorkoutToast() {
  const uid = useAuth().session?.user.id ?? "-";
  const toast = useToast();
  const { mutate: remove } = useMutation<void, Error, RemoveVars>({ mutationKey: REMOVE });
  return useCallback(
    (message: string, entries: WorkoutEntry[], log: Extract<JustLogged, { kind: "workout" }> = { kind: "workout", feedback: false, shared: false, imported: false, together: false }) => {
      if (!entries.length || !offersUndo(log)) return toast(message);
      toast(message, "default", {
        action: {
          label: t("screens:data.fuel.undo"),
          onPress: () => {
            for (const entry of entries) remove({ uid, id: entry.id }, { onError: () => toast(t("errors:data.fuel.couldNotTryAgain", { what: t("screens:data.fuel.undoThat") }), "error") });
            haptic.warning();
          },
        },
      });
    },
    [toast, remove, uid],
  );
}
