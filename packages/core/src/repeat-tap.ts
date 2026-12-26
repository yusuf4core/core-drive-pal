// A second tap on the same quick add (Fuel's Glass or Bottle) that the member made before the first one's result was
// on screen. While the phone is busy (just after signing in, or opening the app), a tap can wait a second before the
// app answers it; a member who sees nothing happen taps again, and both taps then arrive together. The second one is
// a repeat of the first, not a second drink. A tap made after the result showed is always a real one: two glasses in
// a row stay two glasses.

/**
 * How long after a result is drawn a tap can still have been started before the member saw it: a frame to draw it,
 * and well under the quickest reaction to something new on screen (about 200 ms).
 */
export const SEEN_AFTER_MS = 100;

/** A tap time from the phone further than this ahead of the app's clock is not on the same clock: the app's own is used. */
const CLOCK_AHEAD_MS = 50;
/** A tap time from the phone further than this behind the app's clock is not on the same clock either. */
const CLOCK_BEHIND_MS = 10_000;

/**
 * When the tap happened, on the app's clock (`now`, from `performance.now()`). The phone stamps each touch on its own
 * clock (`native`, the press event's timestamp), which on iPhone is the same clock. Anything that does not look like
 * the same clock (missing, not a number, ahead of now, or long before it) falls back to now, the moment the app
 * handled the tap, so a stamp from another clock can never hold back a real tap.
 */
export function tapMoment(native: number | null | undefined, now: number): number {
  if (typeof native !== "number" || !Number.isFinite(native)) return now;
  if (native > now + CLOCK_AHEAD_MS || native < now - CLOCK_BEHIND_MS) return now;
  return Math.min(native, now);
}

/** The last quick add: what was added (`key`, such as the day and the amount) and when its result was drawn. */
export type LastQuickAdd = { key: string; shownAt: number };

/**
 * Whether this tap repeats the last quick add without the member having seen it: the same thing, tapped before its
 * result could have been seen (SEEN_AFTER_MS after it was drawn). Such a tap adds nothing more. Anything else, a
 * different amount or a tap after the result showed, is a tap the member meant.
 */
export function unseenRepeat(last: LastQuickAdd | null | undefined, tap: { key: string; at: number }): boolean {
  if (!last || last.key !== tap.key) return false;
  if (!Number.isFinite(last.shownAt) || !Number.isFinite(tap.at)) return false;
  return tap.at < last.shownAt + SEEN_AFTER_MS;
}
