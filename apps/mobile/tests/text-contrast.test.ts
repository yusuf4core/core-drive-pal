// Text colours must read at 4.5:1 on the page and on cards, in light and dark. The Cores' own colours are tuned for
// rings and icons; their text versions are here so a word in Energy orange or Recovery green still reads.
// Marks with no text in them (progress fills, focus and selection borders, switch tracks) need 3:1 (WCAG 1.4.11).
// Every check runs in all four modes: light, dark, and each with Increase Contrast laid over it, as useColours does.
// Translucent colours are blended over the ground they sit on before they are measured.
import { describe, expect, test } from "bun:test";
import { fixed, immersive, increasedContrast, palette, routeLines, tabIconColours, type Colours } from "../src/ui/tokens";

// iOS draws a switch's off track in systemFill, which is not one of our tokens.
const IOS_SWITCH_OFF = { light: "rgba(120,120,128,0.2)", dark: "rgba(120,120,128,0.36)" } as const;

type Rgba = { r: number; g: number; b: number; a: number };
const parse = (colour: string): Rgba => {
  if (colour.startsWith("#")) return { r: parseInt(colour.slice(1, 3), 16), g: parseInt(colour.slice(3, 5), 16), b: parseInt(colour.slice(5, 7), 16), a: 1 };
  const m = /^rgba\(([^)]+)\)$/.exec(colour);
  if (!m) throw new Error(`Not a colour: ${colour}`);
  const [r, g, b, a] = m[1]!.split(",").map(Number) as [number, number, number, number];
  return { r, g, b, a };
};
/** A colour laid over a solid ground, as the screen shows it. A solid colour comes back as it is. */
const blend = (colour: string, ground: string): string => {
  const f = parse(colour);
  const b = parse(ground);
  if (b.a !== 1) throw new Error(`A ground must be solid: ${ground}`);
  const mix = (x: number, y: number) => Math.round(x * f.a + y * (1 - f.a)).toString(16).padStart(2, "0");
  return `#${mix(f.r, b.r)}${mix(f.g, b.g)}${mix(f.b, b.b)}`;
};
const lum = (colour: string) => {
  const { r, g, b } = parse(colour);
  const [R, G, B] = [r, g, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * R! + 0.7152 * G! + 0.0722 * B!;
};
/** WCAG contrast of a colour on a ground; either may be translucent, the ground over the page. */
const contrast = (colour: string, ground: string, page?: string) => {
  const g = page ? blend(ground, page) : ground;
  const a = blend(colour, g);
  return (Math.max(lum(a), lum(g)) + 0.05) / (Math.min(lum(a), lum(g)) + 0.05);
};

const modes: Array<[string, Colours]> = [
  ["light", palette.light],
  ["light, Increase Contrast", { ...palette.light, ...increasedContrast.light }],
  ["dark", palette.dark],
  ["dark, Increase Contrast", { ...palette.dark, ...increasedContrast.dark }],
];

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

describe("accents and marks", () => {
  for (const [mode, c] of modes) {
    // Grounds as they are drawn: the page, cards, raised rows, and the accent tint over each (selected chips, tags).
    const grounds: Array<[string, string]> = [
      ["bg", c.bg],
      ["surface", c.surface],
      ["surface2", c.surface2],
      ["inputBg", c.inputBg],
      ["accentSoft over bg", blend(c.accentSoft, c.bg)],
      ["accentSoft over surface", blend(c.accentSoft, c.surface)],
      ["accentSoft over surface2", blend(c.accentSoft, c.surface2)],
    ];

    test(`${mode}: accentText reads at 4.5:1 on every ground`, () => {
      const low = grounds.filter(([, g]) => contrast(c.accentText, g) < 4.5).map(([name, g]) => `${name} ${contrast(c.accentText, g).toFixed(2)}`);
      expect(low).toEqual([]);
    });

    test(`${mode}: accentMark stands out at 3:1 on every ground and against the unfilled track`, () => {
      const against: Array<[string, string]> = [...grounds.slice(0, 3), ["track", c.track]];
      const low = against.filter(([, g]) => contrast(c.accentMark, g) < 3).map(([name, g]) => `${name} ${contrast(c.accentMark, g).toFixed(2)}`);
      expect(low).toEqual([]);
    });

    test(`${mode}: success (the finished challenge bar) stands out at 3:1 like any mark`, () => {
      for (const g of [c.bg, c.surface, c.surface2, c.track]) expect(contrast(c.success, g)).toBeGreaterThanOrEqual(3);
    });

    test(`${mode}: a switch that is on reads on its row, against off, and under its white thumb`, () => {
      // ListRow's Switch on a surface row: the track is accentMark when on, iOS's own systemFill when off.
      const off = blend(IOS_SWITCH_OFF[mode.startsWith("light") ? "light" : "dark"], c.surface);
      expect(contrast(c.accentMark, c.surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.accentMark, off)).toBeGreaterThanOrEqual(3);
      expect(contrast(fixed.white, c.accentMark)).toBeGreaterThanOrEqual(3);
    });

    test(`${mode}: a ticked checkbox (AI logging confirm) reads: white tick on accent, accentMark ring on its row`, () => {
      expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(3);
      for (const g of [c.surface, c.surface2]) expect(contrast(c.accentMark, g)).toBeGreaterThanOrEqual(3);
    });

    test(`${mode}: placeholders and hints in textMuted read on a field`, () => {
      expect(contrast(c.textMuted, c.inputBg)).toBeGreaterThanOrEqual(4.5);
    });

    test(`${mode}: white reads on the filled accent and on the filled red`, () => {
      expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.onDanger, c.dangerSolid)).toBeGreaterThanOrEqual(4.5);
    });
  }

  test("accentMark is never a fill under white text in dark: that is what accent is for", () => {
    expect(contrast(palette.dark.onAccent, palette.dark.accentMark)).toBeLessThan(4.5);
    expect(palette.dark.accent).not.toBe(palette.dark.accentMark);
  });

  test("a selected tab icon's white glyph reads on its purple hexagon", () => {
    for (const scheme of ["light", "dark"] as const) expect(contrast(tabIconColours.paper, tabIconColours.purple[scheme])).toBeGreaterThanOrEqual(3);
    // In dark the hexagon is the mark purple, close to the label's accentText.
    expect(tabIconColours.purple.dark).toBe(palette.dark.accentMark);
  });

  test("a switch that is on reads on the always-dark ground (run start, together strip on a run): on its row, against off, under its thumb", () => {
    // The run screen's spoken-splits row sits on immersive.surface, the together strip's on immersive.ground, in both
    // themes. iOS draws the off track in the systemFill of the phone's theme, light or dark, over that ground.
    for (const row of [immersive.surface, immersive.ground]) {
      expect(contrast(immersive.accentMark, row)).toBeGreaterThanOrEqual(3);
      for (const fill of [IOS_SWITCH_OFF.light, IOS_SWITCH_OFF.dark]) expect(contrast(immersive.accentMark, blend(fill, row))).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(fixed.white, immersive.accentMark)).toBeGreaterThanOrEqual(3);
    // The lighter immersive.accent, used for words and icons there, is too light under the white thumb.
    expect(contrast(fixed.white, immersive.accent)).toBeLessThan(3);
  });

  test("blend lays a translucent colour over its ground", () => {
    expect(blend("rgba(0,0,0,0.5)", "#ffffff")).toBe("#808080");
    expect(blend("#5802ae", "#000000")).toBe("#5802ae");
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });
});

