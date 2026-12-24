// A finished workout stays on the phone until the server has confirmed it. The rules are here; the phone keeps the
// list in apps/mobile/src/lib/workout-outbox.ts and the writes are in apps/mobile/src/data/train.ts.
//
// - A workout write is tried again for as long as the server cannot be reached or did not answer: no connection, a
//   gateway that is down, a session that could not be checked. The wait grows to LONGEST_WAIT_MS and stays there.
// - A write the database itself refused (it answered with a SQLSTATE) is tried REFUSED_TRIES times in all, then the
//   member is told it was not saved.
// - A write queued for one member runs only while that member is signed in on the phone: never for another member,
//   and never after a sign-out, which clears held workouts with every other write waiting on the phone.
// - Until it is confirmed, the phone's copy of a finished workout is the one Today and History show.
import { MemberError, OfflineError } from "./member-error.ts";
import type { WorkoutEntry } from "./programmes.ts";

/** Tries in all for a write the database refused, before the member is told. */
export const REFUSED_TRIES = 3;

/** The longest wait between two tries while the server cannot be reached. */
export const LONGEST_WAIT_MS = 30_000;

/** Thrown by a write that was queued for a member other than the one signed in now (or for anyone, after a sign-out). */
export class HeldForAnotherMember extends Error {
  constructor() {
    super("held for another member");
    this.name = "HeldForAnotherMember";
  }
}

/** The database answered and said no: a MemberError carrying its SQLSTATE. Anything else may still go through. */
export function isRefusal(e: unknown): boolean {
  if (e instanceof OfflineError) return false;
  return e instanceof MemberError && typeof e.code === "string" && e.code.length > 0;
}

/** What happens after a workout write fails: try again, keep it for its member, or tell the member it was refused. */
export type AfterFailure = "retry" | "hold" | "refused";

/** `failures`: how many tries have failed before this one (0 after the first), as React Query counts them. */
export function afterFailure(failures: number, e: unknown): AfterFailure {
  if (e instanceof HeldForAnotherMember) return "hold";
  if (isRefusal(e)) return failures + 1 < REFUSED_TRIES ? "retry" : "refused";
  return "retry";
}

/** Whether to try again: React Query's `retry` for workout writes. */
export function retryWorkoutWrite(failures: number, e: unknown): boolean {
  return afterFailure(failures, e) === "retry";
}

/** The wait before the next try: 1, 2, 4, 8, 16 seconds, then LONGEST_WAIT_MS. */
export function workoutRetryWait(failures: number): number {
  return Math.min(1000 * 2 ** Math.max(0, failures), LONGEST_WAIT_MS);
}

/** A finish kept on the phone until the server confirms it. `vars` is the write exactly as it was queued. */
export type Held<V> = { uid: string; id: string; heldAt: number; vars: V };

/** The list with this finish kept. A finish for a workout already held replaces it and keeps its place. */
export function holdIn<V>(list: readonly Held<V>[], item: Held<V>): Held<V>[] {
  const at = list.findIndex((h) => h.id === item.id && h.uid === item.uid);
  if (at === -1) return [...list, item];
  return list.map((h, i) => (i === at ? { ...item, heldAt: h.heldAt } : h));
}

/** The list without this workout. */
export function releaseFrom<V>(list: readonly Held<V>[], id: string): Held<V>[] {
  return list.filter((h) => h.id !== id);
}

/** The finishes to send again for this member, oldest first, leaving out any already on its way. */
export function toResend<V>(list: readonly Held<V>[], uid: string, onItsWay: (id: string) => boolean): Held<V>[] {
  return list.filter((h) => h.uid === uid && !onItsWay(h.id)).sort((a, b) => a.heldAt - b.heldAt);
}

/**
 * A fresh read of finished workouts with the phone's held finishes put in: a held copy replaces the server's (the
 * server may still have the workout open, or closed at an earlier set), and one the server does not list yet is
 * added when its day is in the read's range. Held workouts go first, newest first, as a finish on the phone puts them.
 */
export function withHeld(fresh: readonly WorkoutEntry[], held: readonly WorkoutEntry[], range?: { from: string; to: string }): WorkoutEntry[] {
  if (!held.length) return fresh as WorkoutEntry[];
  const byId = new Map(held.map((w) => [w.id, w]));
  const inRange = (w: WorkoutEntry) => !range || (w.date >= range.from && w.date <= range.to);
  const listed = new Set(fresh.map((w) => w.id));
  const added = held.filter((w) => !listed.has(w.id) && inRange(w)).reverse();
  return [...added, ...fresh.map((w) => byId.get(w.id) ?? w)];
}
