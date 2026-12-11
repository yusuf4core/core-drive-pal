// Room for the tallest glyph we show, so large numbers are never cut off at the top.
//
// On iOS, React Native sets a line that is shorter than the font's own line height at the bottom
// of the line: the descent fits and the top is clipped first. A line is safe when it holds the
// font's descent plus its tallest Latin glyph (digits, %, accented capitals), measured in em:
//   Saira: descent 0.439 + Ú 0.904 = 1.343
//   Geist: descent 0.295 + Å 0.958 = 1.253
// tests/line-height.test.ts reads the font files and checks these numbers.
// Text scales its font size and line height by the same factor, so the ratio holds at every size.

export const MIN_LINE_RATIO = { Saira: 1.35, Geist: 1.26 } as const;

/** The smallest line height that shows every glyph of this font at this size. */
export function minLineHeight(fontFamily: string | undefined, fontSize: number): number {
  const ratio = fontFamily?.startsWith("Saira") ? MIN_LINE_RATIO.Saira : MIN_LINE_RATIO.Geist;
  return Math.ceil(fontSize * ratio);
}

/** The line height to use: the one asked for, raised if it would clip. */
export function safeLineHeight(fontFamily: string | undefined, fontSize: number | undefined, lineHeight: number | undefined): number | undefined {
  if (fontSize === undefined) return lineHeight;
  return Math.max(lineHeight ?? 0, minLineHeight(fontFamily, fontSize));
}
