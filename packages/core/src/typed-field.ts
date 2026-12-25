// A number typed into one of the logger's fields (weight, reps). Two rules:
//
// 1. What the field shows is what is saved for that set. Each report from the phone's field that makes a number is
//    saved at once, from that report's own text (never from a copy kept by an earlier render), so nothing that reads
//    the set (the tick, Start set, + and −, Finish, Back, the app going to the background) finds an older value, and
//    keystrokes that arrive faster than the screen redraws are never lost.
// 2. The text in the field is never replaced under the member's cursor while they type. The field is given back
//    exactly the text it last reported. The one exception is a refused keystroke (a digit too many, or over the most a
//    set holds): the field goes back to the text before it, and the cursor is put at the end of that text in the same
//    update, so one Delete then removes one visible character.
//
// The typed text belongs to one set and one field (`owner`), so it never shows on another set or exercise.

/** The field while it is being typed into. `restore` counts refused keystrokes since the last accepted one. */
export type Typed = { owner: string; text: string; value: number | null; restore: number };

/**
 * The text read as a number, or null to refuse it. `decimals` is the most digits allowed after the point: 1 for
 * pounds, 2 for kilos (liftDecimals), 0 for reps. `max` is the most a set holds in the field's unit, so a set is never
 * capped to a number other than the one typed. A comma counts as a point. `value` is null for "" or a lone point.
 */
export function readTyped(raw: string, decimals: number, max: number): { text: string; value: number | null } | null {
  // Accepted text is exactly what the field reported (a space is refused, never removed), so the field is never given
  // back a different text without the cursor being set.
  const text = raw;
  const normal = text.replace(",", ".");
  if (normal === "" || normal === ".") return { text, value: null };
  const pattern = decimals > 0 ? new RegExp(`^\\d{0,6}(\\.\\d{0,${decimals}})?$`) : /^\d{0,6}$/;
  if (!pattern.test(normal)) return null;
  const value = Number(normal);
  if (!Number.isFinite(value) || value > max) return null;
  return { text, value };
}

/**
 * A report from the field: the text it now holds. Gives what the field holds next and the number to save (null for
 * none). Accepted: the field keeps exactly the reported text, and its number is saved, even when it equals the saved
 * one (the save is the same either way, and a render's copy of the saved number may be older than the last report).
 * Refused: the field goes back to the text before (`shownBefore`, what it showed), with `restore` counted up.
 */
export function report(prev: Typed | null, owner: string, raw: string, decimals: number, max: number, shownBefore: string): { typed: Typed; commit: number | null } {
  const read = readTyped(raw, decimals, max);
  if (read) return { typed: { owner, text: read.text, value: read.value, restore: 0 }, commit: read.value };
  const mine = prev && prev.owner === owner ? prev : null;
  const back = mine ? mine.text : shownBefore;
  const before = readTyped(back, decimals, Number.POSITIVE_INFINITY);
  return { typed: { owner, text: back, value: before ? before.value : null, restore: (mine?.restore ?? 0) + 1 }, commit: null };
}

/**
 * + or −: the new number, stepped from the value shown and kept between 0 and `max`. While the field is being typed
 * into, it shows the new number with the cursor at its end (the text changed under the cursor, so the cursor is set).
 */
export function stepBy(owner: string, value: number, dir: -1 | 1, step: number, max: number): { typed: Typed; commit: number } {
  const next = Math.min(max, Math.max(0, Math.round((value + dir * step) * 100) / 100));
  return { typed: { owner, text: String(next), value: next, restore: 1 }, commit: next };
}

/** What the field shows for `owner`: its typed text while it is being typed into, otherwise the saved value. */
export function fieldValue(typed: Typed | null, owner: string, savedText: string): string {
  return typed && typed.owner === owner ? typed.text : savedText;
}

/**
 * The cursor to set with the text, or undefined to leave it where the member put it. Only after a refused keystroke:
 * the end of the text the field went back to.
 */
export function fieldSelection(typed: Typed | null, owner: string): { start: number; end: number } | undefined {
  if (!typed || typed.owner !== owner || typed.restore === 0) return undefined;
  return { start: typed.text.length, end: typed.text.length };
}

/** After the cursor moved (by the member, or as the field settled): stop setting it. */
export function cursorMoved(typed: Typed | null): Typed | null {
  return typed && typed.restore > 0 ? { ...typed, restore: 0 } : typed;
}
