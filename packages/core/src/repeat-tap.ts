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
// it removes nothing. An entry before the removed one moves only when the whole page does (a list a row shorter on a
// page at its end), so a quick tap on it is otherwise the one the member meant, and a tap after the result showed is
// a real one too: two removals in a row stay two removals.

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
 * How long after the page has moved a tap can still have been aimed at where an entry was before. Longer than
 * REMOVAL_SEEN_AFTER_MS: a whole page moving is a bigger change than one entry sliding along, and seeing that it moved
 * and aiming again takes a choice, not only a reaction. Counted from the end of the movement. On the simulator a tap
 * about 0.6 s after the page stopped still landed on the entry that had moved under the finger, so this is 0.7 s.
 */
export const PAGE_MOVE_SEEN_AFTER_MS = 700;

/**
 * How soon after a removal is tapped the page's scroll back has ended, at the latest. The scroll back comes with the
 * redrawn list, which is drawn by REMOVAL_SHOWN_BY_MS at the latest; on the simulator it ran from 0.06 s to 0.22 s after
 * the tap. A scroll whose last step comes later is the member's own (a hand scroll), and never holds a tap. The same
 * bound as REMOVAL_SHOWN_BY_MS: nearly three times what was measured, and no later than the list itself can be redrawn.
 */
export const PAGE_SCROLL_BACK_BY_MS = REMOVAL_SHOWN_BY_MS;

/** The longest a removal that scrolled the page back holds taps, from its tap: the scroll back's latest end, then seen. */
export const PAGE_HOLD_MAX_MS = PAGE_SCROLL_BACK_BY_MS + PAGE_MOVE_SEEN_AFTER_MS;

/**
 * The last water removal: when it was tapped (tapMoment) and, once known, when its result was drawn (`shownAt`).
 * `position`: where the removed entry was in the list on screen (0 first), when known. `listHeight`: how tall the list
 * of entries was when it was tapped, when known. `roomBelow`: how far the page could still scroll down when it was
 * tapped (pageRoomBelow), when known.
 */
export type LastRemoval = { tappedAt: number; shownAt: number | null; position?: number | null; listHeight?: number | null; roomBelow?: number | null };

/** A list position that can be compared: a whole number, 0 or more. */
const isPosition = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
/** A measured height that can be compared. */
const isHeight = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;

/** What the page's scroll view last said: how far it is scrolled, how tall its content and itself are, any inset. */
export type PageMetrics = { offset?: number | null; contentHeight?: number | null; viewHeight?: number | null; insetBottom?: number | null };

/**
 * How far the page can still scroll down (0 at its end), or null when not known. Only a list that gets shorter by more
 * than this makes the page scroll back. The inset the phone adds for the tab bar is not reported, so this can only be
 * less than the real room, never more: a page near its end counts as at it.
 */
export function pageRoomBelow(p: PageMetrics | null | undefined): number | null {
  if (!p) return null;
  const { offset, contentHeight, viewHeight } = p;
  if (typeof offset !== "number" || !Number.isFinite(offset) || !isHeight(contentHeight) || !isHeight(viewHeight)) return null;
  const inset = typeof p.insetBottom === "number" && Number.isFinite(p.insetBottom) && p.insetBottom > 0 ? p.insetBottom : 0;
  return contentHeight + inset - viewHeight - offset;
}

/**
 * Whether a removal makes the page scroll back: the list of entries is now shorter (`heightThen`, `heightNow`) by more
 * than the page could still scroll down when the removal was tapped (`roomBelow`). Then every entry moves, those before
 * the removed one too. Room not known counts as none (the page at its end). Heights not known: no.
 */
export function pageScrollsBack(heightThen?: number | null, heightNow?: number | null, roomBelow?: number | null): boolean {
  if (!isHeight(heightThen) || !isHeight(heightNow)) return false;
  const shorter = heightThen - heightNow;
  if (shorter < 0.5) return false;
  const room = typeof roomBelow === "number" && Number.isFinite(roomBelow) ? roomBelow : 0;
  return room < shorter - 0.5;
}

