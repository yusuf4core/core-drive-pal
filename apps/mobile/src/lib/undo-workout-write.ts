// The delete behind Undo for a workout logged from + Log, with no React Native, so tests/undo-workout-queue.test.ts
// drives it with a real QueryClient. data/undo-workout.ts registers it with the app's own pieces.
//
// It is a workout write like the finish (lib/workout-outbox.ts): in the one workout queue, so it always follows the
// finish; sent only for its own member; tried until the server answers; and remembered on the phone (the outbox's
// undone list), so it is sent again on launch even if the app was killed before it was saved with the cache.
import type { MutationOptions } from "@tanstack/react-query";
import type { WorkoutEntry } from "@4core/core/programmes";
import { afterFailure, REFUSED_TRIES, workoutRetryWait, type SignedInNow } from "@4core/core/workout-outbox";
import { forItsMember, workoutWriteRetry, type WorkoutOutbox } from "./workout-outbox";

export const REMOVE_KEY = ["train", "remove-logged"] as const;

/** `failed` is the words for a refused Undo, made when it was tapped, so a write replayed after a restart has them. */
export type RemoveVars = { uid: string; id: string; failed?: string };

type Deps<V extends { uid: string; entry: WorkoutEntry }> = {
  outbox: WorkoutOutbox<V>;
  signedIn: () => Promise<SignedInNow>;
  /** Deletes the workout and runs game-sync (deleteWorkout in packages/api). A workout the server never had: nothing. */
  remove: (id: string) => Promise<void>;
  /** Takes it out of the reads on the phone at once (lib/undo-workout-cache.ts). */
  hide: (uid: string, id: string) => Promise<void>;
  /** Reads the workouts, XP, streak and cores again once the delete has landed or stopped. */
  refresh: (uid: string) => Promise<unknown>;
  /** The database refused the delete for good: the workout stays, and the member is told. */
  onRefused: (words: string) => void;
  /** For tests: the wait between tries. */
  retryDelay?: (failures: number) => number;
};

export function undoWorkoutDefaults<V extends { uid: string; entry: WorkoutEntry }>({ outbox, signedIn, remove, hide, refresh, onRefused, retryDelay = workoutRetryWait }: Deps<V>): MutationOptions<void, Error, RemoveVars> {
  return {
    // The same queue as the workout writes in data/train.ts, so it never lands before the finish it removes.
    scope: { id: "workout" },
    mutationFn: forItsMember(signedIn, ({ id }: RemoveVars) => remove(id)),
    // Remembered first, at once: the held finish is let go and a queued one does nothing. Then Today, Train, the most
    // recent workouts and Train > History stop counting it, offline too.
    onMutate: async ({ uid, id }: RemoveVars) => {
      const remembered = outbox.undo(uid, id);
      await hide(uid, id);
      await remembered;
    },
    onSuccess: (_d, { id }: RemoveVars) => void outbox.undoneDeleted(id),
    // Only a refusal for good is said (and the workout comes back on the next read). Held for another member: kept,
    // and sent when its own member is signed in again.
    onError: (error, { id, failed }: RemoveVars) => {
      if (afterFailure(REFUSED_TRIES, error) !== "refused") return;
      void outbox.forgetUndone(id);
      if (failed) onRefused(failed);
    },
    onSettled: (_d, _e, { uid }: RemoveVars) => void refresh(uid),
    retry: workoutWriteRetry.retry,
    retryDelay,
  };
}
