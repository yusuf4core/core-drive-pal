// Where the logger scrolls when the member opens another exercise from Up next. Up next sits under the exercise's
// card, so after the tap the list was still scrolled down there, with the new exercise's set and fields out of sight
// above. It scrolls once, at the tap, so the card's top (the exercise name, then the set in progress and its fields)
// is in view; never again after that, so nothing moves once the member starts typing.
//
// Pure: positions are in points.

/**
 * The scroll offset that brings an opened exercise's card into view, or null to stay put (its top already shows).
 * `cardTop` is the card's top on screen now and `visibleTop` the top of the scrolling area there; `cardY` is the card's
 * place in the list (from the list's top) and `gap` the room to leave above it, as the list's own padding.
 */
export function openedExerciseScroll(o: { cardTop: number; visibleTop: number; cardY: number; gap: number }): number | null {
  if (o.cardTop >= o.visibleTop) return null;
  return Math.max(0, o.cardY - o.gap);
}

/**
 * When that one scroll is made. With no keyboard up, at once. With the keyboard up (the last exercise's field was
 * focused), only once the keyboard has finished closing: as it closes, the keyboard-aware list scrolls itself back to
 * where it stood before the keyboard opened, which would undo a scroll made any earlier.
 */
export function openedExerciseScrollWhen(keyboardUp: boolean): "now" | "keyboardClosed" {
  return keyboardUp ? "keyboardClosed" : "now";
}

/**
 * Where the logger scrolls when the rest bar comes up over the set's Start set button (and the tick beside it). At a
 * large text size the bar is tall enough to sit over the button the member presses next, so a quick press after Done
 * landed on −15 s or +15 s instead. The list already leaves the bar's height free at its end, so it scrolls up just
 * far enough for the buttons to sit `gap` above the bar; nothing else moves, and the bar keeps its place.
 *
 * All positions are on screen now, in points: `buttonsTop` and `buttonsBottom` the row with Start set, `restTop` the
 * bar's top, `visibleTop` the top of what can be seen (under the Focus view and List view row). `offset` is how far the
 * list is scrolled now. The buttons never rise above `visibleTop` (plus `gap`): on a screen too short for both, they
 * rise as far as that allows. Null to stay put, when they are already clear of the bar.
 */
export function clearOfRestBar(o: { buttonsTop: number; buttonsBottom: number; restTop: number; visibleTop: number; offset: number; gap: number }): number | null {
  const over = o.buttonsBottom + o.gap - o.restTop;
  if (!(over > 0)) return null;
  const room = o.buttonsTop - (o.visibleTop + o.gap);
  const lift = Math.min(over, room);
  return lift > 0 ? Math.max(0, o.offset) + lift : null;
}

/** The list's scroll offset, from a view in it: its place in the list (`y`), its top on screen and the list's top. */
export function scrollOffsetOf(o: { y: number; top: number; listTop: number }): number {
  return Math.max(0, o.listTop + o.y - o.top);
}
