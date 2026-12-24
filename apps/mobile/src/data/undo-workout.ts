// Undo for a workout logged from + Log (Log activity, Log a session, Describe a workout): removes exactly that workout
// through deleteWorkout in packages/api, which runs game-sync again. It shares the workout queue with the finish, so
// an Undo made at once, or offline, never lands before the save it removes, and it is never dropped: an undone
// workout never comes back (lib/undo-workout-write.ts). Which logs offer Undo is offersUndo in
// core (keep-streak.ts, with food and water), which asks offersWorkoutUndo (workout-undo.ts) for a workout.
import { t } from "@/lib/i18n";
import { deleteWorkout, syncGame } from "@4core/api";
import type { WorkoutEntry } from "@4core/core/programmes";
import { offersUndo } from "@4core/core/keep-streak";
import { workoutUndoLines, type LoggedWorkout } from "@4core/core/workout-undo";
import { useMutation, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { AccessibilityInfo } from "react-native";
import { useAuth } from "@/lib/auth";
import { holdForUndo, undoneSettled, undoneWorkoutLanded, undoneWorkoutsSynced, undoOfferGone, undoTapped } from "@/lib/celebrations";
import { heldWorkouts, type HeldFinish } from "@/lib/held-workouts";
import { refreshAfterRemove, removeFromWorkoutCaches } from "@/lib/undo-workout-cache";
import { REMOVE_KEY, undoGameSync, undoWorkoutDefaults, type RemoveVars, type UndoWorkoutDeps } from "@/lib/undo-workout-write";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";
import { refreshTodayProgress } from "./fuel";
import { queryKeys } from "./queries";
import { signedIn } from "./train";

/**
 * Says a refused Undo. Set from the root toast (which outlives any sheet) each time a log sheet uses Undo: the sheet
 * has closed by the time a delete is refused, so a callback passed to mutate there would never run.
 */
let reportFailure: ((message: string) => void) | null = null;

const REMOVE = REMOVE_KEY;
const PLAIN: LoggedWorkout = { feedback: false, shared: false, imported: false, together: false };

/**
 * Registered with the other writes, before the saved cache is restored, so a queued Undo knows how to run. A workout
 * write like the finish (lib/undo-workout-write.ts): for its own member, tried until the server answers, and sent
 * again from the phone's undone list on launch, on coming back to the app and on reconnect (lib/query.tsx).
 */
export function registerUndoWorkoutMutations(client: QueryClient) {
  client.setMutationDefaults(REMOVE, undoWorkoutDefaults(undoWorkoutDeps(client)));
}

/** game-sync still owed after an undone workout's delete landed: run on launch, return to the app and reconnect. */
export function resyncAfterUndo(client: QueryClient) {
  return undoGameSync(undoWorkoutDeps(client));
}

function undoWorkoutDeps(client: QueryClient): UndoWorkoutDeps<HeldFinish> {
  return {
    outbox: heldWorkouts,
    signedIn,
    // game-sync apart from the queued write, as the finish does, so a failing one never holds later workout writes.
    remove: (id) => deleteWorkout(db, id, { sync: false }),
    sync: () => syncGame(db),
    hide: (uid, id) => removeFromWorkoutCaches(client, uid, id),
    // The badges and XP celebrations look at ([uid, "earned"]) too, so they are read back before the hold ends.
    refresh: (uid) =>
      Promise.allSettled([refreshAfterRemove(client, uid), client.invalidateQueries({ queryKey: queryKeys.gameState(uid) }), client.invalidateQueries({ queryKey: [uid, "earned"] })]).then(() => refreshTodayProgress(client, uid)),
    // In the defaults, not the call, so it runs after the sheet has gone. The workout is back on the next read.
    onRefused: (words) => reportFailure?.(words),
    celebrations: { landed: undoneWorkoutLanded, synced: undoneWorkoutsSynced, kept: (uid, id) => undoneSettled(uid, [id], true) },
  };
}

/**
 * Says a workout was logged, with Undo when offersUndo allows it. Call it after the finish has been queued, as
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
      if (!entries.length || !offersUndo({ kind: "workout", ...log })) return toast(message);
      // What the workout earns waits until Undo has gone, and is never celebrated if Undo is used (lib/celebrations.ts).
      const ids = entries.map((e) => e.id);
      holdForUndo(uid, ids);
      toast(message, "default", {
        afterSheet: true,
        onGone: () => undoOfferGone(ids),
        action: {
          label: t("screens:data.fuel.undo"),
          onPress: () => {
            undoTapped(uid, ids);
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
