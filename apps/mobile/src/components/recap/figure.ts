// How a story card's big figure is set: where it may wrap, and the size it is drawn at. Pure, so the worst values the
// recap can show are checked against the font's width table (tests/story-figure.test.ts), not only on one phone.
//
// A figure wraps only at a space, so a line never breaks inside a number or a unit. A lift ("100 kg × 6") keeps "× 6"
// together and its number with its unit, so it can only break as "100 kg" / "× 6". Any other value ("45,000 kg")
// keeps its plain space, so it can wrap as "45,000" / "kg". If even one word is wider than the card at the member's
// text size, the figure is made smaller until that word fits, so nothing breaks mid-word or runs off the card.
import { lineWidth, ringFont } from "../../lib/ring-label";
import { type as typeScale } from "../../ui/tokens";

/** How far the figure grows with the system text size. */
export const FIGURE_MAX_SCALE = 1.4;
/** The smallest a figure is made to fit, as a share of its size at the member's text size. */
export const FIGURE_MIN_SHARE = 0.5;

const NBSP = "\u00a0";

/** The figure's text, with no-break spaces where it must not wrap. Display only: the words and pictures keep theirs. */
export function figureText(value: string): string {
  if (!value.includes("×")) return value;
  return value.replace(/× (?=\d)/g, `×${NBSP}`).replace(/(\d) (?=\p{L})/gu, `$1${NBSP}`);
}

export type FigureLayout = { text: string; fontSize: number; lineHeight: number };

/**
 * The figure for a card `column` points wide, at the phone's text size (`fontScale`) and Bold Text. The size already
 * includes the text size, so the Text draws it with font scaling off.
 */
export function figureLayout(value: string, column: number, fontScale: number, bold = false): FigureLayout {
  const base = typeScale.figure;
  const full = base.fontSize * Math.min(Math.max(fontScale, 0), FIGURE_MAX_SCALE);
  const font = ringFont("figure", bold);
  const text = figureText(value);
  const widest = Math.max(0, ...text.split(" ").map((word) => lineWidth(word, font, full)));
  const share = widest > column ? Math.max(FIGURE_MIN_SHARE, column / widest) : 1;
  const fontSize = Math.floor(full * share * 10) / 10;
  return { text, fontSize, lineHeight: Math.ceil(fontSize * (base.lineHeight / base.fontSize)) };
}
