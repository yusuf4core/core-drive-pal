// A number typed into one of the logger's fields (weight, reps). Two rules:
//
// 1. What the field shows is what is saved for that set. Each report from the phone's field that makes a number is
//    saved at once, from that report's own text (never from a copy kept by an earlier render), so nothing that reads
//    the set (the tick, Start set, + and −, Finish, Back, the app going to the background) finds an older value, and
//    keystrokes that arrive faster than the screen redraws are never lost.
// 2. The text in the field is never replaced under the member's cursor while they type. The field is given back
//    exactly the text it last reported. The one exception is a refused keystroke (a digit too many, or over the most a
//    set holds): the field goes back to the text before it, and the cursor is put at the end of that text in the same
//    update, so one Delete then removes one visible character. The member is told why (`why`), once.
// 3. A number box selects its whole number when it is tapped into, and again after + or −, so the next key replaces
//    it (a key typed over the selection is an ordinary report of the new text). A tap inside a field already being
//    typed into puts the cursor where it lands.
//
// Rules 2 and 3 set the selection with the text (`select`). It holds until the phone has reported it back once
// (`seen`): any other cursor the phone reports before then is its own placing as the field opens, however slow the
// phone, and cannot undo it. After that the next different selection is the member's (a tap, an arrow) and lets it
// go at once, and so does any accepted key. HOLD_CAP_MS is only a safety net for a phone that never reports it back.
//
// The typed text belongs to one set and one field (`owner`), so it never shows on another set or exercise.

import { t as tx } from "./i18n.ts";
import { liftDecimals, liftWeightValue, weightToKg, type WeightUnit } from "./units.ts";
import type { SetCount } from "./workout-session.ts";

/** A selection in the field's text: start and end, as React Native's TextInput takes them. */
export type Selection = { start: number; end: number };
/**
 * The field while it is being typed into. `select` is the selection set with the text (null: leave it where the
 * member put it), asked for at `at` (ms); `seen` once the phone has reported that selection back.
 */
export type Typed = { owner: string; text: string; value: number | null; select: Selection | null; at: number; seen: boolean };
/** Why a keystroke was refused: too many decimals, a point in a whole number, more than a set holds, not a number. */
export type Refused = "decimals" | "whole" | "max" | "number";
/** How long the line saying why a key was refused stays (from the last refused key). */
export const REFUSED_NOTE_MS = 2500;
/**
 * The longest a selection set with the text holds before the phone has reported it back. Only a safety net: the hold
 * normally ends as soon as the phone reports it, whatever the phone's speed.
 */
export const HOLD_CAP_MS = 1500;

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

/** Why readTyped refused `raw`: the first rule it breaks (seven digits count as more than a set holds). */
export function whyRefused(raw: string, decimals: number): Refused {
  const normal = raw.replace(",", ".");
  const m = /^(\d*)(?:\.(\d*))?$/.exec(normal);
  if (!m) return "number";
  if (decimals === 0 && normal.includes(".")) return "whole";
  if ((m[2] ?? "").length > decimals) return "decimals";
  return "max";
}

/**
 * A report from the field: the text it now holds. Gives what the field holds next, the number to save (null for none)
 * and why it was refused (null when it was not). Accepted: the field keeps exactly the reported text, and its number
 * is saved, even when it equals the saved one (the save is the same either way, and a render's copy of the saved
 * number may be older than the last report). A key typed over the selected number is accepted the same way: the text
 * is the new number. Refused: the field goes back to the text before (`shownBefore`, what it showed), with the cursor
 * at its end.
 */
export function report(prev: Typed | null, owner: string, raw: string, decimals: number, max: number, shownBefore: string, now = 0): { typed: Typed; commit: number | null; why: Refused | null } {
  const read = readTyped(raw, decimals, max);
  if (read) return { typed: { owner, text: read.text, value: read.value, select: null, at: now, seen: false }, commit: read.value, why: null };
  const mine = prev && prev.owner === owner ? prev : null;
  const back = mine ? mine.text : shownBefore;
  const before = readTyped(back, decimals, Number.POSITIVE_INFINITY);
  return { typed: { owner, text: back, value: before ? before.value : null, select: { start: back.length, end: back.length }, at: now, seen: false }, commit: null, why: whyRefused(raw, decimals) };
}

/** The line for a point typed into a whole-number field, in the words of the field's own label. */
function refusedWhole(field: SetCount): string {
  if (field === "seconds") return tx("screens:logger.index.refusedWholeSeconds");
  if (field === "metres") return tx("screens:logger.index.refusedWholeMetres");
  if (field === "minutes") return tx("screens:logger.index.refusedWholeMinutes");
  if (field === "rounds") return tx("screens:logger.index.refusedWholeRounds");
  if (field === "calories") return tx("screens:logger.index.refusedWholeCalories");
  return tx("screens:logger.index.refusedWhole");
}

/**
 * The line that says why a key was refused, for a weight in `unit`, or for the set's second number by what it counts
 * (reps, seconds, metres, minutes, rounds or calories: setCountKind).
 */