/**
 * Whether the entry at `tapped` (its place in the list as drawn when it was touched) is one a removal at `removed` did
 * not move. In the list only the entries after the removed one slide into its place. An earlier entry moves only when
 * the page does: the entries are the last thing in the water card, so a removal that empties the last row makes the
 * page shorter, and a page with less room below than that scrolls back (pageScrollsBack). So an earlier entry is still
 * while the list is as tall as it was when the removal was tapped (`heightThen`, `heightNow`), or shorter with the page
 * having room below to spare (`roomBelow`), as at the largest text sizes, where every entry is a row of its own. A
 * height or position not known, a list that grew, the removed entry itself or anything after it is never taken to be still.
 */
export function stillAfterRemoval(removed: number | null | undefined, tapped: number | null | undefined, heightThen?: number | null, heightNow?: number | null, roomBelow?: number | null): boolean {
  if (!isPosition(removed) || !isPosition(tapped) || tapped >= removed) return false;
  if (!isHeight(heightThen) || !isHeight(heightNow)) return false;
  if (Math.abs(heightThen - heightNow) < 0.5) return true;
  return heightNow < heightThen && !pageScrollsBack(heightThen, heightNow, roomBelow);
}

/**
 * Whether a removal tapped at `tapAt` came before the last removal's result could have been seen (REMOVAL_SEEN_AFTER_MS
 * after it was drawn, or after REMOVAL_SHOWN_BY_MS when it has not been yet), so it removes nothing. Only an entry that
 * may have moved under the finger is held back: one the last removal did not move (`position` before the removed one's,
 * with the list, `listHeight` now, as tall as it was, or shorter with the page having room to spare: stillAfterRemoval)
 * is the entry the member saw there, so it goes. When the removal made the page scroll back (pageScrollsBack), every
 * entry moved, and a tap is held until that movement has ended and been seen: PAGE_MOVE_SEEN_AFTER_MS after the later
 * of the result drawn and the scroll back's last step (`scrolledAt`, on the same clock as `tapAt`, counted only when it
 * came within PAGE_SCROLL_BACK_BY_MS of the removal), and never past PAGE_HOLD_MAX_MS from the removal. A tap
 * from before the last removal, or with no time that can be compared, is a tap the member meant.
 */
export function unseenRemoval(last: LastRemoval | null | undefined, tapAt: number, position?: number | null, listHeight?: number | null, scrolledAt?: number | null): boolean {
  if (!last || !Number.isFinite(tapAt) || !Number.isFinite(last.tappedAt)) return false;
  if (tapAt < last.tappedAt) return false;
  if (stillAfterRemoval(last.position, position, last.listHeight, listHeight, last.roomBelow)) return false;
  const latest = last.tappedAt + REMOVAL_SHOWN_BY_MS;
  const shown = last.shownAt !== null && Number.isFinite(last.shownAt) ? Math.min(Math.max(last.shownAt, last.tappedAt), latest) : latest;
  let until = shown + REMOVAL_SEEN_AFTER_MS;
  if (pageScrollsBack(last.listHeight, listHeight, last.roomBelow)) {
    // Only the scroll back itself counts: a scroll that ended within PAGE_SCROLL_BACK_BY_MS of the removal. A later one
    // is the member's own, and the hold never runs past PAGE_HOLD_MAX_MS from the removal.
    const scrollBack = typeof scrolledAt === "number" && Number.isFinite(scrolledAt) && scrolledAt >= last.tappedAt && scrolledAt <= last.tappedAt + PAGE_SCROLL_BACK_BY_MS;
    const scrolled = scrollBack ? scrolledAt : shown;
    until = Math.max(until, Math.min(Math.max(shown, scrolled) + PAGE_MOVE_SEEN_AFTER_MS, last.tappedAt + PAGE_HOLD_MAX_MS));
  }
  return tapAt < until;
}
