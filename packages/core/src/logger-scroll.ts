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
 * - The buttons are under the bar: exactly clearOfRestBar's move. Where the card from the name down to the buttons
 *   fits between the top and the bar, a gap at each end, that lift keeps the name in view; where it does not (the
 *   largest text sizes), the name can be above the top.
 * - The buttons are clear and the name is above the top: the list moves down to show the name, but never further than
 *   leaves the buttons `gap` above the bar. Where the card fits, that shows the name; where it does not, the card comes
 *   down as far as the buttons allow, so what sits above them (the set's fields, “Set 1 of 3”, the reps to aim for)
 *   shows, and only the top of the card stays above the top.
 * Null to stay put.
 */
export function clearOfRestBarShowingName(o: { buttonsTop: number; buttonsBottom: number; restTop: number; visibleTop: number; offset: number; gap: number; nameTop: number }): number | null {
  const { nameTop, ...rest } = o;
  const over = o.buttonsBottom + o.gap - o.restTop;
  // Under the bar (or not measured): the buttons win, as clearOfRestBar takes them.
  if (!(over <= 0)) return clearOfRestBar(rest);
  // The buttons are clear: bring the name down into view, if it is above the top, by no more than keeps them clear.
  const down = Math.min(o.visibleTop + o.gap - nameTop, -over);
  if (!(down >= 1)) return null;
  const from = Math.max(0, o.offset);
  const y = Math.max(0, from - down);
  return y === from ? null : y;
}

/**
 * Where the logger scrolls when the member switches between Focus view and List view (the two tabs, the options menu,
 * or a set row in List view). The two views are of different lengths and the list kept its offset, so at a large text
 * size Focus view opened at the bottom of Up next with the exercise the member is on out of sight above, and List view
 * could open with the open exercise below. One move, at the switch, with no animation (the whole view has just
 * changed): the open exercise's card in view by the rules of the rest bar's move (clearOfRestBarShowingName), so Start
 * set and the tick (`buttons`, the open set's row) sit clear above `bottom` and the name shows where there is room.
 * `bottom` is the rest bar's top while a rest runs, otherwise the bottom of what can be seen. With no set to start
 * (every set done), the card's top is brought into view. Null to stay put (the card already shows).
 */
export function viewSwitchScroll(o: { cardTop: number; buttons: { top: number; bottom: number } | null; bottom: number; visibleTop: number; offset: number; gap: number }): number | null {
  if (o.buttons) {
    return clearOfRestBarShowingName({ buttonsTop: o.buttons.top, buttonsBottom: o.buttons.bottom, restTop: o.bottom, visibleTop: o.visibleTop, offset: o.offset, gap: o.gap, nameTop: o.cardTop });
  }
  const top = o.visibleTop + o.gap;
  if (!(o.cardTop < top || o.cardTop > o.bottom - o.gap)) return null;
  const from = Math.max(0, o.offset);
  const y = Math.max(0, from + o.cardTop - top);
  return Math.abs(y - from) < 1 ? null : y;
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
