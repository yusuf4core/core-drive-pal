// Finished workouts kept on the phone until the server confirms them (rules in packages/core/src/workout-outbox.ts).
// No React Native here, so tests/workout-outbox.test.ts drives it with a real QueryClient; lib/held-workouts.ts gives
// it the phone's storage.
//
// The finish is held before it is queued and let go only once finishWorkout has returned. It is sent again on launch,
// when the app comes back to the front and when the phone reconnects, unless a finish for it is already on its way.
// It is kept apart from the saved query cache, which a day without the app or a new cache version drops. A sign-out
// clears it, with the saved cache and every write waiting in it (clearQueryCache).
import type { MutationKey, QueryClient } from "@tanstack/react-query";
import { afterFailure, HeldForAnotherMember, holdIn, isRefusal, REFUSED_TRIES, RefusedTry, releaseFrom, retryWorkoutWrite, sendFor, SessionUnreadable, toResend, workoutRetryWait, type Held, type SignedInNow } from "@4core/core/workout-outbox";
import type { WorkoutEntry } from "@4core/core/programmes";
import { forgetUndone, undoIn, undoneDeleted, undoneKept, undoneSynced, undoneSyncOwed, undoneToSend, type Undone } from "@4core/core/workout-undo";
import { finishOnItsWay, showFinishedInCache } from "./history-refresh";

export type KeyValueStore = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> };

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
type FinishVars = { uid: string; entry: WorkoutEntry };

export const OUTBOX_KEY = "fourcore-workout-outbox";

/**
 * Thrown by a finish while the undone list cannot be read right now (the phone's storage failing): it keeps its place
 * in the queue and tries again, as for an unreadable session, rather than send a workout that may have been undone.
 */
export class UndoneUnreadable extends Error {
  constructor() {
    super("undone list unreadable");
    this.name = "UndoneUnreadable";
  }
}

/**
 * Workouts the member undid (rules in core workout-undo.ts), under their own key. Kept through a sign-out, for their
 * own member only, for at most 30 days from the Undo (UNDONE_EXPIRES_MS): a delete is sent only while that member is
 * signed in, and a finish that reached the server before the sign-out is still taken away when they come back.
 * Cleared when the account is deleted on this phone. A change made before the saved list is read is laid onto it.
 * Text that is not a list is kept aside under its own key (as the held list does) and read as nothing undone.
 */
function undoneList(store: KeyValueStore, key: string) {
  let items: Undone[] = [];
  let loaded = false;
  let loading: Promise<void> | null = null;
  let early: Array<(l: Undone[]) => Undone[]> = [];
  let writing: Promise<void> = Promise.resolve();
  let cleared = 0;
  const load = () => {
    if (loaded) return Promise.resolve();
    loading ??= (async () => {
      const at = cleared;
      let text: string | null;
      try {
        text = await store.getItem(key);
      } catch {
        loading = null;
        return;
      }
      let saved: Undone[] = [];
      if (text) {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          // Falls through: kept aside below.
        }
        if (Array.isArray(parsed)) saved = parsed as Undone[];
        else {
          try {
            await store.setItem(`${key}:unreadable`, text);
          } catch {
            loading = null;
            return;
          }
        }
      }
      // Cleared while it was being read: what was read is gone.
      if (at !== cleared) return;
      items = undoneKept(
        early.reduce((l, f) => f(l), saved),
        Date.now(),
      );
      early = [];
      loaded = true;
    })();
    return loading;
  };
  const save = () => {
    writing = writing
      .then(async () => {
        await load();
        if (loaded) await store.setItem(key, JSON.stringify(items));
      })
      .catch(() => undefined);
    return writing;
  };
  return {
    load,
    /** Read from the phone (or cleared). Until then nothing undone is known. */
    readable: () => loaded,
    get: () => items,
    /** Changes the list at once (so a finish about to be sent sees it), then saves it once the saved one is read. */
    update(change: (l: Undone[]) => Undone[]): Promise<void> {
      items = change(items);
      if (!loaded) early.push(change);
      return save();
    },
    /** Forgets every undone workout, and the copy kept aside: when the account is deleted on this phone. */
    clear(): Promise<void> {
      items = [];
      early = [];
      cleared += 1;
      loading = Promise.resolve();
      loaded = true;
      return Promise.all([save(), store.removeItem(`${key}:unreadable`).catch(() => undefined)]).then(() => undefined);
    },
  };
}

