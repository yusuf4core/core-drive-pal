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
