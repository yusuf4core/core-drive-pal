// The chosen segment must stand out from its track, with its word readable, in all four modes (end-of-day run,
// 25 December: in dark the chosen tab was near-black on a dark grey track). Light keeps its white pill.
import { describe, expect, test } from "bun:test";
import { segmentPill } from "../src/ui/segment-pill";
import { increasedContrast, palette, type Colours } from "../src/ui/tokens";

type Rgba = { r: number; g: number; b: number; a: number };
const parse = (colour: string): Rgba => {
  if (colour.startsWith("#")) return { r: parseInt(colour.slice(1, 3), 16), g: parseInt(colour.slice(3, 5), 16), b: parseInt(colour.slice(5, 7), 16), a: 1 };
  const [r, g, b, a] = /^rgba\(([^)]+)\)$/.exec(colour)![1]!.split(",").map(Number) as [number, number, number, number];
  return { r, g, b, a };
};
const blend = (colour: string, ground: string): string => {
  const f = parse(colour);
  const b = parse(ground);
  const mix = (x: number, y: number) => Math.round(x * f.a + y * (1 - f.a)).toString(16).padStart(2, "0");
  return `#${mix(f.r, b.r)}${mix(f.g, b.g)}${mix(f.b, b.b)}`;
};
const lum = (colour: string) => {
  const { r, g, b } = parse(colour);
  const [R, G, B] = [r, g, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * R! + 0.7152 * G! + 0.0722 * B!;
};
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

const modes: Array<[string, "light" | "dark", Colours]> = [
  ["light", "light", palette.light],
  ["light, Increase Contrast", "light", { ...palette.light, ...increasedContrast.light }],
  ["dark", "dark", palette.dark],
  ["dark, Increase Contrast", "dark", { ...palette.dark, ...increasedContrast.dark }],
];

describe("the chosen segment", () => {
  for (const [name, scheme, c] of modes) {
    test(`${name}: tabs, the chosen word reads at 4.5:1 on its pill and the others on the track`, () => {
      const { pill, chosenText } = segmentPill(c, scheme, false);
      const ground = blend(pill.backgroundColor, c.surface2);
      expect(contrast(chosenText, ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textMuted, c.surface2)).toBeGreaterThanOrEqual(4.5);
    });
    test(`${name}: a choice keeps the selected-chip look`, () => {
      const { pill, chosenText } = segmentPill(c, scheme, true);
      expect(pill).toEqual({ backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.accentMark });
      expect(chosenText).toBe(c.accentText);
    });
  }

  test("light: the white pill as before", () => {
    expect(segmentPill(palette.light, "light", false)).toEqual({ pill: { backgroundColor: palette.light.surface }, chosenText: palette.light.text });
  });

  test("dark: the pill is lighter than the track, about as far apart as iOS draws its own", () => {
    for (const c of [palette.dark, { ...palette.dark, ...increasedContrast.dark }]) {
      const ground = blend(segmentPill(c, "dark", false).pill.backgroundColor, c.surface2);
      expect(lum(ground)).toBeGreaterThan(lum(c.surface2));
      // The old pill (the dark surface) was darker than the track: about 1.1:1 the wrong way.
      expect(contrast(ground, c.surface2)).toBeGreaterThanOrEqual(2.5);
    }
  });
});