/** A delete for this workout still on its way to the server. */
function deleteOnItsWay(client: QueryClient, mutationKey: MutationKey) {
  return (id: string) => client.getMutationCache().findAll({ mutationKey, status: "pending" }).some((m) => (m.state.variables as { id?: string } | undefined)?.id === id);
}

export function workoutOutbox<V extends FinishVars>(store: KeyValueStore, key: string = OUTBOX_KEY) {
  const undone = undoneList(store, `${key}:undone`);
  let list: Held<V>[] = [];
  // Released since the start, so a saved list read late never brings back a workout the server already has.
  const gone = new Set<string>();
  let loading: Promise<void> | null = null;
  // True once the saved list has been read (or cleared). Until then nothing is written over it.
  let loaded = false;
  // Writes go to storage one after another, so an older list never lands on top of a newer one.
  let writing: Promise<void> = Promise.resolve();
  let cleared = 0;
  // The first resend: until it has queued every held finish, no live save is queued (afterFirstResend).
  let firstResend: () => void = () => undefined;
  const firstResent = new Promise<void>((done) => (firstResend = done));
  // One read of who is signed in at a time, shared by every resend that asks while it waits.
  let reading: Promise<string | null> | null = null;
  // The game-sync owed after an undone workout's delete, while one runs (resyncOwed): one at a time.
  let resyncing: Promise<void> | null = null;
  const memberWhenReadable = (who: () => Promise<SignedInNow>, sleep: (ms: number) => Promise<void>) =>
    (reading ??= (async () => {
      for (let tries = 0; ; tries += 1) {
        const now = await who().catch((): SignedInNow => "unreadable");
        if (now !== "unreadable") return now.uid;
        await sleep(workoutRetryWait(tries));
      }
    })().finally(() => {
      reading = null;
    }));

  /** The saved list; null when it cannot be read right now. Unreadable text is kept under its own key first. */
  const readSaved = async (): Promise<Held<V>[] | null> => {
    let text: string | null;
    try {
      text = await store.getItem(key);
    } catch {
      return null;
    }
    if (!text) return [];
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed as Held<V>[];
    } catch {
      // Falls through: kept below.
    }
    try {
      await store.setItem(`${key}:unreadable`, text);
      return [];
    } catch {
      return null;
    }
  };

  /** Reads the saved list until a read succeeds. Anything held before it was read is kept too. */
  const load = () => {
    if (loaded) return Promise.resolve();
    loading ??= (async () => {
      const at = cleared;
      const saved = await readSaved();
      // Cleared while it was being read: what was read is gone.
      if (at !== cleared) return;
      if (saved === null) {
        // Not readable now: read again next time, and write nothing over it meanwhile.
        loading = null;
        return;
      }
      let merged = saved.filter((h) => !gone.has(h.id));
      for (const h of list) merged = holdIn(merged, h);
      list = merged;
      loaded = true;
    })();
    return loading;
  };

  /** Writes the list, only once the saved one has been read, so a failed read never leads to a write that loses one. */
  const save = () => {
    writing = writing
      .then(async () => {
        if (!loaded) await load();
        if (!loaded) return;
        await store.setItem(key, JSON.stringify(list));
      })
      .catch(() => undefined);
    return writing;
  };

  return {
    load,
    /** Keeps a finish until the server confirms it. Call before the finish is queued. */
    hold(vars: V, now: number = Date.now()): Promise<void> {
      gone.delete(vars.entry.id);
      list = holdIn(list, { uid: vars.uid, id: vars.entry.id, heldAt: now, vars });
      return save();
    },
    /** The server has the workout: forget it. */
    release(id: string): Promise<void> {
      gone.add(id);
      if (!list.some((h) => h.id === id)) return loaded ? Promise.resolve() : save();
      list = releaseFrom(list, id);
      return save();
    },
    /**
     * Forgets every held workout, on the phone and in storage: at sign-out, with the saved cache and the waiting writes
     * in it (clearQueryCache). A list still being read is dropped too, and so is a copy kept aside as unreadable.
     */
    clear(): Promise<void> {
      list = [];
      cleared += 1;
      loading = Promise.resolve();
      loaded = true;
      return Promise.all([save(), store.removeItem(`${key}:unreadable`).catch(() => undefined)]).then(() => undefined);
    },
    isHeld: (id: string) => list.some((h) => h.id === id),
    /** This member's held workouts, as the phone has them. */
    entries: (uid: string | null) => list.filter((h) => h.uid === uid).map((h) => h.vars.entry),
    /** The same, once the saved list has been read: for a read that may land before it, at launch. */
    async entriesOnceRead(uid: string | null): Promise<WorkoutEntry[]> {
      await load();
      return list.filter((h) => h.uid === uid).map((h) => h.vars.entry);
    },
    /**
     * Queues the signed-in member's held finishes again, oldest first, each through the finish's own defaults and queue.
     * Another member's stay on the phone untouched (never queued, so nothing is written under their name), until they
     * sign in again or a sign-out clears them. While who is signed in cannot be read, it reads again on the growing
     * wait and queues nothing until it can. The first resend to finish, at launch, also opens afterFirstResend.
     */
    async resend(client: QueryClient, mutationKey: MutationKey, who: () => Promise<SignedInNow>, sleep: (ms: number) => Promise<void> = wait): Promise<number> {
      const uid = await memberWhenReadable(who, sleep);
      try {
        await load();
        if (!uid) return 0;
        const due = toResend(list, uid, finishOnItsWay(client, mutationKey));
        for (const h of due) void client.getMutationCache().build(client, { mutationKey }).execute(h.vars).catch(() => undefined);
        return due.length;
      } finally {
        firstResend();
      }
    },
    /**
     * Lays the signed-in member's held workouts into the reads already loaded (showFinishedInCache): after the saved
     * cache is restored, whose reads may be from before a finish, and stay so while the phone is offline. Oldest first,
     * so the newest ends on top. Nothing when who is signed in cannot be read, or nobody is.
     */
    async showHeld(client: QueryClient, who: () => Promise<SignedInNow>): Promise<number> {
      const now = await who().catch((): SignedInNow => "unreadable");
      if (now === "unreadable" || !now.uid) return 0;
      await load();
      const mine = [...list].filter((h) => h.uid === now.uid).sort((a, b) => a.heldAt - b.heldAt);
      for (const h of mine) await showFinishedInCache(client, now.uid, h.vars.entry);
      return mine.length;
    },
    /**
     * Runs `queue` once the launch resend has queued the member's held finishes, so a live save (which closes any other
     * open workout on the server) always queues behind them. While the session cannot be read, a live save could not
     * run anyway (forItsMember), so holding it here costs nothing.
     */
    afterFirstResend: <T>(queue: () => T): Promise<T> => firstResent.then(queue),
    /**
     * The member undid this workout: its held finish is let go at once (never sent again, never laid into a read), and
     * it is remembered as undone, so a finish still queued, or restored with the saved cache, does nothing.
     */
    undo(uid: string, id: string, now: number = Date.now()): Promise<void> {
      const remembered = undone.update((l) => undoIn(l, { uid, id, at: now }));
      // As release: gone, so a saved list read late never brings it back.
      gone.add(id);
      list = releaseFrom(list, id);
      return Promise.all([remembered, save()]).then(() => undefined);
    },
    /** Undone, once the saved undone list has been read. While it cannot be read right now: UndoneUnreadable. */
    async isUndone(id: string): Promise<boolean> {
      await undone.load();
      if (!undone.readable()) throw new UndoneUnreadable();
      return undone.get().some((u) => u.id === id);
    },
    /** Forgets every undone workout: the account was deleted on this phone, so there is nothing left to delete. */
    clearUndone: () => undone.clear(),
    /** The server has the delete. */
    undoneDeleted: (id: string, now: number = Date.now()) => undone.update((l) => undoneKept(undoneDeleted(l, id, now), now)),
    /** The database refused the delete for good: the workout stays. */
    forgetUndone: (id: string) => undone.update((l) => forgetUndone(l, id)),
    /**
     * Queues again the signed-in member's deletes the server has not confirmed, each through the delete's own defaults
     * and the one workout queue. Like resend: only for the member signed in, and while who is signed in cannot be read,
     * it reads again on the growing wait first.
     */
    async resendUndone(client: QueryClient, mutationKey: MutationKey, who: () => Promise<SignedInNow>, sleep: (ms: number) => Promise<void> = wait): Promise<number> {
      const uid = await memberWhenReadable(who, sleep);
      await undone.load();
      if (!uid) return 0;
      const due = undoneToSend(undone.get(), uid, deleteOnItsWay(client, mutationKey));
      for (const u of due) void client.getMutationCache().build(client, { mutationKey }).execute({ uid: u.uid, id: u.id }).catch(() => undefined);
      return due.length;
    },
    /** A game-sync for this member, started at `startedAt`, succeeded: deletes that had landed by then owe none. */
    undoneSynced: (uid: string, startedAt: number) => undone.update((l) => undoneKept(undoneSynced(l, uid, startedAt), Date.now())),
    /**
     * Runs `run` (game-sync for the member, lib/undo-workout-write.ts) when the member signed in still owes one after an
     * undone workout's delete landed: on launch, on coming back to the app and on reconnect, until one succeeds. Never
     * in the workout queue and never a delete again; one at a time. Like resend: only for the member signed in, and
     * while who is signed in cannot be read, it reads again on the growing wait first.
     */
    async resyncOwed(who: () => Promise<SignedInNow>, run: (uid: string) => Promise<unknown>, sleep: (ms: number) => Promise<void> = wait): Promise<boolean> {
      const uid = await memberWhenReadable(who, sleep);
      await undone.load();
      if (!uid || resyncing || !undoneSyncOwed(undone.get(), uid)) return false;
      resyncing = run(uid)
        .then(() => undefined, () => undefined)
        .finally(() => {
          resyncing = null;
        });
      return true;
    },
  };
}

