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

// Removing water entries. When one goes, the entry after it slides into its place about a tenth of a second after the
// tap. A second tap on that place started before the member could have seen that (the entry gone and its Removed
// message drawn) was aimed at the entry they saw, which has already gone: it would remove a drink they never chose. So
// it removes nothing. An entry before the removed one never moves, so a quick tap on it is always the one the member
// meant, and a tap after the result showed is a real one too: two removals in a row stay two removals.

/**
 * The longest a removal's result is waited for. The Removed message shows well within this even on a slow screen (its
 * settle, TOAST_SETTLE_FRAMES, after the entry has gone), so a later tap is never held back by a result that never came
 * (a removal that failed, or a screen that closed).
 */
export const REMOVAL_SHOWN_BY_MS = 600;

/**
 * How long after a removal's result is drawn a tap can still have been aimed before the member saw it. Longer than
 * SEEN_AFTER_MS: seeing the next entry under the finger and moving to tap it takes at least the quickest reaction to
 * something new on screen (about 200 ms) and the touch itself. Measured on the simulator, the Removed message was drawn
 * about 0.1 s after the tap, so two taps up to about 0.35 s apart count as one; a removal after that is a real one. A
 * removal is worth more care than a quick add: a tap held back costs a second tap, a tap let through costs a drink the
 * member did not mean to remove.
 */
export const REMOVAL_SEEN_AFTER_MS = 250;

/**
 * The last water removal: when it was tapped (tapMoment) and, once known, when its result was drawn (`shownAt`).
 * `position`: where the removed entry was in the list on screen (0 first), when known. `listHeight`: how tall the list
 * of entries was when it was tapped, when known.
 */
export type LastRemoval = { tappedAt: number; shownAt: number | null; position?: number | null; listHeight?: number | null };

/** A list position that can be compared: a whole number, 0 or more. */
const isPosition = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
/** A measured height that can be compared. */
const isHeight = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;

/**
 * Whether the entry at `tapped` (its place in the list as drawn when it was touched) is one a removal at `removed` did
 * not move. In the list only the entries after the removed one slide into its place. But the entries are the last
 * thing in the water card: a removal that empties the last row makes the page shorter, and a page scrolled to its end
 * scrolls back, moving every entry, those before the removed one too. So an earlier entry is taken to be still only
 * while the list is as tall as it was when the removal was tapped (`heightThen`, `heightNow`): no row went. A list that
 * got shorter, a height or position not known, the removed entry itself or anything after it is never taken to be still.
 */
export function stillAfterRemoval(removed: number | null | undefined, tapped: number | null | undefined, heightThen?: number | null, heightNow?: number | null): boolean {
  if (!isPosition(removed) || !isPosition(tapped) || tapped >= removed) return false;
  return isHeight(heightThen) && isHeight(heightNow) && Math.abs(heightThen - heightNow) < 0.5;
}

/**
 * Whether a removal tapped at `tapAt` came before the last removal's result could have been seen (REMOVAL_SEEN_AFTER_MS
 * after it was drawn, or after REMOVAL_SHOWN_BY_MS when it has not been yet), so it removes nothing. Only an entry that
 * may have moved under the finger is held back: one the last removal did not move (`position` before the removed one's,
 * with the list, `listHeight` now, as tall as it was: stillAfterRemoval) is the entry the member saw there, so it goes.
 * A tap from before the last removal, or with no time that can be compared, is a tap the member meant.
 */
export function unseenRemoval(last: LastRemoval | null | undefined, tapAt: number, position?: number | null, listHeight?: number | null): boolean {
  if (!last || !Number.isFinite(tapAt) || !Number.isFinite(last.tappedAt)) return false;
  if (tapAt < last.tappedAt) return false;
  if (stillAfterRemoval(last.position, position, last.listHeight, listHeight)) return false;
  const latest = last.tappedAt + REMOVAL_SHOWN_BY_MS;
  const shown = last.shownAt !== null && Number.isFinite(last.shownAt) ? Math.min(Math.max(last.shownAt, last.tappedAt), latest) : latest;
  return tapAt < shown + REMOVAL_SEEN_AFTER_MS;
}
