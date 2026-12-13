// Every number shown inside a ring stays inside the ring's inner area, with clear space, at every text size and for
// the longest value it can show. The sizes are the ones RingLabel draws with.
import { hexLinesFit } from "@4core/core/hex";
import { describe, expect, test } from "bun:test";
import { coreRingRadii, CORE_RINGS, hexRingTrack, lineWidth, ringFont, ringLabelSizes, RING_PADDING, type RingLine } from "../src/lib/ring-label";

/** iOS text sizes from Extra Small to the largest accessibility size (AX5), and Android's largest. */
const FONT_SCALES = [0.82, 1, 1.18, 1.35, 1.65, 2, 2.35, 2.76, 3.12, 3.2];

type Ring = { name: string; radius: number; stroke: number; values: RingLine[][] };

const fuel = (size: number): Ring => ({
  name: `Fuel at ${size}`,
  ...hexRingTrack(size, 6),
  values: [
    [{ text: "12,000", variant: "display", maxScale: 1.2 }, { text: "kJ over", variant: "caption" }],
    [{ text: "12,000", variant: "display", maxScale: 1.2 }, { text: "kJ eaten", variant: "caption" }],
    [{ text: "3,370", variant: "display", maxScale: 1.2 }, { text: "kcal left", variant: "caption" }],
    [{ text: "Today", variant: "subheading" }],
  ],
});

const RINGS: Ring[] = [
  fuel(156),
  fuel(184),
  {
    name: "4 Cores centre",
    radius: coreRingRadii(240).at(-1)!,
    stroke: CORE_RINGS.stroke,
    values: [[{ text: "4/4", variant: "title" }, { text: "closed", variant: "caption" }]],
  },
  {
    name: "Hydration (onboarding)",
    ...hexRingTrack(172),
    values: [
      [{ text: "100%", variant: "title" }, { text: "12.5 L", variant: "label" }, { text: "of 12.5 L", variant: "caption" }],
      [{ text: "100%", variant: "title" }, { text: "440 fl oz", variant: "label" }, { text: "of 440 fl oz", variant: "caption" }],
    ],
  },
  {
    name: "Workout timer",
    ...hexRingTrack(240, 14),
    values: [[{ text: "199:59", variant: "display" }, { text: "of about 180 min", variant: "caption" }]],
  },
];

describe("ring labels", () => {
  for (const ring of RINGS) {
    test(`${ring.name}: the longest values fit at every text size, with and without Bold Text`, () => {
      for (const lines of ring.values) {
        for (const fontScale of FONT_SCALES) {
          for (const bold of [false, true]) {
            const sizes = ringLabelSizes(ring.radius, ring.stroke, lines, fontScale, bold);
            const measured = lines.map((l, i) => ({ width: lineWidth(l.text, ringFont(l.variant, bold), sizes[i]!.fontSize), height: sizes[i]!.lineHeight }));
            expect({ ring: ring.name, lines: lines.map((l) => l.text), fontScale, bold, fits: hexLinesFit(ring.radius, ring.stroke, RING_PADDING, measured) })
              .toEqual({ ring: ring.name, lines: lines.map((l) => l.text), fontScale, bold, fits: true });
            // Still readable: nothing drops below 10 points.
            for (const s of sizes) expect(s.fontSize).toBeGreaterThanOrEqual(10);
          }
        }
      }
    });
  }

  test("an everyday figure is not shrunk at the default text size", () => {
    const { radius, stroke } = hexRingTrack(156, 6);
    const [figure, unit] = ringLabelSizes(radius, stroke, [{ text: "1,250", variant: "display", maxScale: 1.2 }, { text: "kcal left", variant: "caption" }], 1);
    expect(figure!.fontSize).toBeGreaterThanOrEqual(26);
    expect(unit!.fontSize).toBe(13);
  });

  test("the whole block shrinks together, so the figure stays the larger line", () => {
    const { radius, stroke } = hexRingTrack(156, 6);
    const [figure, unit] = ringLabelSizes(radius, stroke, [{ text: "12,000", variant: "display", maxScale: 1.2 }, { text: "kJ over", variant: "caption" }], 3.12);
    expect(figure!.fontSize).toBeGreaterThan(unit!.fontSize);
  });
});
