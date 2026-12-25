// Where the logger's note goes (the line that says why a typed figure was not saved as typed), and how much of it
// shows. It is an overlay: it takes no layout space, lets every tap through and moves nothing, ever (the fields, + and
// −, Start set and the tick stay exactly where the member's thumb expects them). It has two places, both off the
// fields being typed in and off the buttons:
// - "above": over the set's label line and the exercise heading, its bottom just above the fields;
// - "below": under Start set and the tick (or the clock and Done), over the top of the set list.
// When the whole note fits in neither (the largest text with the keypad up), it shows less: over the ceiling, the
// figure and a short limit (“Kept 32.5 kg. Max 500 kg.”: refusedLimitText); else, or when that does not fit either,
// the figure sentence alone (“Kept 1,000 reps.”: refusedFigureText). A screen reader always hears the whole note.
//
// What can be seen (noteArea): from the bottom of whatever is pinned over the top of the scrolling area (the logger's
// Focus view and List view row, the music panel) to the top of whatever covers its bottom: the keyboard with, from
// iOS 26, the band of its floating Return key (it takes every tap and hides what is under it), or the toolbar before
// that; the rest bar while a rest runs; else the screen's own bottom inset.
//
// Pure: positions are in points, in the window.

import { savedFrom } from "./typed-field.ts";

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
 * What the note shows: the whole note; the middle form, the figure and a short limit (“Kept 32.5 kg. Max 500 kg.”:
 * refusedLimitText, only for a note over the ceiling); or the figure alone (“Kept 32.5 kg.”: refusedFigureText).
 */
export type NoteForm = "whole" | "limit" | "figure";

/**
 * Where the note goes and how much of it shows, the most that shows whole. In order: the whole note above, else below;
 * the middle form (when the note has one) above, else below; the figure alone above, else below; else the figure alone
 * wherever more of it shows (above on a tie, as it covers no set row).
 *
 * Above, the note may cover the set's label, but not the line above it (the coach's line under the exercise name):
 * when a form would show whole above only by reaching over that line, a shorter form that fits over the label alone is
 * shown instead (the middle form, else the figure alone). Only when none does is the longer form shown over the line,
 * as before. `lineAboveBottom` is the bottom of that line; without it, anything above counts as on the label.
 */
export function notePlace(o: {
  /** The whole note's height, at the member's text size. */
  height: number;
  /** The middle form's height, or null when the note has none (any reason but the ceiling). */
  limitHeight?: number | null;
  /** The figure sentence's height; the whole note's when it has no figure. */
  shortHeight: number;
  /** The top of the fields row. */
  fieldsTop: number;
  /** The bottom of the buttons (Start set and the tick, or Done). */
  buttonsBottom: number;
  /** What can be seen (noteArea). */
  area: NoteArea;
  /** The bottom of the line above the set's label (the coach's line), or null when it is not measured. */
  lineAboveBottom?: number | null;
}): { place: NotePlace; form: NoteForm } {
  const roomAbove = o.fieldsTop - NOTE_GAP - o.area.top;
  const roomBelow = o.area.bottom - (o.buttonsBottom + NOTE_GAP);
  // Above, the room that covers the set's label and nothing over it.
  const roomOnLabel = o.lineAboveBottom === null || o.lineAboveBottom === undefined ? roomAbove : Math.min(roomAbove, o.fieldsTop - NOTE_GAP - o.lineAboveBottom);
  const tries = ([["whole", o.height], ["limit", o.limitHeight], ["figure", o.shortHeight]] as const).filter((t): t is readonly [NoteForm, number] => typeof t[1] === "number");
  for (const [i, [form, height]] of tries.entries()) {
    if (roomAbove >= height) {
      if (roomOnLabel >= height) return { place: "above", form };
      // It would reach over the line above the label: a shorter form that sits on the label alone, if one fits.
      const onLabel = tries.slice(i + 1).find(([, h]) => roomOnLabel >= h);
      return { place: "above", form: onLabel ? onLabel[0] : form };
    }
    if (roomBelow >= height) return { place: "below", form };
  }
  const shown = (room: number) => Math.max(0, Math.min(room, o.shortHeight));
  return { place: shown(roomAbove) >= shown(roomBelow) ? "above" : "below", form: "figure" };
}

/**
 * Whether the note stays once its time is up: while the field it is about is still being typed in and shows text that
 * is not what the set holds (999 typed over the ceiling while the set holds 8, or 110.25 lb while it holds 110.2). The
 * field echoes typing until the member leaves it, so the note stays to say why the two differ. It then goes at the
 * member's next key that is not refused, when they leave the field, or on + or −; a key refused for the same reason
 * keeps it, and it is not said again. `text` is what the field shows while focused (null when it is not); `holds` is
 * the figure the set holds, in the field's unit; `decimals` and `max` are the field's (savedFrom in typed-field.ts).
 * An empty field or a lone point shows no figure, so the note goes.
 */
export function noteStays(o: { text: string | null; decimals: number; max: number; holds: number }): boolean {
  if (o.text === null) return false;
  const saved = savedFrom(o.text, o.decimals, o.max);
  if (saved.why !== null) return true;
  return saved.value !== null && saved.value !== o.holds;
}
