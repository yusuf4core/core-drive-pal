// The logger's weight and reps fields show the whole number on iPhone, where a TextInput does not grow with its text:
// "110.2" was drawn as "110." in a 56 pt field at 24 pt. The advances come from the real Geist Bold file.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { digitsWidthEm, fitDigitsSize, GEIST_BOLD_ADVANCE } from "../src/ui/fit-digits";

/** Advance widths in em for `chars`, from a TrueType file (cmap format 4 and hmtx). */
function advances(file: string, chars: string): Record<string, number> {
  const b = readFileSync(file);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const t: Record<string, number> = {};
  for (let i = 0; i < dv.getUint16(4); i++) t[b.toString("latin1", 12 + i * 16, 16 + i * 16)] = dv.getUint32(20 + i * 16);
  const upm = dv.getUint16(t.head! + 18);
  const longMetrics = dv.getUint16(t.hhea! + 34);
  let sub = 0;
  for (let i = 0; i < dv.getUint16(t.cmap! + 2); i++) {
    const o = t.cmap! + 4 + i * 8;
    if (dv.getUint16(o) === 3 && dv.getUint16(o + 2) === 1) sub = t.cmap! + dv.getUint32(o + 4);
  }
  const segs = dv.getUint16(sub + 6) / 2;
  const ends = sub + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, offsets = deltas + segs * 2;
  const glyph = (cp: number): number => {
    for (let i = 0; i < segs; i++) {
      if (cp > dv.getUint16(ends + i * 2)) continue;
      const start = dv.getUint16(starts + i * 2);
      if (cp < start) return 0;
      const delta = dv.getInt16(deltas + i * 2);
      const ro = dv.getUint16(offsets + i * 2);
      if (!ro) return (cp + delta) & 0xffff;
      const g = dv.getUint16(offsets + i * 2 + ro + (cp - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  const out: Record<string, number> = {};
  for (const ch of chars) out[ch] = dv.getUint16(t.hmtx! + Math.min(glyph(ch.codePointAt(0)!), longMetrics - 1) * 4) / upm;
  return out;
}

describe("fitting a number into the logger's fields", () => {
  test("the advances used are at least the font's widest digit and point", () => {
    const a = advances(require.resolve("@expo-google-fonts/geist/700Bold/Geist_700Bold.ttf"), "0123456789.,");
    for (const d of "0123456789") expect(GEIST_BOLD_ADVANCE.digit).toBeGreaterThanOrEqual(a[d]!);
    expect(GEIST_BOLD_ADVANCE.point).toBeGreaterThanOrEqual(Math.max(a["."]!, a[","]!));
  });

  test("short numbers keep 24 pt; long ones shrink until they fit", () => {
    expect(fitDigitsSize("10", 56, 24)).toBe(24);
    const size = fitDigitsSize("110.2", 56, 24);
    expect(size).toBeLessThan(24);
    expect(digitsWidthEm("110.2") * size).toBeLessThanOrEqual(56 - 4);
  });

  test("1102.3 and 253.5 fit at the default size and at the largest text the field allows", () => {
    for (const text of ["1102.3", "253.5", "121.3", "61.25"]) {
      for (const fontScale of [1, 1.35, 2, 3.1]) {
        const size = fitDigitsSize(text, 64, 24, fontScale, 1.5);
        expect(digitsWidthEm(text) * size * Math.min(fontScale, 1.5)).toBeLessThanOrEqual(64 - 4);
      }
    }
  });

  test("before the field is measured, the size is unchanged; it is never drawn under 12 pt", () => {
    expect(fitDigitsSize("110.2", 0, 24)).toBe(24);
    expect(fitDigitsSize("1102.3", 10, 24)).toBe(12);
    expect(fitDigitsSize("1102.3", 10, 24, 1.5) * 1.5).toBe(12);
  });

  test("the logger's stepper uses it, takes the room between its buttons, and keeps its 40 pt buttons", () => {
    const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
    const stepper = logger.slice(logger.indexOf("function Stepper("), logger.indexOf("const SET_ROW_MIN"));
    expect(stepper).toContain('fitDigitsSize(shown || placeholder || "", room, 24, fontScale, 1.5)');
    expect(stepper).toContain("flex: 1, minWidth: 0, textAlign: \"center\", fontFamily: \"Geist_700Bold\", fontSize,");
    expect(stepper).toContain("width: 40, height: 40");
    expect(stepper).toContain("hitSlop={6}");
  });
});
