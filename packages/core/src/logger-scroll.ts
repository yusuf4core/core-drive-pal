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
 *
 * With `nameTop` (the rest came with moving on to the next exercise), the move also keeps that exercise's name in view:
 * clearOfRestBarShowingName.
 */
export function clearOfRestBar(o: { buttonsTop: number; buttonsBottom: number; restTop: number; visibleTop: number; offset: number; gap: number; nameTop?: number }): number | null {
  if (o.nameTop !== undefined) return clearOfRestBarShowingName({ ...o, nameTop: o.nameTop });
  const over = o.buttonsBottom + o.gap - o.restTop;
  if (!(over > 0)) return null;
  const room = o.buttonsTop - (o.visibleTop + o.gap);
  const lift = Math.min(over, room);
  return lift > 0 ? Math.max(0, o.offset) + lift : null;
}

/**
 * clearOfRestBar for the rest that comes with moving on to the next exercise (its last set ticked): the same one move,
 * which also keeps the top of the new exercise's card, its name, in view where there is room. At a large text size the list was often still
 * scrolled down where the last exercise's sets were, so the new name sat above what can be seen and the member could
 * not tell which exercise they were on. `nameTop` is the top of the exercise's card on screen now.
 *
 * Start set wins: it is how the member begins the next set, and pressing it ends the rest (startSet), so it never sits
 * under the bar where clearOfRestBar would have cleared it. The name is shown only as far as that allows:
 * - The card from the name down to the buttons fits between the top and the bar, a gap at each end: the buttons rise
 *   just as clearOfRestBar takes them (which keeps the name in view), or, when they are clear already and the name is
 *   above the top, the list moves down just far enough to show the name, which still leaves the buttons clear.
 * - It does not fit (the largest text sizes): exactly clearOfRestBar's move. The name can then be above the top.
 * Null to stay put.
 */
export function clearOfRestBarShowingName(o: { buttonsTop: number; buttonsBottom: number; restTop: number; visibleTop: number; offset: number; gap: number; nameTop: number }): number | null {
  const { nameTop, ...rest } = o;
  const buttonsFirst = clearOfRestBar(rest);
  const fits = nameTop - o.buttonsBottom + o.restTop - o.visibleTop - 2 * o.gap >= 0;
  if (!fits) return buttonsFirst;
  // Fits: a lift up to clear the buttons keeps the name in view, so clearOfRestBar's move stands.
  if (o.buttonsBottom + o.gap - o.restTop > 0) return buttonsFirst;
  // The buttons are clear: only bring the name down into view, if it is above the top.
  const down = o.visibleTop + o.gap - nameTop;
  if (!(down >= 1)) return null;
  const from = Math.max(0, o.offset);
  const y = Math.max(0, from - down);
  return y === from ? null : y;
}

/**
 * How the Focus view keeps the exercise's name in view when the exercise in focus changes: "none" when it has not
 * changed, on the first exercise shown, or when it was opened from Up next (openedExerciseScroll does that one);
 * "withRest" when a new rest comes with the change (ticking the last set), so the rest bar's one move shows the name
 * too (clearOfRestBarShowingName); otherwise "alone", the Up next move (openedExerciseScroll, at once or once the
 * keyboard has closed: openedExerciseScrollWhen). One move, never two.
 */
export function movedOnScroll(o: { before: string | null; now: string | null; fromUpNext: boolean; newRest: boolean }): "none" | "withRest" | "alone" {
  if (o.now === null || o.before === null || o.before === o.now || o.fromUpNext) return "none";
  return o.newRest ? "withRest" : "alone";
}

/** The list's scroll offset, from a view in it: its place in the list (`y`), its top on screen and the list's top. */
export function scrollOffsetOf(o: { y: number; top: number; listTop: number }): number {
  return Math.max(0, o.listTop + o.y - o.top);
}
