// How a story card's big figure is set: where it may wrap, and the size it is drawn at. Pure, so the worst values the
// recap can show are checked against the font's width table (tests/story-figure.test.ts), not only on one phone.
//
// A figure wraps only at a space, so a line never breaks inside a number or a unit. A lift ("100 kg × 6") keeps "× 6"
// together and its number with its unit, so it can only break as "100 kg" / "× 6". Any other value ("18,480 kg") is
// first made smaller to sit on one line, as long as it stays at least the default figure size (56 pt) or loses no more
// than FIGURE_ONE_LINE_CUT, whichever allows more. So at the larger text sizes it is never smaller than for someone who
// never changed theirs, and at the default size a six-digit total can still lose a little to stay on one line. Its unit
// never sits alone on a line of its own. Past that it wraps at its plain space ("999,999" / "kg"). If even one word is
// wider than the card at the member's text size, the figure is made smaller until that word fits, so nothing breaks
// mid-word or runs off the card. A figure whose word would not fit even at FIGURE_MIN_SHARE is not a figure: the card shows it as
// a word instead (null).
//
// Wrapped lines are drawn as one Text each, so their baselines can sit FIGURE_LINE_PITCH apart while every line keeps
// the font's safe line height (ui/line-height.ts), which keeps glyph tops from being clipped on iOS.
import { lineWidth, ringFont } from "../../lib/ring-label";
import { type as typeScale } from "../../ui/tokens";

/** How far the figure grows with the system text size. */
export const FIGURE_MAX_SCALE = 1.4;
/** The smallest a figure is made to fit, as a share of its size at the member's text size. */
export const FIGURE_MIN_SHARE = 0.5;
/**
 * A value other than a lift is made smaller to stay on one line down to the default figure size, or by this share of
 * its size when that allows more (at and near the default text size).
 */
export const FIGURE_ONE_LINE_CUT = 0.2;

/** The smallest a value other than a lift is made to stay on one line, at this full size. */
export const oneLineFloor = (full: number) => Math.min(typeScale.figure.fontSize, full * (1 - FIGURE_ONE_LINE_CUT));
/** Baseline to baseline on a wrapped figure, as a share of its size, so the lines read as one figure. */
export const FIGURE_LINE_PITCH = 1.1;

const NBSP = "\u00a0";

/** The figure's text, with no-break spaces where it must not wrap. Display only: the words and pictures keep theirs. */
export function figureText(value: string): string {
  if (!value.includes("×")) return value;
  return value.replace(/× (?=\d)/g, `×${NBSP}`).replace(/(\d) (?=\p{L})/gu, `$1${NBSP}`);
}

export type FigureLayout = {
  /** The whole figure, with its no-break spaces. */
  text: string;
  /** The lines it is drawn in, broken only at plain spaces. One line when it fits. */
  lines: string[];
  fontSize: number;
  /** Each line's own line height. */
  lineHeight: number;
  /** Space between wrapped lines: negative, so baselines sit FIGURE_LINE_PITCH apart. 0 on one line. */
  lineGap: number;
};

/** Widths are measured with plain spaces: a no-break space is the same width. */
const width = (text: string, font: string, size: number) => lineWidth(text.split(NBSP).join(" "), font, size);

/** Words onto lines, as many as fit on each, breaking only at plain spaces. */
function breakLines(words: string[], column: number, font: string, size: number): string[] {
  const lines: string[] = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(`${last} ${word}`, font, size) <= column) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/**
 * The figure for a card `column` points wide, at the phone's text size (`fontScale`) and Bold Text. The size already
 * includes the text size, so the Text draws it with font scaling off. Null when a word would not fit even at the
 * floor (a food name the member typed, with a digit and one very long word): the card shows it as a word instead.
 */
export function figureLayout(value: string, column: number, fontScale: number, bold = false): FigureLayout | null {
  const base = typeScale.figure;
  const full = base.fontSize * Math.min(Math.max(fontScale, 0), FIGURE_MAX_SCALE);
  const font = ringFont("figure", bold);
  const text = figureText(value);
  const words = text.split(" ");
  const whole = width(text, font, full);
  const widest = Math.max(0, ...words.map((word) => width(word, font, full)));
  let share = 1;
  if (whole > column && !text.includes("×") && full * (column / whole) >= oneLineFloor(full)) share = column / whole;
  else if (widest > column) {
    if (column / widest < FIGURE_MIN_SHARE) return null;
    share = column / widest;
  }
  // Down to a tenth of a point, so it never measures wider than the card (the tiny step keeps 56 × 1.4 at 78.4).
  const fontSize = Math.floor(full * share * 10 + 1e-9) / 10;
  const lineHeight = Math.ceil(fontSize * (base.lineHeight / base.fontSize));
  const lines = breakLines(words, column, font, fontSize);
  const lineGap = lines.length > 1 ? Math.round(fontSize * FIGURE_LINE_PITCH) - lineHeight : 0;
  return { text, lines, fontSize, lineHeight, lineGap };
}
