// Finished workouts kept on the phone until the server confirms them (rules in packages/core/src/workout-outbox.ts).
// No React Native here, so tests/workout-outbox.test.ts drives it with a real QueryClient; lib/held-workouts.ts gives
// it the phone's storage.
//
// The finish is held before it is queued and let go only once finishWorkout has returned. It is sent again on launch,
// when the app comes back to the front and when the phone reconnects, unless a finish for it is already on its way.
// It is kept apart from the saved query cache, which a day without the app, a sign-out or a new cache version drops.
import type { MutationKey, QueryClient } from "@tanstack/react-query";
import { afterFailure, HeldForAnotherMember, holdIn, REFUSED_TRIES, releaseFrom, retryWorkoutWrite, toResend, workoutRetryWait, type Held } from "@4core/core/workout-outbox";
import type { WorkoutEntry } from "@4core/core/programmes";
import { finishOnItsWay } from "./history-refresh";

export type KeyValueStore = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
type FinishVars = { uid: string; entry: WorkoutEntry };

export const OUTBOX_KEY = "fourcore-workout-outbox";

export function workoutOutbox<V extends FinishVars>(store: KeyValueStore, key: string = OUTBOX_KEY) {
  let list: Held<V>[] = [];
  let loading: Promise<void> | null = null;
  // Writes go to storage one after another, so an older list never lands on top of a newer one.
  let writing: Promise<void> = Promise.resolve();
  let cleared = 0;

  const save = () => {
    const text = JSON.stringify(list);
    writing = writing.then(() => store.setItem(key, text)).catch(() => undefined);
    return writing;
  };

  /** Reads the saved list once. Anything held before it was read is kept too. */
  const load = () => {
    const at = cleared;
    loading ??= store
      .getItem(key)
      .then((text) => {
        // Cleared while it was being read: what was read is gone.
        if (at !== cleared) return;
        const saved = text ? (JSON.parse(text) as Held<V>[]) : [];
        let merged = saved;
        for (const h of list) merged = holdIn(merged, h);
        list = merged;
      })
      .catch(() => undefined);
    return loading;
  };

  return {
    load,
    /** Keeps a finish until the server confirms it. Call before the finish is queued. */
    hold(vars: V, now: number = Date.now()): Promise<void> {
      list = holdIn(list, { uid: vars.uid, id: vars.entry.id, heldAt: now, vars });
      return save();
    },
    /** The server has the workout: forget it. */
    release(id: string): Promise<void> {
      if (!list.some((h) => h.id === id)) return Promise.resolve();
      list = releaseFrom(list, id);
      return save();
    },
    /**
     * Forgets every held workout, on the phone and in storage: at sign-out, with the saved cache and the waiting writes
     * in it (clearQueryCache). A list still being read is dropped too.
     */
    clear(): Promise<void> {
      list = [];
      cleared += 1;
      loading = Promise.resolve();
      return save();
    },
    isHeld: (id: string) => list.some((h) => h.id === id),
    /** This member's held workouts, as the phone has them. */
    entries: (uid: string | null) => list.filter((h) => h.uid === uid).map((h) => h.vars.entry),
    /** Sends this member's held finishes again, oldest first, each through the finish's own defaults and queue. */
    async resend(client: QueryClient, mutationKey: MutationKey, uid: string | null): Promise<number> {
      await load();
      if (!uid) return 0;
      const due = toResend(list, uid, finishOnItsWay(client, mutationKey));
      for (const h of due) void client.getMutationCache().build(client, { mutationKey }).execute(h.vars).catch(() => undefined);
      return due.length;
    },
  };
}

export type WorkoutOutbox<V extends FinishVars> = ReturnType<typeof workoutOutbox<V>>;

/** Every workout write (live saves, the finish, discard, feedback): tried again until the server can answer. */
export const workoutWriteRetry = { retry: retryWorkoutWrite, retryDelay: workoutRetryWait } as const;

/**
 * Wraps a write queued for one member so it runs only while that member is signed in: never for another member, and
 * never after a sign-out (which clears it, as clearQueryCache clears every other waiting write). `signedIn` reads the
 * phone's own session (no request). A write stopped here stays held, if it was, and is sent again on the next resend.
 */
export function forItsMember<V extends { uid: string }, R>(signedIn: () => Promise<string | null>, write: (vars: V) => Promise<R>) {
  return async (vars: V): Promise<R> => {
    const now = await signedIn().catch(() => null);
    if (now !== vars.uid) throw new HeldForAnotherMember();
    return write(vars);
  };
}

/**
 * The finish's write: the workout and its sets reach the server, then the held copy is let go. `after` (game-sync,
 * the XP read) runs once the workout is safe, and its result is the mutation's.
 */
export function confirmedFinish<V extends FinishVars, S, R>(outbox: WorkoutOutbox<V>, save: (vars: V) => Promise<S>, after: (saved: S, vars: V) => Promise<R>) {
  return async (vars: V): Promise<R> => {
    const saved = await save(vars);
    await outbox.release(vars.entry.id);
    return after(saved, vars);
  };
}

/** The finish failed for good: refused by the database (let go, and the member is told) or held for another member. */
export function onFinishFailed<V extends FinishVars>(outbox: WorkoutOutbox<V>, onRefused: (entry: WorkoutEntry) => void) {
  return (error: unknown, vars: V) => {
    if (afterFailure(REFUSED_TRIES, error) !== "refused") return;
    void outbox.release(vars.entry.id);
    onRefused(vars.entry);
  };
}
