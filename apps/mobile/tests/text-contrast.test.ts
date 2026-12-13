// Text colours must read at 4.5:1 on the page and on cards, in light and dark. The Cores' own colours are tuned for
// rings and icons; their text versions are here so a word in Energy orange or Recovery green still reads.
import { describe, expect, test } from "bun:test";
import { palette } from "../src/ui/tokens";

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe("text contrast", () => {
  for (const scheme of ["light", "dark"] as const) {
    const p = palette[scheme];
    for (const [core, colour] of Object.entries(p.coreText)) {
      test(`${scheme} ${core} text`, () => {
        expect(contrast(colour, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(colour, p.surface)).toBeGreaterThanOrEqual(4.5);
      });
    }
    test(`${scheme} body and muted text`, () => {
      for (const ground of [p.bg, p.surface]) {
        expect(contrast(p.text, ground)).toBeGreaterThanOrEqual(7);
        expect(contrast(p.textMuted, ground)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
  test("Energy and Recovery text are the agreed shades in light mode", () => {
    expect(palette.light.coreText.energy).toBe("#B84E00");
    expect(palette.light.coreText.recovery).toBe("#1A7A3A");
  });
  test("rings and icons keep their own colours", () => {
    expect(palette.light.core.energy).not.toBe(palette.light.coreText.energy);
    expect(palette.dark.core).toEqual(palette.dark.coreText);
  });
});
