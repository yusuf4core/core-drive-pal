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

export type UndoWorkoutDeps<V extends { uid: string; entry: WorkoutEntry }> = {
  outbox: WorkoutOutbox<V>;
  signedIn: () => Promise<SignedInNow>;
  /**
   * Deletes the workout, without game-sync (deleteWorkout with sync: false). A workout the server never had: nothing.
   * game-sync is never part of the queued write: a game-sync that fails would be tried again for ever, in front of
   * every later workout write.
   */
  remove: (id: string) => Promise<void>;
  /** game-sync, once the delete has landed (syncGame in packages/api), as the finish runs it. */
  sync: () => Promise<unknown>;
  /** Takes it out of the reads on the phone at once (lib/undo-workout-cache.ts). */
  hide: (uid: string, id: string) => Promise<void>;
  /** Reads the workouts, XP, streak and cores again once the delete has landed (after game-sync) or stopped. */
  refresh: (uid: string) => Promise<unknown>;
  /** The database refused the delete for good: the workout stays, and the member is told. */
  onRefused: (words: string) => void;
  /**
   * What the undone workout earned is held back from celebration (lib/celebrations.ts) until a game-sync that started
   * after its delete landed has succeeded and the reads have been taken again; a refused delete lets it go as kept.
   */
  celebrations?: {
    landed: (uid: string, id: string) => void;
    synced: (uid: string, startedAt: number) => void;
    kept: (uid: string, id: string) => void;
  };
  /** For tests: the wait between tries. */
  retryDelay?: (failures: number) => number;
};

/**
 * game-sync for a member after an undone workout's delete has landed, outside the workout queue, only for that member
 * (forItsMember). Once it succeeds, every delete of theirs that had landed when it started owes none (undoneSynced in
 * core); if it fails, or the app is killed first, the record still owes one and it runs again on launch, on coming back
 * to the app and on reconnect (resyncOwed), so the game rows never keep counting a deleted workout. Says nothing. The
 * reads are taken again either way.
 */
export function undoGameSync<V extends { uid: string; entry: WorkoutEntry }>({ outbox, signedIn, sync, refresh, celebrations }: Pick<UndoWorkoutDeps<V>, "outbox" | "signedIn" | "sync" | "refresh" | "celebrations">) {
  const forMember = forItsMember(signedIn, async (_vars: { uid: string }) => sync());
  return async (uid: string): Promise<void> => {
    const startedAt = Date.now();
    let synced = false;
    try {
      await forMember({ uid });
      synced = true;
      await outbox.undoneSynced(uid, startedAt);
    } catch {
      // Still owed: run again on the next launch, return to the app or reconnect.
    }
    await refresh(uid).catch(() => undefined);
    // Read back: what the undone workouts earned is no longer true, so nothing of it is celebrated.
    if (synced) celebrations?.synced(uid, startedAt);
  };
}

export function undoWorkoutDefaults<V extends { uid: string; entry: WorkoutEntry }>({ outbox, signedIn, remove, sync, hide, refresh, onRefused, celebrations, retryDelay = workoutRetryWait }: UndoWorkoutDeps<V>): MutationOptions<void, Error, RemoveVars> {
  const gameSync = undoGameSync({ outbox, signedIn, sync, refresh, ...(celebrations ? { celebrations } : {}) });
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
    // Landed: game-sync is owed (undoneDeleted marks it) and runs outside the queue, so later workout writes never
    // wait for it. If it fails it runs again (undoGameSync), and the reads are taken again either way.
    onSuccess: (_d, { uid, id }: RemoveVars) => {
      // Before the game-sync starts, so that sync counts as covering it.
      celebrations?.landed(uid, id);
      void outbox.undoneDeleted(id).then(() => gameSync(uid));
    },
    // Only a refusal for good is said (and the workout comes back on the next read). Held for another member: kept,
    // and sent when its own member is signed in again.
    onError: (error, { uid, id, failed }: RemoveVars) => {
      const refused = afterFailure(REFUSED_TRIES, error) === "refused";
      // Refused: the workout stays, so once read back, what it earned is the member's to celebrate.
      void refresh(uid).catch(() => undefined).then(() => refused && celebrations?.kept(uid, id));
      if (!refused) return;
      void outbox.forgetUndone(id);
      if (failed) onRefused(failed);
    },
    retry: workoutWriteRetry.retry,
    retryDelay,
  };
}
