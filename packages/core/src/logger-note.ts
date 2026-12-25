// Where the logger's note goes (the line that says why a typed figure was not saved as typed). It is an overlay: it
// takes no layout space, lets every tap through and moves nothing. It has two places, both off the fields being typed
// in and off the buttons:
// - "above": over the set's label line and the exercise heading, its bottom just above the fields;
// - "below": under Start set and the tick (or the clock and Done), over the top of the set list.
// Above is first: it covers neither the fields nor a set row, so never the row being typed in. It goes below when
// above would run past the top of what can be seen (the keyboard scroll can put the fields high, at large text). When
// neither shows it whole, the one that shows more of it. With the keypad up, what can be seen ends above the keyboard
// and, from iOS 26, above the band of its floating Return key, which takes every tap and hides what is under it.
//
// Pure: positions are in points, in the window.

export type NotePlace = "above" | "below";

/** A gap between the note and what it sits next to: the fields above which it ends, the buttons under which it starts. */
export const NOTE_GAP = 4;

export function notePlace(o: {
  /** The note's height, at the member's text size. */
  height: number;
  /** The top of the fields row. */
  fieldsTop: number;
  /** The bottom of the buttons (Start set and the tick, or Done). */
  buttonsBottom: number;
  /** The top of what can be seen: the top of the scrolling area. */
  visibleTop: number;
  /** The bottom of what can be seen: the top of the keyboard and its Return key, or of the screen. */
  visibleBottom: number;
}): NotePlace {
  const roomAbove = o.fieldsTop - NOTE_GAP - o.visibleTop;
  const roomBelow = o.visibleBottom - (o.buttonsBottom + NOTE_GAP);
  if (roomAbove >= o.height) return "above";
  if (roomBelow >= o.height) return "below";
  return roomAbove >= roomBelow ? "above" : "below";
}

/** The bottom of what can be seen: the keyboard's top, less the floating Return key's band (`returnBand`), or the screen's. */
export function visibleBottomOf(o: { windowHeight: number; keyboardHeight: number; returnBand: number; bottomInset: number }): number {
  return o.keyboardHeight > 0 ? o.windowHeight - o.keyboardHeight - o.returnBand : o.windowHeight - o.bottomInset;
}
