// A number typed into one of the logger's fields (weight, reps and the other counts). The contract, kept small:
//
// 1. The field shows what the member typed. While it is focused it is given back exactly the text it last reported:
//    nothing is refused, trimmed or rewritten, and the app never reads or sets the cursor (the platform's own
//    selectTextOnFocus is the only selecting). The app sets the field's text itself only when the set is shown (the
//    saved value), when the member presses + or − (the stepped figure) and on blur (the saved value, tidied).
// 2. What is saved is a pure function of that text (savedFrom), applied on every report, so the tick, Start set,
//    Finish, Back or the app going away always find the latest typing:
//    - a number in range at the unit's precision is saved exactly;
//    - more decimals than the unit shows are ignored (110.25 lb saves 110.2), and a note says why and what was saved
//      (“Kept” when that is the figure the set already had);
//    - more than a set holds, or not a number, is not saved, and a note says why and what the set kept: the figure it
//      held when the field was last tapped (moved only by the member's own + or −), never a figure only passed through
//      on the way; or, when the member typed a figure over the old one and let it stand for a second before the next
//      key, that figure (52.5, then 110, a look, then 1100 keeps 110; 80000 typed in one go over 6 keeps 6:
//      refusedKeeps, SETTLED_MS);
//    - an empty field, or a lone point, goes back to that held figure without a note.
//    The held figure is taken afresh from the set as it is stored now (the live workout, never a render's copy) each
//    time the field takes focus or is touched, and after + or −. A touch counts as well as a focus: a platform may
//    move the cursor in a field it never reported losing (Android, a quick tap from one field to the next), and the
//    member still means “the weight it had when I tapped”. Weight 200, type 1, tap reps, tap the weight, type 1351:
//    the set goes back to 1, never to 200.
// 3. The set row shows what is saved at every moment; after blur the field shows it too.
//
// The typed text belongs to one set and one field (`owner`), so it never shows on, or saves to, another set.

import { formatNumber, t as tx } from "./i18n.ts";
import { unitAmount } from "./tracking.ts";
import { liftDecimals, liftWeightValue, weightToKg, type WeightUnit } from "./units.ts";
import type { SetCount } from "./workout-session.ts";

/** The field while it is being typed into: exactly the text it last reported, for one set's field (`owner`). */
export type Typed = { owner: string; text: string };
/**
 * Why the text is not saved as typed: too many decimals (the extra digits are ignored), a point in a whole number
 * (ignored the same way), more than a set holds, or not a number (neither of those is saved).
 */
export type Refused = "decimals" | "whole" | "max" | "number";
/** How long the line saying why stays (from the last report that needed it). */
export const REFUSED_NOTE_MS = 2500;
/** How long it stays once the member's text is large enough to wrap it onto a second line. */
export const REFUSED_NOTE_LONG_MS = 4000;
/** The phone's text size (font scale) from which the note is held longer: 1.35 times the default or more. */
export const LONG_NOTE_FONT_SCALE = 1.35;
/**
 * How long the note stays, from the phone's font scale: 2.5 seconds reads one line, 4 seconds two. Wrapping itself is
 * not measured (that needs a layout pass after the timer starts); a large text size is what wraps it.
 */
export function refusedNoteMs(fontScale: number): number {
  return fontScale >= LONG_NOTE_FONT_SCALE ? REFUSED_NOTE_LONG_MS : REFUSED_NOTE_MS;
}

/**
 * What a field's text saves. `decimals` is the most digits the unit shows after the point: 1 for pounds, 2 for kilos
 * (liftDecimals), 0 for reps and other counts. `max` is the most a set holds in the field's unit. A comma counts as a
 * point. `value` is the number to save, or null when the text saves nothing (report then goes back to the held figure);
 * `why` says why the text is not saved as typed (null when it is, and for an empty field or a lone point, which go back
 * to the held figure quietly).
 */
