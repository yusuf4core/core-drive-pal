// Undo for a workout logged from + Log (Log activity, Log a session, Describe a workout): removes exactly that workout
// through deleteWorkout in packages/api, which runs game-sync again. It shares the workout queue with the finish, so
// an Undo made at once, or offline, never lands before the save it removes. Which workouts may offer Undo is
// offersWorkoutUndo in core (workout-undo.ts).
import { t } from "@/lib/i18n";
import { deleteWorkout } from "@4core/api";
import type { WorkoutEntry } from "@4core/core/programmes";
import { offersWorkoutUndo, withoutWorkout, workoutUndoLines, type LoggedWorkout } from "@4core/core/workout-undo";
import { useMutation, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { AccessibilityInfo } from "react-native";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";
import { refreshTodayProgress } from "./fuel";
import { queryKeys } from "./queries";

/** `failed` is the words for a failed Undo, made when it was tapped, so a write replayed after a restart has them. */
type RemoveVars = { uid: string; id: string; failed?: string };

/**
 * Says a failed Undo. Set from the root toast (which outlives any sheet) each time a log sheet uses Undo: the sheet
 * has closed by the time a delete fails, so a callback passed to mutate there would never run.
 */
let reportFailure: ((message: string) => void) | null = null;

const REMOVE = ["train", "remove-logged"] as const;
/** The same queue as the workout writes in data/train.ts. */
const WORKOUT_SCOPE = { id: "workout" };
const PLAIN: LoggedWorkout = { feedback: false, shared: false, imported: false, together: false };

/** Registered with the other writes, before the saved cache is restored, so a queued Undo knows how to run. */
export function registerUndoWorkoutMutations(client: QueryClient) {
  client.setMutationDefaults(REMOVE, {
    scope: WORKOUT_SCOPE,
    mutationFn: ({ id }: RemoveVars) => deleteWorkout(db, id),
    onMutate: async ({ uid, id }: RemoveVars) => {
      // Today, Train and its history stop counting it straight away, offline too.
      for (const queryKey of [[uid, "workouts"], [uid, "train"]]) {
        await client.cancelQueries({ queryKey });
        for (const [key] of client.getQueriesData({ queryKey })) client.setQueryData(key, (old: unknown) => withoutWorkout(old, id));
      }
    },
    // In the defaults, not the call, so it runs after the sheet has gone. The workout is back on the next read.
    onError: (_e, { failed }: RemoveVars) => {
      if (failed) reportFailure?.(failed);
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
 * Says a workout was logged, with Undo when offersWorkoutUndo allows it. Call it after the finish has been queued, as
 * the sheet closes: the toast stays 8 seconds, and with VoiceOver on until it is used or dismissed (Toast in @/ui).
 * No haptic on Undo, as for food and water. Once tapped, the removal is read out (VoiceOver, TalkBack): the workout
 * leaves Today and Train at once, so nothing new is shown.
 */
export function useLoggedWorkoutToast() {
  const uid = useAuth().session?.user.id ?? "-";
  const toast = useToast();
  const { mutate: remove } = useMutation<void, Error, RemoveVars>({ mutationKey: REMOVE });
  reportFailure = (message) => toast(message, "error");
  return useCallback(
    (message: string, entries: WorkoutEntry[], log: LoggedWorkout = PLAIN) => {
      if (!entries.length || !offersWorkoutUndo(log)) return toast(message);
      toast(message, "default", {
        afterSheet: true,
        action: {
          label: t("screens:data.fuel.undo"),
          onPress: () => {
            const lines = workoutUndoLines(entries.map((e) => e.title));
            for (const entry of entries) remove({ uid, id: entry.id, failed: lines.failed });
            AccessibilityInfo.announceForAccessibility(lines.removed);
          },
        },
      });
    },
    [toast, remove, uid],
  );
}
