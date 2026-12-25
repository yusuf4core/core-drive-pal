// Where the logger's note goes (the line that says why a typed figure was not saved as typed). It is an overlay: it
// takes no layout space, lets every tap through and moves nothing. It has two places, both off the fields being typed
// in and off the buttons:
// - "above": over the set's label line and the exercise heading, its bottom just above the fields;
// - "below": under Start set and the tick (or the clock and Done), over the top of the set list.
// Above is first: it covers neither the fields nor a set row, so never the row being typed in. It goes below when above
// would not show it whole. The note leads with the figure (“Kept 1,000 reps.”), so when neither place shows it whole
// it goes below as long as its first line shows there: placed above, the part cut off would be that start.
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

export function notePlace(o: {
  /** The note's height, at the member's text size. */
  height: number;
  /** The top of the fields row. */
  fieldsTop: number;
  /** The bottom of the buttons (Start set and the tick, or Done). */
  buttonsBottom: number;
  /** What can be seen (noteArea). */
  area: NoteArea;
  /** The height of the note's first line, which holds the figure (0 when not known). */
  firstLine?: number;
}): NotePlace {
  const roomAbove = o.fieldsTop - NOTE_GAP - o.area.top;
  const roomBelow = o.area.bottom - (o.buttonsBottom + NOTE_GAP);
  if (roomAbove >= o.height) return "above";
  if (roomBelow >= o.height) return "below";
  // Neither shows it whole. Below, its start shows, and the start is the figure: below if at least that line fits.
  // Above, the top is what is cut off, so only if below shows nothing of it and above shows more.
  if (roomBelow >= Math.max(1, o.firstLine ?? 0)) return "below";
  return roomAbove > roomBelow ? "above" : "below";
}
