// Visual check for clipped numbers. React Native on iOS sets a line shorter than the font's own
// at the bottom of the line, so a tall glyph loses its top. This reads the real font files and
// works out where the top of every glyph we show would sit, for every text style, at every
// iOS text size. A top above the line means the glyph is cut off.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { MIN_LINE_RATIO, minLineHeight, safeLineHeight } from "../src/ui/line-height";
import { fonts, type as typeScale } from "../src/ui/tokens";

const root = join(import.meta.dir, "..");

/** Every character the app shows in large type: printable Latin-1, typographic quotes, dashes and the minus sign. */
const SHOWN = (() => {
  let s = "";
  for (let c = 0x21; c <= 0xff; c++) if (c < 0x7f || c > 0xa0) s += String.fromCodePoint(c);
  return s + "’“”‘–…−";
})();

type Metrics = { ascent: number; descent: number; tallest: number; tallestChar: string };

/** Descent and the tallest glyph of SHOWN, in em, read from a TrueType file. */
function metrics(file: string): Metrics {
  const b = readFileSync(file);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const t: Record<string, number> = {};
  for (let i = 0; i < dv.getUint16(4); i++) t[b.toString("latin1", 12 + i * 16, 16 + i * 16)] = dv.getUint32(20 + i * 16);
  const upm = dv.getUint16(t.head! + 18);
  const longLoca = dv.getInt16(t.head! + 50) === 1;
  const loca = (g: number) => (longLoca ? dv.getUint32(t.loca! + g * 4) : dv.getUint16(t.loca! + g * 2) * 2);
  let sub = 0;
  for (let i = 0; i < dv.getUint16(t.cmap! + 2); i++) {
    const o = t.cmap! + 4 + i * 8;
    if (dv.getUint16(o) === 3 && dv.getUint16(o + 2) === 1) sub = t.cmap! + dv.getUint32(o + 4);
  }
  expect(dv.getUint16(sub)).toBe(4);
  const segs = dv.getUint16(sub + 6) / 2;
  const ends = sub + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, offsets = deltas + segs * 2;
  const glyph = (cp: number): number => {
    for (let i = 0; i < segs; i++) {
      const end = dv.getUint16(ends + i * 2), start = dv.getUint16(starts + i * 2);
      if (cp > end) continue;
      if (cp < start) return 0;
      const delta = dv.getInt16(deltas + i * 2), ro = dv.getUint16(offsets + i * 2);
      if (!ro) return (cp + delta) & 0xffff;
      const g = dv.getUint16(offsets + i * 2 + ro + (cp - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  let tallest = 0, tallestChar = "";
  for (const ch of SHOWN) {
    const g = glyph(ch.codePointAt(0)!);
    if (!g || loca(g) === loca(g + 1)) continue;
    const yMax = dv.getInt16(t.glyf! + loca(g) + 8);
    if (yMax > tallest) { tallest = yMax; tallestChar = ch; }
  }
  return { ascent: dv.getInt16(t.hhea! + 4) / upm, descent: -dv.getInt16(t.hhea! + 6) / upm, tallest: tallest / upm, tallestChar };
}

function fontFile(family: string): string {
  const [name, weight] = family.split("_") as [string, string];
  return require.resolve(`@expo-google-fonts/${name.toLowerCase()}/${weight}/${family}.ttf`);
}

const families = [...new Set(Object.values(fonts))];
const measured = Object.fromEntries(families.map((f) => [f, metrics(fontFile(f))])) as Record<string, Metrics>;

/** iOS Dynamic Type sizes, from Extra Small to Accessibility XXXL, as multiples of the default. */
const TEXT_SIZES = [0.82, 0.88, 0.94, 1, 1.12, 1.24, 1.35, 1.65, 1.94, 2.35, 2.76, 3.12];

/** How far the top of the tallest glyph sits below the top of the first line, in points. Negative is clipped. */
function headroom(family: string, fontSize: number, lineHeight: number, scale: number): number {
  const m = measured[family]!;
  const size = fontSize * scale, line = lineHeight * scale;
  const natural = size * (m.ascent + m.descent);
  if (line >= natural) return Infinity; // React Native centres the glyphs once the line is taller than the font's own
  return line - size * m.descent - size * m.tallest;
}

describe("clipped numbers: font measurements", () => {
  for (const family of families) {
    test(`${family}: the minimum line ratio covers ${measured[family]!.tallestChar}`, () => {
      const m = measured[family]!;
      const ratio = family.startsWith("Saira") ? MIN_LINE_RATIO.Saira : MIN_LINE_RATIO.Geist;
      expect(ratio).toBeGreaterThanOrEqual(m.descent + m.tallest);
    });
  }
});

describe("clipped numbers: every text style at every text size", () => {
  for (const [name, style] of Object.entries(typeScale)) {
    test(name, () => {
      for (const scale of TEXT_SIZES) expect(headroom(style.fontFamily, style.fontSize, style.lineHeight, scale)).toBeGreaterThanOrEqual(0);
    });
  }

  test("Text raises a line height that would clip, and keeps one that would not", () => {
    expect(safeLineHeight(fonts.display, 28, 30)).toBe(38);
    expect(safeLineHeight(fonts.display, 28, 60)).toBe(60);
    expect(safeLineHeight(fonts.bodyBold, 20, 24)).toBe(26);
    expect(safeLineHeight(fonts.body, undefined, 22)).toBe(22);
    for (const family of families) {
      for (let size = 8; size <= 120; size++) {
        for (const scale of TEXT_SIZES) expect(headroom(family, size, minLineHeight(family, size), scale)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

// Every place that sets its own font size and line height: stat tiles,
// celebration medals, level and league numbers, the finish summary and the rest.
function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.tsx?$/.test(f));

describe("clipped numbers: line heights set in screens", () => {
  const overrides: { where: string; family: string; fontSize: number; lineHeight: number }[] = [];
  for (const file of sources) {
    const text = readFileSync(join(root, file), "utf8");
    // A Text element with a style that sets both, in either order, as numbers or multiples of one size.
    for (const m of text.matchAll(/<Text\b([^>]*?)style=\{\{([^}]*)\}\}/g)) {
      const [, props, style] = m as unknown as [string, string, string];
      const size = /fontSize: (?:\w+ \* )?([\d.]+)/.exec(style);
      const line = /lineHeight: (?:\w+ \* )?([\d.]+)/.exec(style);
      if (!size || !line) continue;
      const variant = (/variant="(\w+)"/.exec(props)?.[1] ?? "body") as keyof typeof typeScale;
      const family = /fontFamily: (?:fonts\.(\w+)|"([\w_]+)")/.exec(style);
      const fam = family ? (family[1] ? fonts[family[1] as keyof typeof fonts] : family[2]!) : typeScale[variant].fontFamily;
      const line_no = text.slice(0, m.index).split("\n").length;
      overrides.push({ where: `${file}:${line_no}`, family: fam, fontSize: Number(size[1]), lineHeight: Number(line[1]) });
    }
  }

  // Ring labels are sized in src/lib/ring-label.ts, never below the safe line height, so they are not counted here.
  // Eight since the first glass of water left onboarding (it is on Getting started now).
  test("finds the large number styles", () => expect(overrides.length).toBeGreaterThanOrEqual(8));
  for (const o of overrides) {
    test(o.where, () => {
      const ratio = o.family.startsWith("Saira") ? MIN_LINE_RATIO.Saira : MIN_LINE_RATIO.Geist;
      expect(o.lineHeight / o.fontSize).toBeGreaterThanOrEqual(ratio - 0.005);
    });
  }

  test("screens use Text from src/ui, which applies the minimum line height", () => {
    const raw = sources.filter((f) => f !== join("src", "ui", "Text.tsx") && /import \{[^}]*\bText\b[^}]*\} from "react-native"/.test(readFileSync(join(root, f), "utf8")));
    expect(raw).toEqual([]);
  });
});
