// The size a number needs to fit a field that does not grow with its text (an iOS TextInput, such as the logger's
// weight and reps between − and +). The widest Geist Bold glyph advances in em, read from the font file by
// tests/fit-digits.test.ts: a digit is at most 0.693, a full stop or comma 0.236. Anything else counts as a digit.
export const GEIST_BOLD_ADVANCE = { digit: 0.7, point: 0.24 } as const;

/** Room left for the caret and rounding, in points. */
const SLACK = 4;

/**
 * The logger's weight and reps boxes. The weight gets more of the row (4 to 3) because it is the longer number, and
 * each box spends little on its − and +: 32 pt buttons (hitSlop 6 keeps a 44 pt touch area), 4 pt gaps and 4 pt side
 * padding. So a 5-character weight (999.9) keeps 24 pt at the default text size on a 375 pt wide phone.
 */
const BUTTON = 32;
const HIT_SLOP = 6;
/** Android delivers no touch outside a view's parent, so the − field + row is as tall as the buttons' touch area. */
const ROW_MIN_HEIGHT = BUTTON + 2 * HIT_SLOP;
/** Geist's line is 1.3 em (hhea ascender 1005, descender −295, no gap, per 1000), read from the font by the test. */
const LINE_EM = 1.3;
const INPUT_PAD_Y = 4;
/** The number's field at 24 pt: the row's height before it had a minimum (39.2 pt). */
const FIELD_HEIGHT = 24 * LINE_EM + 2 * INPUT_PAD_Y;
/** The box's padding above and below was 8 pt; it gives back what the taller row adds, so the box keeps its height. */
const OLD_PAD_Y = 8;
export const STEPPER = {
  weightShare: 4, repsShare: 3, button: BUTTON, hitSlop: HIT_SLOP, gap: 4, padX: 4, rowGap: 12,
  rowMinHeight: ROW_MIN_HEIGHT, lineEm: LINE_EM, inputPadY: INPUT_PAD_Y, fieldHeight: FIELD_HEIGHT, oldPadY: OLD_PAD_Y,
  padY: (2 * OLD_PAD_Y + FIELD_HEIGHT - ROW_MIN_HEIGHT) / 2,
} as const;

/** The width of the weight and reps fields, between − and +, for a row `rowWidth` points wide. */
export function stepperFieldWidths(rowWidth: number): { weight: number; reps: number } {
  const boxes = rowWidth - STEPPER.rowGap;
  const shares = STEPPER.weightShare + STEPPER.repsShare;
  const fixed = 2 * STEPPER.padX + 2 * STEPPER.button + 2 * STEPPER.gap;
  return { weight: (boxes * STEPPER.weightShare) / shares - fixed, reps: (boxes * STEPPER.repsShare) / shares - fixed };
}

/**
 * The number field's height: its line at the full 24 pt (at the phone's text size, up to `maxScale`) and its padding.
 * Fixed, so a long figure drawn smaller to fit (fitDigitsSize) never makes the row shorter, and “Start set” and the
 * tick below it never move while typing.
 */
export function stepperFieldHeight(fontScale = 1, maxScale = 1.5, size = 24): number {
  const scale = Math.min(Math.max(fontScale, 1), maxScale);
  return Math.ceil(size * scale * LINE_EM + 2 * INPUT_PAD_Y);
}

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
