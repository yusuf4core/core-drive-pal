// The size a number needs to fit a field that does not grow with its text (an iOS TextInput, such as the logger's
// weight and reps between − and +). The widest Geist Bold glyph advances in em, read from the font file by
// tests/fit-digits.test.ts: a digit is at most 0.693, a full stop or comma 0.236. Anything else counts as a digit.
export const GEIST_BOLD_ADVANCE = { digit: 0.7, point: 0.24 } as const;

/** Room left for the caret and rounding, in points. */
const SLACK = 4;

/** Width of `text` in em, at its widest. */
export function digitsWidthEm(text: string): number {
  let em = 0;
  for (const ch of text) em += ch === "." || ch === "," ? GEIST_BOLD_ADVANCE.point : GEIST_BOLD_ADVANCE.digit;
  return em;
}

/**
 * The font size (before the phone's text size, which multiplies it up to `maxScale`) at which `text` fits `width`
 * points: `size` when it fits, smaller when it does not, never drawn under `min` points once the text size is applied.
 * A width of 0 (not measured yet) keeps `size`.
 */
export function fitDigitsSize(text: string, width: number, size: number, fontScale = 1, maxScale = 1.5, min = 12): number {
  const em = digitsWidthEm(text);
  if (width <= 0 || em === 0) return size;
  const scale = Math.min(Math.max(fontScale, 1), maxScale);
  const fits = (width - SLACK) / (em * scale);
  return Math.max(min / scale, Math.min(size, Math.floor(fits * 2) / 2));
}
