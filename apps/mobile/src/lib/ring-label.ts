// The words and numbers inside a ring: their font sizes, shrunk as one so the block sits inside the hexagon with
// clear space at every text size. Pure, so tests/ring-label.test.ts can check the longest values at the largest size.
import { BOLDER_FONT } from "@4core/core/display";
import { hexLinesFit } from "@4core/core/hex";
import { FONT_WIDTHS } from "../components/share/font-widths";
import { minLineHeight } from "../ui/line-height";
import { type as typeScale, type TypeVariant } from "../ui/tokens";

export type RingLine = {
  text: string;
  variant: TypeVariant;
  /** How far the line may grow with the system text size, before it is fitted to the ring. */
  maxScale?: number;
};

export type RingLineSize = { fontSize: number; lineHeight: number };

/** Clear space between the words and the inside of the track, in points. */
export const RING_PADDING = 6;
/** Small lines (units, “closed”) keep at least this size while the big figure shrinks, so they stay readable. */
export const RING_SMALL_FLOOR = 11;

// Width tables we hold, and the nearest one for each font we use. Lighter weights borrow a heavier table, which is
// wider, and heavier ones add a margin, so a measure is never short.
type Table = keyof typeof FONT_WIDTHS;
const TABLE: Record<string, [Table, number]> = {
  Saira_600SemiBold: ["Saira_700Bold", 1],
  Saira_700Bold: ["Saira_700Bold", 1],
  Saira_800ExtraBold: ["Saira_700Bold", 1.05],
  Geist_400Regular: ["Geist_500Medium", 1],
  Geist_500Medium: ["Geist_500Medium", 1],
  Geist_600SemiBold: ["Geist_600SemiBold", 1],
  Geist_700Bold: ["Geist_600SemiBold", 1.04],
  Geist_800ExtraBold: ["Geist_600SemiBold", 1.08],
};
/** For kerning, rounding and the odd glyph the tables do not hold. */
const SAFETY = 1.04;

/** The font a line is drawn in, after Bold Text. */
export function ringFont(variant: TypeVariant, bold: boolean): string {
  const family = typeScale[variant].fontFamily;
  return bold ? (BOLDER_FONT[family] ?? family) : family;
}

/** A line's width in points at this font size. */
export function lineWidth(text: string, font: string, fontSize: number): number {
  const [table, extra] = TABLE[font] ?? ["Geist_600SemiBold", 1.1];
  let n = 0;
  for (const ch of text) n += FONT_WIDTHS[table][ch.codePointAt(0)!] ?? 1000;
  return (n / 1000) * fontSize * extra * SAFETY;
}

/**
 * Font sizes for the lines inside a hexagon track of this radius and stroke. Each line first follows the text size
 * up to its own limit. Then, until each sits inside the ring with RING_PADDING to spare (checked at its own height):
 * the big lines shrink, to 60% at most; then every line shrinks by the same share, small lines holding
 * RING_SMALL_FLOOR; and only if that is not enough do they all go below it together.
 */
export function ringLabelSizes(radius: number, stroke: number, lines: RingLine[], fontScale: number, bold = false): RingLineSize[] {
  const wanted = lines.map((l) => {
    const base = typeScale[l.variant];
    const k = Math.min(fontScale, l.maxScale ?? 1.5);
    const fontSize = base.fontSize * k;
    const font = ringFont(l.variant, bold);
    const small = base.fontSize < 16;
    return { text: l.text, font, fontSize, lineRatio: Math.max(base.lineHeight * k, minLineHeight(font, fontSize)) / fontSize, floor: small ? Math.min(fontSize, RING_SMALL_FLOOR) : 0 };
  });
  const at = (size: (w: (typeof wanted)[number]) => number): RingLineSize[] =>
    wanted.map((w) => {
      const fontSize = Math.floor(size(w) * 10) / 10;
      return { fontSize, lineHeight: Math.ceil(fontSize * w.lineRatio * 10) / 10 };
    });
  const fits = (sizes: RingLineSize[]) => hexLinesFit(radius, stroke, RING_PADDING, sizes.map((s, i) => ({ width: lineWidth(wanted[i]!.text, wanted[i]!.font, s.fontSize), height: s.lineHeight })));
  const largest = (size: (k: number) => RingLineSize[]): RingLineSize[] | null => {
    if (fits(size(1))) return size(1);
    if (!fits(size(0))) return null;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (fits(size(mid))) lo = mid;
      else hi = mid;
    }
    return size(lo);
  };
  return (
    // The big figure gives way first, down to 60% of its size, so a unit under it keeps its own size where it can.
    largest((k) => at((w) => (w.floor ? w.fontSize : w.fontSize * (0.6 + 0.4 * k)))) ??
    largest((k) => at((w) => Math.max(w.fontSize * k, w.floor))) ??
    largest((k) => at((w) => (w.floor || w.fontSize) * k)) ??
    at(() => 0)
  );
}

/** A HexRing's track in points: the web ring's radius 29 and its stroke in a 72 unit box. */
export function hexRingTrack(size: number, stroke = 5.5): { radius: number; stroke: number } {
  const scale = size / 72;
  return { radius: 29 * scale, stroke: stroke * scale };
}

/** The 4 Cores rings: stroke, gap and each track's radius, outside in. The centre label sits in the last. */
export const CORE_RINGS = { stroke: 13, gap: 4 } as const;
export function coreRingRadii(size: number, count = 4): number[] {
  // Hexagon sides sit cos(30) of the radius apart, so step the radius up to keep an even gap.
  const step = (CORE_RINGS.stroke + CORE_RINGS.gap) / 0.8660254;
  const outer = size / 2 - CORE_RINGS.stroke / 2 - 1;
  return Array.from({ length: count }, (_, i) => outer - i * step);
}