export type WorkoutOutbox<V extends FinishVars> = ReturnType<typeof workoutOutbox<V>>;

/** Every workout write (live saves, the finish, discard, feedback): tried again until the server can answer. */
export const workoutWriteRetry = { retry: retryWorkoutWrite, retryDelay: workoutRetryWait } as const;

/**
 * Wraps a write queued for one member (rules in core sendFor). Its own member signed in: it runs. Another member, or
 * nobody: it stops for good (HeldForAnotherMember), never sent or shown for them; a held copy stays held, and a sign-out
 * has already cleared it. Who is signed in cannot be read right now (an expired token whose refresh failed): it keeps
 * its place in the queue and tries again on the growing wait (SessionUnreadable).
 *
 * A refusal is checked against the session again, since it may come from the session and not the workout: a token that
 * expired during the write and could not be refreshed (row level security, 42501) waits; a sign-out during the write
 * holds, so a signed-out phone is never told about a workout. Otherwise it is counted for this write (RefusedTry), apart
 * from the waits, so it is always tried REFUSED_TRIES times before the member is told.
 */
export function forItsMember<V extends { uid: string }, R>(signedIn: () => Promise<SignedInNow>, write: (vars: V) => Promise<R>) {
  // Refusals so far, per write. Every try of a write gets the same vars.
  const refusals = new WeakMap<V, number>();
  const stepNow = async (uid: string) => sendFor(uid, await signedIn().catch((): SignedInNow => "unreadable"));
  return async (vars: V): Promise<R> => {
    const step = await stepNow(vars.uid);
    if (step === "wait") throw new SessionUnreadable();
    if (step === "hold") throw new HeldForAnotherMember();
    try {
      const result = await write(vars);
      refusals.delete(vars);
      return result;
    } catch (e) {
      if (!isRefusal(e)) throw e;
      const after = await stepNow(vars.uid);
      if (after === "wait") throw new SessionUnreadable();
      if (after === "hold") throw new HeldForAnotherMember();
      const tries = (refusals.get(vars) ?? 0) + 1;
      refusals.set(vars, tries);
      throw new RefusedTry(e, tries);
    }
  };
}

/**
 * The finish's write: the workout and its sets reach the server, then the held copy is let go. `after` (game-sync,
 * the XP read) runs once the workout is safe, and its result is the mutation's. A workout the member has undone is
 * never sent: its held copy is let go, null, and nothing else happens (its delete follows in the same queue).
 */
export function confirmedFinish<V extends FinishVars, S, R>(outbox: WorkoutOutbox<V>, save: (vars: V) => Promise<S>, after: (saved: S, vars: V) => Promise<R>) {
  return async (vars: V): Promise<R | null> => {
    if (await outbox.isUndone(vars.entry.id)) {
      // Let go of any held copy still here (its release may not have been saved), so it is not sent or drawn again.
      await outbox.release(vars.entry.id);
      return null;
    }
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
