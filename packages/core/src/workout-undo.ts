// Undo for a workout logged from + Log (Log activity, Log a session, Describe a workout). Pure.
//
// Removing a workout runs game-sync again, so its XP and the streak day it kept go. Badges and streak milestones
// already earned stay (game-sync keeps held badges), as for any removed log.

import { t } from "./i18n.ts";

/**
 * What is said once Undo is tapped (read out by VoiceOver and TalkBack; nothing new on screen), and if the removal
 * fails (a toast). One workout is named; several are counted.
 */
export function workoutUndoLines(titles: readonly string[]): { removed: string; failed: string } {
  const count = titles.length;
  return {
    removed: t("common:workoutUndo.removed", { count, name: titles[0] ?? "" }),
    failed: t("common:workoutUndo.failed", { count }),
  };
}

/** A workout just logged, as far as Undo needs to know. */
export type LoggedWorkout = { feedback: boolean; shared: boolean; imported: boolean; together: boolean };

/** Undo only for a workout nothing else points at: no feedback, not shared, not imported, not trained together. */
export function offersWorkoutUndo(w: LoggedWorkout): boolean {
  return !w.feedback && !w.shared && !w.imported && !w.together;
}

type WithId = { id: string };

/**
 * A cached workout list without one workout, whatever its shape: a plain list, `{ workouts }`, or pages of either
 * (an infinite query). Anything else is returned as it is. Used so an undone workout leaves Today, Train and Train
 * history at once, not when the delete reaches the server.
 *
 * The server's count (`total`, on Train history's first page) goes down by one with it, as the finish put it up by
 * one (upsertIntoPages in history-pages.ts). So History never says one more workout than it shows, and the next read
 * of the most recent workouts finds the count it expects and keeps the pages the member has scrolled through.
 */
export function withoutWorkout<T>(data: T, id: string): T {
  if (Array.isArray(data)) return (data.some((w) => isWithId(w) && w.id === id) ? data.filter((w) => !(isWithId(w) && w.id === id)) : data) as T;
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    if (Array.isArray(o["pages"])) {
      const old = o["pages"] as unknown[];
      const pages = old.map((p) => withoutWorkout(p, id));
      if (pages.every((p, i) => p === old[i])) return data;
      // The first page holds the count. A workout on a later page (whose count is null) brings it down too.
      const first = old[0] as Record<string, unknown> | undefined;
      if (pages[0] === first && first && typeof first === "object" && "total" in first) pages[0] = { ...first, total: countDown(first["total"]) };
      return { ...o, pages } as T;
    }
    if (Array.isArray(o["workouts"])) {
      const workouts = withoutWorkout(o["workouts"], id);
      if (workouts === o["workouts"]) return data;
      return { ...o, workouts, ...("total" in o ? { total: countDown(o["total"]) } : {}) } as T;
    }
  }
  return data;
}

/** A count one lower, never below 0. Anything but a number (null: not known) is left as it is. */
function countDown(total: unknown): unknown {
  return typeof total === "number" ? Math.max(0, total - 1) : total;
}

function isWithId(x: unknown): x is WithId {
  return !!x && typeof x === "object" && typeof (x as WithId).id === "string";
}

/**
 * A workout the member undid, kept on the phone (apps/mobile/src/lib/workout-outbox.ts) so it never comes back:
 * - its finish is never sent again, and one still queued or restored with the saved cache does nothing;
 * - its delete is sent until the server has it, for its own member only, and sent again on launch, on coming back to
 *   the app and on reconnect, even when the app was killed before the delete was saved with the cache.
 * `syncOwed`: the delete has landed but no game-sync for the member has run since, so the server's game rows (XP,
 *   streak, cores, league points) may still count the workout. game-sync is run again for it (launch, reconnect,
 *   coming back to the app) until one succeeds, outside the workout queue.
 * `deletedAt`: when the server confirmed the delete. The record is then kept for UNDONE_KEPT_MS, longer than the
 * saved cache's one day, so a finish restored with an older saved cache still finds it and does nothing.
 */
export type Undone = { uid: string; id: string; at: number; deletedAt?: number; syncOwed?: boolean };

/** How long an undone workout is remembered once its delete has landed. */
export const UNDONE_KEPT_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * How long an undone workout is remembered while its delete has not landed (kept through a sign-out, so the delete is
 * sent when its member signs in again): 30 days from the Undo, then let go, so nothing stays on the phone for good.
 * A delete that lands still keeps its UNDONE_KEPT_MS from then, even past this.
 */
export const UNDONE_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000;

/** The list with this workout undone. Undone again, it keeps its first record (and any confirmed delete). */
export function undoIn(list: readonly Undone[], item: Undone): Undone[] {
  return list.some((u) => u.id === item.id) ? [...list] : [...list, item];
}

/** The server has the delete: game-sync is owed for it until one runs for the member. */
export function undoneDeleted(list: readonly Undone[], id: string, now: number): Undone[] {
  return list.map((u) => (u.id === id && u.deletedAt === undefined ? { ...u, deletedAt: now, syncOwed: true } : u));
}

/**
 * A game-sync for this member, started at `startedAt`, has succeeded. game-sync replays the whole log, so it covers
 * every delete of theirs that had landed when it started; one that landed later still owes its own.
 */
export function undoneSynced(list: readonly Undone[], uid: string, startedAt: number): Undone[] {
  return list.map((u) => (u.uid === uid && u.syncOwed && u.deletedAt !== undefined && u.deletedAt <= startedAt ? { ...u, syncOwed: false } : u));
}

/** Whether this member still owes a game-sync for a delete that has landed. */
export function undoneSyncOwed(list: readonly Undone[], uid: string): boolean {
  return list.some((u) => u.uid === uid && u.syncOwed === true && u.deletedAt !== undefined);
}

/** The database refused the delete for good: the workout stays, so it is no longer undone. */
export function forgetUndone(list: readonly Undone[], id: string): Undone[] {
  return list.filter((u) => u.id !== id);
}

/**
 * Records still needed: a delete not yet confirmed, or a game-sync still owed, for UNDONE_EXPIRES_MS from the Undo; a
 * confirmed delete for UNDONE_KEPT_MS from when it landed.
 */
export function undoneKept(list: readonly Undone[], now: number): Undone[] {
  return list.filter((u) => {
    const withinLimit = now - u.at < UNDONE_EXPIRES_MS;
    if (u.deletedAt === undefined) return withinLimit;
    return now - u.deletedAt < UNDONE_KEPT_MS || (u.syncOwed === true && withinLimit);
  });
}

/** The deletes to send again for this member, oldest first, leaving out confirmed ones and any already on its way. */
export function undoneToSend(list: readonly Undone[], uid: string, onItsWay: (id: string) => boolean): Undone[] {
  return list.filter((u) => u.uid === uid && u.deletedAt === undefined && !onItsWay(u.id)).sort((a, b) => a.at - b.at);
}