export function savedFrom(raw: string, decimals: number, max: number): { value: number | null; why: Refused | null } {
  const normal = raw.replace(",", ".");
  if (normal === "" || normal === ".") return { value: null, why: null };
  const m = /^(\d*)(?:\.(\d*))?$/.exec(normal);
  if (!m) return { value: null, why: "number" };
  const whole = m[1] ?? "";
  const fraction = m[2] ?? "";
  // Extra digits are dropped as text, never rounded: 110.25 saves 110.2, and 110.29 too.
  const kept = fraction.slice(0, decimals);
  const value = Number(`${whole || "0"}${kept ? `.${kept}` : ""}`);
  if (!Number.isFinite(value) || value > max) return { value: null, why: "max" };
  if (fraction.length > decimals) return { value, why: decimals === 0 ? "whole" : "decimals" };
  return { value, why: null };
}

/**
 * A report from the field: the text it now holds. The field keeps exactly that text. The set saves what the text saves
 * (savedFrom). An empty field or a lone point sends the set back to `held`, the figure it held when the field took
 * focus (or after the member's last + or −). Text that saves nothing (more than a set holds, not a number) leaves the
 * set at `kept` (refusedKeeps): the held figure, unless the member typed a figure over it and let it stand. Never a
 * figure only passed through on the way: 110 with 225 typed on the end passes through 1102 on its way to 110225, and
 * must end at 110, not 1102; 6 reps typed over with 80000 in one go passes 8000 and ends at 6. `kept` defaults to
 * `held`. `restored` says the commit is the held figure, so the app can put back the exact stored value it stood for.
 */
export function report(owner: string, raw: string, decimals: number, max: number, held: number, kept: number = held): { typed: Typed; commit: number; restored: boolean; why: Refused | null } {
  const saved = savedFrom(raw, decimals, max);
  if (saved.value !== null) return { typed: { owner, text: raw }, commit: saved.value, restored: false, why: saved.why };
  const commit = saved.why === null ? held : kept;
  return { typed: { owner, text: raw }, commit, restored: commit === held, why: saved.why };
}

/**
 * How long a figure typed over the old one must stand, with no key after it, before it counts as one the member meant:
 * 1 second. The keys of one figure on a number pad land a few hundred milliseconds apart (and a fast run of the same
 * key closer still); looking at the screen to check the figure takes longer than that. A figure the field was left
 * with counts at once: leaving the field (blur) makes it the held figure for the next tap.
 */
export const SETTLED_MS = 1000;

/**
 * How the member's typing has gone since the field was last tapped. `text` is what the field showed then. `replaced`
 * is null until the first key, then whether that key replaced the figure (the field selects it on focus, or the member
 * deleted into it) rather than going in beside it (no select-all). `last` is the figure the latest key saved and when;
 * `settled` the latest figure typed over the old one that stood for SETTLED_MS before the next key (null: none yet).
 */
export type TypingFrom = { text: string; replaced: boolean | null; last: { figure: number; at: number } | null; settled: number | null };

/** The field has just been tapped (or + or − pressed): typing starts afresh from the text it shows. */
export function typingFrom(text: string): TypingFrom {
  return { text, replaced: null, last: null, settled: null };
}

/**
 * After a key, at `at` (ms; the app passes the time, core never reads a clock), with the field's new text `raw`.
 * The first key decides `replaced`, and nothing after it changes that: the old figure was replaced when the field
 * showed nothing, or when the first text no longer holds the old text whole (“105” selected and “1” typed, or a digit
 * deleted); text that still holds it (“110” then “1102”, or “1” then “11”) went in beside the old figure. The figure the
 * previous key saved becomes `settled` when this key comes SETTLED_MS or more after it; when this key comes sooner, the
 * member was still typing, and that figure (and any older settled one) no longer counts. So a settled figure is kept
 * only when the very next key is the refused one: 105, then 1, a look, then 100 fast keeps 105, never 1. A refused key
 * keeps what had settled before it. An emptied field (or a lone point) goes back to the held figure, and with it any
 * settled figure.
 */
export function afterKey(from: TypingFrom, raw: string, at: number, decimals: number, max: number): TypingFrom {
  const replaced = from.replaced !== null ? from.replaced : from.text === "" || !raw.includes(from.text);
  // A newer figure accepted without a pause clears an older settled one; after a refused key (no last figure) what had
  // settled stays.
  const stood = from.last !== null ? (at - from.last.at >= SETTLED_MS ? from.last.figure : null) : from.settled;
  const saved = savedFrom(raw, decimals, max);
  if (saved.value !== null) return { text: from.text, replaced, last: { figure: saved.value, at }, settled: stood };
  if (saved.why === null) return { text: from.text, replaced, last: null, settled: null };
  return { text: from.text, replaced, last: null, settled: stood };
}

