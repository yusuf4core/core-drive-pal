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
// it removes nothing. An entry before the removed one keeps its place in the list, so it moves only when the whole list
// does: the page scrolling back, or anything above the list growing or shrinking. Where the list is on screen is
// measured at each tap, so a quick tap on an earlier entry goes only when the list has not moved, and a tap after the
// result showed is a real one too: two removals in a row stay two removals.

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
 * How long after the list has moved a tap can still have been aimed at where an entry was before. Longer than
 * REMOVAL_SEEN_AFTER_MS: a whole list moving is a bigger change than one entry sliding along, and seeing that it moved
 * and aiming again takes a choice, not only a reaction. On the simulator a tap about 0.6 s after the page stopped
 * still landed on the entry that had moved under the finger, so this is 0.7 s.
 */
export const PAGE_MOVE_SEEN_AFTER_MS = 700;

/**
 * How soon after a removal is tapped the page's scroll back has ended, at the latest. The scroll back comes with the
 * redrawn list, which is drawn by REMOVAL_SHOWN_BY_MS at the latest; on the simulator it ran from 0.06 s to 0.22 s after
 * the tap. A scroll whose last step comes later is the member's own (a hand scroll), and never holds a tap. The same
 * bound as REMOVAL_SHOWN_BY_MS: nearly three times what was measured, and no later than the list itself can be redrawn.
 */
export const PAGE_SCROLL_BACK_BY_MS = REMOVAL_SHOWN_BY_MS;

/** The longest a removal that moved the list holds taps, from its tap: the scroll back's latest end, then seen. */
export const PAGE_HOLD_MAX_MS = PAGE_SCROLL_BACK_BY_MS + PAGE_MOVE_SEEN_AFTER_MS;

/**
 * The last water removal: when it was tapped (tapMoment) and, once known, when its result was drawn (`shownAt`).
 * `position`: where the removed entry was in the list on screen (0 first), when known. `listTop`: where the top of the
 * list of entries was on screen when it was tapped (its y in the window, in points), when known.
 */
export type LastRemoval = { tappedAt: number; shownAt: number | null; position?: number | null; listTop?: number | null };

/** A list position that can be compared: a whole number, 0 or more. */
const isPosition = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
/** A measured place on screen that can be compared (it can be above the window's top, so below 0). */
const isPlace = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/**
 * Whether the list of entries is where it was: its top on screen when the last removal was tapped (`topThen`) and now
 * (`topNow`) both measured, and within half a point. Not measured, either of them, is never taken to be still.
 */
export function listStill(topThen?: number | null, topNow?: number | null): boolean {
  return isPlace(topThen) && isPlace(topNow) && Math.abs(topThen - topNow) < 0.5;
}

/**
 * Whether the entry at `tapped` (its place in the list as drawn when it was tapped) is one a removal at `removed` did
 * not move. In the list only the entries after the removed one slide into its place, so an entry before it is where it
 * was as long as the whole list is (listStill: `topThen`, `topNow`). The removed entry itself, anything after it, a
 * position not known or a list that moved or was not measured is never taken to be still.
 */
export function stillAfterRemoval(removed: number | null | undefined, tapped: number | null | undefined, topThen?: number | null, topNow?: number | null): boolean {
  if (!isPosition(removed) || !isPosition(tapped) || tapped >= removed) return false;
  return listStill(topThen, topNow);
}

/**
 * Whether a removal tapped at `tapAt` came before the last removal's result could have been seen (REMOVAL_SEEN_AFTER_MS
 * after it was drawn, or after REMOVAL_SHOWN_BY_MS when it has not been yet), so it removes nothing. Only an entry that
 * may have moved under the finger is held back: one before the removed entry, with the list where it was
 * (stillAfterRemoval, `listTop` measured now), is the entry the member saw there, so it goes at once.
 *
 * When the list moved, or its place is not known, every entry may have moved, and a tap is held until that movement
 * has been seen: PAGE_MOVE_SEEN_AFTER_MS after the later of the result drawn and the scroll back's last step
 * (`scrolledAt`, on the same clock as `tapAt`, counted only when it came within PAGE_SCROLL_BACK_BY_MS of the removal),
 * and never past PAGE_HOLD_MAX_MS from the removal. A scroll in that window counts as the list moving even when the
 * measured place says it did not, so a measurement that has not caught up with a scroll can never let a tap through.
 * A tap from before the last removal, or with no time that can be compared, is a tap the member meant.
 */
export function unseenRemoval(last: LastRemoval | null | undefined, tapAt: number, position?: number | null, listTop?: number | null, scrolledAt?: number | null): boolean {
  if (!last || !Number.isFinite(tapAt) || !Number.isFinite(last.tappedAt)) return false;
  if (tapAt < last.tappedAt) return false;
  // Only the scroll back itself counts: a scroll that ended within PAGE_SCROLL_BACK_BY_MS of the removal. A later one
  // is the member's own.
  const scrollBack = typeof scrolledAt === "number" && Number.isFinite(scrolledAt) && scrolledAt >= last.tappedAt && scrolledAt <= last.tappedAt + PAGE_SCROLL_BACK_BY_MS;
  const moved = scrollBack || !listStill(last.listTop, listTop);
  if (!moved && stillAfterRemoval(last.position, position, last.listTop, listTop)) return false;
  const latest = last.tappedAt + REMOVAL_SHOWN_BY_MS;
  const shown = last.shownAt !== null && Number.isFinite(last.shownAt) ? Math.min(Math.max(last.shownAt, last.tappedAt), latest) : latest;
  let until = shown + REMOVAL_SEEN_AFTER_MS;
  if (moved) {
    const scrolled = scrollBack ? scrolledAt : shown;
    until = Math.max(until, Math.min(Math.max(shown, scrolled) + PAGE_MOVE_SEEN_AFTER_MS, last.tappedAt + PAGE_HOLD_MAX_MS));
  }
  return tapAt < until;
}
