// A finished workout stays on the phone until the server has confirmed it. The rules are here; the phone keeps the
// list in apps/mobile/src/lib/workout-outbox.ts and the writes are in apps/mobile/src/data/train.ts.
//
// - A workout write is tried again for as long as the server cannot answer it yet: no connection, a timeout, a gateway
//   or database that is down, busy or restarting, a session that cannot be read right now, or any error not known to
//   be a refusal. The wait grows to LONGEST_WAIT_MS and stays there. When in doubt, it waits.
// - Only a refusal, an answer that will be the same next time (isRefusalCode), is tried REFUSED_TRIES times in all,
//   counted apart from the waits (RefusedTry), then the member is told it was not saved. A refusal after which the
//   member is no longer signed in (a sign-out during the write) is held, never reported.
// - Who may send it (sendFor): the member it was queued for, signed in now, sends it. Another member signed in, or
//   nobody at all, never sends or sees it: it is held (a sign-out clears the held list with every other write waiting
//   on the phone). A session that cannot be read right now is neither: the write keeps its place and keeps trying.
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

/** Thrown by a write when the phone cannot read who is signed in right now (an expired token whose refresh failed). */
export class SessionUnreadable extends Error {
  constructor() {
    super("session unreadable");
    this.name = "SessionUnreadable";
  }
}

/** Who is signed in on the phone now: a member, nobody, or not readable right now. */
export type SignedInNow = { uid: string | null } | "unreadable";

/** What a write queued for `owner` does now: send it, hold it (never for another member), or wait and try again. */
export function sendFor(owner: string, now: SignedInNow): "send" | "hold" | "wait" {
  if (now === "unreadable") return "wait";
  return now.uid === owner ? "send" : "hold";
}

/** Postgres answers for a schema that is still arriving (a migration not yet applied): worth waiting for. */
const SCHEMA_ARRIVING = new Set(["42P01", "42703", "42883"]);

/**
 * An answer that will be the same next time, so trying for ever is pointless. Only these refuse a write:
 * - PostgREST PGRST1xx: the request itself is wrong (400-class).
 * - Postgres classes 22 (bad data), 23 (constraints) and 42 (permission and statement errors, row level security
 *   included), except the codes for a table, column or function that is not there yet.
 * - P0001: our own database functions and triggers saying no.
 * Everything else waits: PGRST0xx (connection), PGRST2xx (schema cache), PGRST3xx (JWT), Postgres classes 08
 * (connection), 40 (serialisation, deadlock), 53 (resources), 57 (operator intervention), 58, XX, and any code not
 * listed.
 */
export function isRefusalCode(code: string): boolean {
  if (/^PGRST1\d\d$/.test(code)) return true;
  if (code === "P0001") return true;
  const kind = code.slice(0, 2);
  if (kind === "22" || kind === "23") return true;
  if (kind === "42") return !SCHEMA_ARRIVING.has(code);
  return false;
}

/** The server answered and truly said no to this write. No answer, or any error not known to be a refusal, waits. */
export function isRefusal(e: unknown): boolean {
  if (e instanceof OfflineError) return false;
  return e instanceof MemberError && typeof e.code === "string" && isRefusalCode(e.code);
}

/**
 * A refusal, with how many tries of this write have been refused so far. React Query counts every failure, waits
 * included, so refusals are counted on their own: a refusal is always tried REFUSED_TRIES times before the member is
 * told, however long the write waited before.
 */
export class RefusedTry extends Error {
  constructor(
    readonly refusal: unknown,
    readonly tries: number,
  ) {
    super(refusal instanceof Error ? refusal.message : "refused");
    this.name = "RefusedTry";
  }
}

/** What happens after a workout write fails: try again, keep it for its member, or tell the member it was refused. */
export type AfterFailure = "retry" | "hold" | "refused";

/**
 * `failures`: how many tries have failed before this one (0 after the first), as React Query counts them. A counted
 * refusal (RefusedTry) goes by its own count; a refusal that was not counted falls back on `failures`.
 */
export function afterFailure(failures: number, e: unknown): AfterFailure {
  if (e instanceof HeldForAnotherMember) return "hold";
  if (e instanceof RefusedTry) return e.tries < REFUSED_TRIES ? "retry" : "refused";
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
  // Only the signed-in member's: another member's stay on the phone untouched until they sign in again.
  return list.filter((h) => h.uid === uid && !onItsWay(h.id)).sort((a, b) => a.heldAt - b.heldAt);
}

/**
 * The dates a read of workouts covers, from its key ([member, "workouts", from, to], as Today's week reads are keyed):
 * a held workout is laid only into reads whose own dates contain it. Undefined when the key names no dates.
 */
export function workoutsReadRange(key: readonly unknown[]): { from: string; to: string } | undefined {
  const [, kind, from, to] = key;
  const day = /^\d{4}-\d{2}-\d{2}$/;
  return kind === "workouts" && typeof from === "string" && typeof to === "string" && day.test(from) && day.test(to) ? { from, to } : undefined;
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