/**
 * What refused text (more than a set holds, or not a number) leaves the set holding: the figure the member typed over
 * the old one and let stand (afterKey's `settled`), when there is one; otherwise the `held` figure, as before. 52.5,
 * then 110 typed over it, a look, then one more 0: the set keeps 110. 6 reps typed over with 80000 in one go: 6, as
 * 8000 was only passed through. Keys added beside the old figure (no select-all) always go back to the held figure:
 * 110 lb with 225 added on the end keeps 110, never 1102.
 */
export function refusedKeeps(from: TypingFrom, held: number): number {
  return from.replaced === true && from.settled !== null ? from.settled : held;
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
 * A figure the set kept, in the words of its field: “180 lb”, “82.5 kg”, “10 reps”, “45 sec”, “800 m”, “6 rounds”.
 * A weight is written at the unit's precision (liftDecimals).
 */
export function keptText(figure: number, field: WeightUnit | SetCount): string {
  // Written as the set row writes it (setText): weights, reps and seconds with no thousands separator, so the note
  // and the row read “8000 reps” alike. Metres and the other counts are grouped in both (unitAmount).
  if (field === "lb" || field === "kg") return tx("screens:logger.index.keptWeight", { figure: formatNumber(figure, { maximumFractionDigits: liftDecimals(field), useGrouping: false }), unit: field });
  if (field === "reps") return tx("screens:logger.index.keptReps", { count: figure, v: formatNumber(figure, { useGrouping: false }) });
  if (field === "seconds") return tx("train:workoutSession.sec", { reps: formatNumber(figure, { useGrouping: false }) });
  return unitAmount(figure, field);
}

/** Whether the figure the set holds is the ceiling itself, as the member reads it (“1102.3 lb” both ways). */
function atCeiling(field: WeightUnit | SetCount, figure: number | null, max: number): boolean {
  return figure !== null && (figure === max || keptText(figure, field) === keptText(max, field));
}

/**
 * Why the text is not saved as typed, on its own: the first sentence of the note. Over the ceiling, “That’s the most one
 * set holds.” only when the figure the set holds is the ceiling itself (`max`, in the field's unit); otherwise the
 * sentence names the ceiling, so “Kept 1000 reps.” is never read as 1000 being the most.
 */
function refusedWhy(why: Refused, field: WeightUnit | SetCount, figure: number | null, max: number | undefined): string {
  if (why === "decimals") return tx(field === "lb" ? "screens:logger.index.refusedLbDecimals" : "screens:logger.index.refusedKgDecimals");
  if (why === "whole") return refusedWhole(field === "lb" || field === "kg" ? "reps" : field);
  if (why === "max") return max !== undefined && !atCeiling(field, figure, max) ? tx("train:workoutSession.setHoldsUpTo", { max: keptText(max, field) }) : tx("screens:logger.index.refusedMax");
  return tx("screens:logger.index.refusedNumber");
}

/**
 * The line that says why, for a weight in `unit`, or for the set's second number by what it counts (reps, seconds,
 * metres, minutes, rounds or calories: setCountKind), led by the figure the set now holds (`figure`, in the
 * field's unit; null when the field shows no figure, as an empty weight with its placeholder). Every note means “your
 * typing was not saved as typed”, so each starts with what was (read first): “Kept 231.5 lb.” when the set still holds the figure it had
 * when the field was last tapped (`held`), “Saved 110.2 lb.” when it now holds a new one (extra decimals ignored).
 * `max`, the most a set holds in the field's unit, lets a note over the ceiling name it: “Kept 1000 reps. A set holds
 * up to 10000 reps.” Without it the reason is the plain “That’s the most one set holds.”
 */
export function refusedText(why: Refused, field: WeightUnit | SetCount, figure: number | null = null, held: number | null = figure, max?: number): string {
  const reason = refusedWhy(why, field, figure, max);
  const figureSentence = refusedFigureText(field, figure, held);
  if (figureSentence === null) return reason;
  // Two sentences, each its own key, put together by a pattern a language can order as it reads best.
  return tx("screens:logger.index.refusedFigureThenWhy", { figure: figureSentence, why: reason });
}

/**
 * The note's middle form, for when the whole note has no room but more than the figure does: the figure sentence and
 * a short limit, “Kept 32.5 kg. Max 500 kg.”, so the member sees why without the whole reason. Only for a note over
 * the ceiling with a figure and a known ceiling, below the ceiling; null otherwise (at the ceiling, and for decimals, whole
 * numbers and “numbers only”).
 */
export function refusedLimitText(why: Refused, field: WeightUnit | SetCount, figure: number | null, held: number | null = figure, max?: number): string | null {
  const figureSentence = refusedFigureText(field, figure, held);
  // At the ceiling there is no middle form: “Max” would only repeat the figure. The whole note or the figure alone.
  if (why !== "max" || figureSentence === null || max === undefined || atCeiling(field, figure, max)) return null;
  return tx("screens:logger.index.refusedFigureThenWhy", { figure: figureSentence, why: tx("screens:logger.index.refusedMaxShort", { max: keptText(max, field) }) });
}

/**
 * The note's figure sentence alone (“Kept 1000 reps.”, “Saved 132.55 kg.”): what the logger shows when the whole
 * note has no room (the largest text with the keypad up), and the sentence refusedText leads with. Null when the note
 * has no figure (it is then only the reason, already short).
 */
export function refusedFigureText(field: WeightUnit | SetCount, figure: number | null, held: number | null = figure): string | null {
  if (figure === null) return null;
  return tx(figure === held ? "screens:logger.index.refusedKeptFigure" : "screens:logger.index.refusedSavedFigure", { figure: keptText(figure, field) });
}

/**
 * The figure a note ends with, from a report that needed one: what the set holds now (the held figure when the text
 * saves nothing). None when that is an empty weight showing its placeholder.
 */
export function noteFigure(next: { commit: number; restored: boolean }, held: number, placeholder: boolean): number | null {
  return next.restored && placeholder && held <= 0 ? null : next.commit;
}

/**
 * The figure a note weighs “Kept” against “Saved” with (refusedText's `held`). Text that saves nothing (over the
 * ceiling, not a number) changes nothing, so its figure was kept, even when that is the last figure typed rather than
 * the one held at the tap (refusedKeeps): “Kept 110 kg.” Otherwise the figure held at the tap.
 */
export function noteHeld(next: { commit: number; why: Refused | null }, held: number): number {
  return next.why === "max" || next.why === "number" ? next.commit : held;
}

const roundTo = (n: number, decimals: number) => {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
};

/** The field after + or −: the member's own button sets its text to `value` at the field's precision. */
export function steppedTo(owner: string, value: number, decimals: number): { typed: Typed; commit: number } {
  const shown = roundTo(value, decimals);
  return { typed: { owner, text: String(shown) }, commit: shown };
}

/**
 * + or − on a number kept in the field's own unit (reps): stepped from `value`, kept between 0 and `max`, written at
 * the field's precision. A weight steps the figure it shows instead (stepWeightKg), so a run of presses stays on the
 * step and + then − gives back the same kilos.
 */
export function stepBy(owner: string, value: number, dir: -1 | 1, step: number, max: number, decimals: number): { typed: Typed; commit: number } {
  return steppedTo(owner, Math.min(max, Math.max(0, roundTo(value + dir * step, decimals))), decimals);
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
 * but count as heavier. The kilos the set held when the field took focus (`focusKg`) are kept the same way. Any other
 * figure is that figure's own conversion, which always shows the same figure again.
 */
export function typedWeightKg(figure: number, unit: WeightUnit, storedKg: number, heldKg: number | null = null, focusKg: number | null = null): number {
  if (liftWeightValue(storedKg, unit) === figure) return storedKg;
  if (focusKg !== null && liftWeightValue(focusKg, unit) === figure) return focusKg;
  if (heldKg !== null && liftWeightValue(heldKg, unit) === figure) return heldKg;
  return weightToKg(figure, unit);
}

/** What the field shows for `owner`: its typed text while it is being typed into, otherwise the saved value. */
export function fieldValue(typed: Typed | null, owner: string, savedText: string): string {
  return typed && typed.owner === owner ? typed.text : savedText;
}
