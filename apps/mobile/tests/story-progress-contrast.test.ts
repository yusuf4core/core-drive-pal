// The story cards' progress segments (the weekly recap and Wrapped) are the only sign of how many cards there are and
// which one is showing, so they are non-text parts that need 3:1 (WCAG 1.4.11): filled against unfilled, and each
// against the page, in light and dark, with and without Increase Contrast.
import { describe, expect, test } from "bun:test";
import { increasedContrast, palette } from "../src/ui/tokens";

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe("story progress segments", () => {
  for (const scheme of ["light", "dark"] as const)
    for (const more of [false, true]) {
      const c = more ? { ...palette[scheme], ...increasedContrast[scheme] } : palette[scheme];
      test(`${scheme}${more ? ", Increase Contrast" : ""}`, () => {
        expect(contrast(c.storyFill, c.storyTrack)).toBeGreaterThanOrEqual(3);
        expect(contrast(c.storyFill, c.bg)).toBeGreaterThanOrEqual(3);
        expect(contrast(c.storyTrack, c.bg)).toBeGreaterThanOrEqual(3);
      });
    }

  test("the worked-out ratios", () => {
    const r = (a: string, b: string) => Math.round(contrast(a, b) * 100) / 100;
    expect([r(palette.light.storyFill, palette.light.storyTrack), r(palette.light.storyFill, palette.light.bg), r(palette.light.storyTrack, palette.light.bg)]).toEqual([3.15, 9.47, 3.01]);
    expect([r(palette.dark.storyFill, palette.dark.storyTrack), r(palette.dark.storyFill, palette.dark.bg), r(palette.dark.storyTrack, palette.dark.bg)]).toEqual([3.5, 12.08, 3.45]);
  });
});