export function refusedText(why: Refused, field: WeightUnit | SetCount): string {
  if (why === "decimals") return tx(field === "lb" ? "screens:logger.index.refusedLbDecimals" : "screens:logger.index.refusedKgDecimals");
  if (why === "whole") return refusedWhole(field === "lb" || field === "kg" ? "reps" : field);
  if (why === "max") return tx("screens:logger.index.refusedMax");
  return tx("screens:logger.index.refusedNumber");
}

/** The field as it is tapped into: its whole number selected, so the next key replaces it. */
export function tappedInto(owner: string, text: string, decimals: number, now = 0): Typed {
  const read = readTyped(text, decimals, Number.POSITIVE_INFINITY);
  return { owner, text, value: read ? read.value : null, select: { start: 0, end: text.length }, at: now, seen: false };
}

const roundTo = (n: number, decimals: number) => {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};

/**
 * The field after + or −, showing `value` at the field's precision (`decimals`), all of it selected, so the next key
 * replaces it, as when the field is tapped into.
 */
export function steppedTo(owner: string, value: number, decimals: number, now = 0): { typed: Typed; commit: number } {
  const shown = roundTo(value, decimals);
  const text = String(shown);
  return { typed: { owner, text, value: shown, select: { start: 0, end: text.length }, at: now, seen: false }, commit: shown };
}

/**
 * + or − on a number kept in the field's own unit (reps): stepped from `value`, kept between 0 and `max`, written at
 * the field's precision. A weight steps the figure it shows instead (stepWeightKg), so a run of presses stays on the
 * step and + then − gives back the same kilos.
 */
export function stepBy(owner: string, value: number, dir: -1 | 1, step: number, max: number, decimals: number, now = 0): { typed: Typed; commit: number } {
  return steppedTo(owner, Math.min(max, Math.max(0, roundTo(value + dir * step, decimals))), decimals, now);
}

/**
 * + or − on a weight: one step from the figure the set shows, stored as a typed figure is (typedWeightKg), between 0
 * and `maxKg`. Stepping the figure, not the kilos, keeps a run of presses on the step: from 45 lb, + reads 50, 55, …
 * 105, never 105.1 (adding 2.268 kg a press and rounding to 0.01 kg let the error build up). + then − gives back
 * exactly the kilos the set held when it opened (`heldKg`). In kilos the figure is the weight, so nothing changes there.
 */
export function stepWeightKg(storedKg: number, unit: WeightUnit, dir: -1 | 1, step: number, maxKg: number, heldKg: number | null = null): number {
  const figure = Math.min(liftWeightValue(maxKg, unit), Math.max(0, roundTo(liftWeightValue(storedKg, unit) + dir * step, liftDecimals(unit))));
  return Math.min(maxKg, Math.round(typedWeightKg(figure, unit, storedKg, heldKg) * 100) / 100);
}

/**
 * The kilos to store for a weight typed into the field. Typing back the figure a set already shows changes nothing:
 * the kilos it holds now, or held when it opened (`heldKg`, so typing it again key by key also gives them back), are
 * kept. 22.25 kg shows as 49.1 lb; typed back, it stays 22.25 kg rather than 22.27, which would read as the same weight
 * but count as heavier. Any other figure is that figure's own conversion, which always shows the same figure again.
 */
export function typedWeightKg(figure: number, unit: WeightUnit, storedKg: number, heldKg: number | null = null): number {
  if (liftWeightValue(storedKg, unit) === figure) return storedKg;
  if (heldKg !== null && liftWeightValue(heldKg, unit) === figure) return heldKg;
  return weightToKg(figure, unit);
}

/** What the field shows for `owner`: its typed text while it is being typed into, otherwise the saved value. */
export function fieldValue(typed: Typed | null, owner: string, savedText: string): string {
  return typed && typed.owner === owner ? typed.text : savedText;
}

/**
 * The selection to set with the text, or undefined to leave it where the member put it: the whole number as the field
 * is tapped into or after + or −, the end of the text after a refused keystroke.
 */
export function fieldSelection(typed: Typed | null, owner: string): Selection | undefined {
  if (!typed || typed.owner !== owner || !typed.select) return undefined;
  return typed.select;
}

/**
 * The phone says the selection is now `to` (none given: let go at once). The selection asked for, reported back,
 * marks it `seen`. Anything else before that is the phone placing the cursor itself as the field opens, however long
 * it takes, so the selection is kept and React Native sets it again. Once seen, the next different selection is the
 * member moving the cursor, and the selection is let go at once. HOLD_CAP_MS after asking, a selection the phone never
 * reported back is let go too, so a phone that never reports it cannot hold the cursor for ever.
 */
export function cursorMoved(typed: Typed | null, to?: Selection, now = 0): Typed | null {
  if (!typed || !typed.select) return typed;
  if (to && to.start === typed.select.start && to.end === typed.select.end) return typed.seen ? typed : { ...typed, seen: true };
  if (to && !typed.seen && now - typed.at < HOLD_CAP_MS) return typed;
  return { ...typed, select: null };
}