// Suggested routes on Apple Maps (components/routes/LoopsMap). Tile colours measured from simulator screenshots of the
// route preview over Hyde Park (iPhone SE, December 2026): park, built-up streets and water, in each theme.
const MAP_TILES = {
  light: { park: "#b8e095", builtUp: "#f8f6f2", water: "#8ad5f4" },
  dark: { park: "#005c58", builtUp: "#35475c", water: "#1d3579" },
} as const;

describe("route lines on the map", () => {
  for (const scheme of ["light", "dark"] as const) {
    const lines = routeLines[scheme];
    test(`${scheme}: the chosen route reads at 3:1 against its halo, which it always has, so on any tile`, () => {
      expect(contrast(lines.chosen, lines.halo)).toBeGreaterThanOrEqual(3);
    });
    test(`${scheme}: the other routes are visible on every measured tile, and quieter than the chosen route`, () => {
      for (const tile of Object.values(MAP_TILES[scheme])) {
        const other = contrast(lines.other, tile);
        expect(other).toBeGreaterThanOrEqual(1.5);
        expect(other).toBeLessThan(contrast(lines.chosen, lines.halo));
      }
    });
  }

  test("dark: the chosen route alone is under 3:1 on park, which is why it has the black halo", () => {
    expect(contrast(routeLines.dark.chosen, MAP_TILES.dark.park)).toBeLessThan(3);
    expect(routeLines.dark.halo).toBe(immersive.bg);
    expect(contrast(routeLines.dark.chosen, routeLines.dark.halo)).toBeGreaterThanOrEqual(6.5);
  });

  test("dark: the other routes are no longer as faint as a footpath (2.5:1 or more on every measured tile)", () => {
    for (const tile of Object.values(MAP_TILES.dark)) expect(contrast(routeLines.dark.other, tile)).toBeGreaterThanOrEqual(2.5);
    // And the halo keeps them apart from the chosen route where they cross.
    for (const tile of Object.values(MAP_TILES.dark)) expect(contrast(routeLines.dark.halo, blend(routeLines.dark.other, tile))).toBeGreaterThanOrEqual(3);
  });
});
