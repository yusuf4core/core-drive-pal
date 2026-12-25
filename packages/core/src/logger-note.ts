// Where the logger's note goes (the line that says why a typed figure was not saved as typed), and how much of it
// shows. It is an overlay: it takes no layout space, lets every tap through and moves nothing, ever (the fields, + and
// −, Start set and the tick stay exactly where the member's thumb expects them). It has two places, both off the
// fields being typed in and off the buttons:
// - "above": over the set's label line and the exercise heading, its bottom just above the fields;
// - "below": under Start set and the tick (or the clock and Done), over the top of the set list.
// When the whole note fits in neither (the largest text with the keypad up), it shows its first sentence alone, the
// one with the figure (“Kept 1,000 reps.”: refusedFigureText in core). A screen reader always hears the whole note.
//
// What can be seen (noteArea): from the bottom of whatever is pinned over the top of the scrolling area (the logger's
// Focus view and List view row, the music panel) to the top of whatever covers its bottom: the keyboard with, from
// iOS 26, the band of its floating Return key (it takes every tap and hides what is under it), or the toolbar before
// that; the rest bar while a rest runs; else the screen's own bottom inset.
//
// Pure: positions are in points, in the window.

export type NotePlace = "above" | "below";

/** A gap between the note and what it sits next to: the fields above which it ends, the buttons under which it starts. */
export const NOTE_GAP = 4;

/** The part of the screen the note can be read in. */
export type NoteArea = { top: number; bottom: number };

export function noteArea(o: {
  /** The top of the scrolling area. */
  scrollTop: number;
  /** The bottom of anything pinned over the top of it (null when there is nothing, or it is not measured). */
  pinnedBottom: number | null;
  windowHeight: number;
  /** The keyboard's height while it is up, else 0. */
  keyboardHeight: number;
  /** What a number pad adds above the keyboard: the floating Return key's band, or the toolbar. */
  returnBand: number;
  bottomInset: number;
  /** The top of the rest bar while a rest runs, else null. */
  restTop: number | null;
}): NoteArea {
  const top = Math.max(o.scrollTop, o.pinnedBottom ?? o.scrollTop);
  let bottom = o.keyboardHeight > 0 ? o.windowHeight - o.keyboardHeight - o.returnBand : o.windowHeight - o.bottomInset;
  if (o.restTop !== null) bottom = Math.min(bottom, o.restTop);
  return { top, bottom };
}

/**
 * Where the note goes and whether it shows its short form. In order: the whole note above if it shows whole there;
 * else the whole note below if it shows whole there; else the short form above if it shows whole there; else the short
 * form below if it shows whole there; else the short form wherever more of it shows (above on a tie, as it covers no
 * set row).
 */
export function notePlace(o: {
  /** The whole note's height, at the member's text size. */
  height: number;
  /** The short form's height (the figure sentence alone); the whole note's when it has no short form. */
  shortHeight: number;
  /** The top of the fields row. */
  fieldsTop: number;
  /** The bottom of the buttons (Start set and the tick, or Done). */
  buttonsBottom: number;
  /** What can be seen (noteArea). */
  area: NoteArea;
}): { place: NotePlace; short: boolean } {
  const roomAbove = o.fieldsTop - NOTE_GAP - o.area.top;
  const roomBelow = o.area.bottom - (o.buttonsBottom + NOTE_GAP);
  if (roomAbove >= o.height) return { place: "above", short: false };
  if (roomBelow >= o.height) return { place: "below", short: false };
  if (roomAbove >= o.shortHeight) return { place: "above", short: true };
  if (roomBelow >= o.shortHeight) return { place: "below", short: true };
  const shown = (room: number) => Math.max(0, Math.min(room, o.shortHeight));
  return { place: shown(roomAbove) >= shown(roomBelow) ? "above" : "below", short: true };
}
