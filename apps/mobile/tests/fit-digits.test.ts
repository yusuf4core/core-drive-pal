// The logger's weight and reps fields show the whole number on iPhone, where a TextInput does not grow with its text:
// "110.2" was drawn as "110." in a 56 pt field at 24 pt. The advances come from the real Geist Bold file.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { digitsWidthEm, fitDigitsSize, GEIST_BOLD_ADVANCE, STEPPER, stepperFieldHeight, stepperFieldWidths } from "../src/ui/fit-digits";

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

  // The rows the weight and reps sit in: the card's content width (16 pt screen margins, 20 pt card padding) on a
  // 375 pt iPhone (SE, mini: the narrowest iPhone the app runs on), an iPhone 17 and a 360 dp Android phone.
  const rows = { "375 pt iPhone": 375 - 72, "iPhone 17": 402 - 72, "360 dp Android": 360 - 72 };
  const weights = ["55.1", "115.7", "231.5", "292.1", "999.9", "132.5", "1000", "1102.3", "132.25"];
  const LABEL = 13 * 1.5; // the caption above each number, capped at 1.5x as the number is

  test("every weight up to 5 characters keeps 24 pt at the default text size", () => {
    for (const row of Object.values(rows)) {
      const { weight } = stepperFieldWidths(row);
      for (const w of weights.filter((x) => x.length <= 5)) expect(fitDigitsSize(w, weight, 24, 1, 1.5)).toBe(24);
    }
  });

  test("6 characters shrink a little at the default text size, never under 19 pt", () => {
    for (const row of Object.values(rows)) {
      for (const w of ["1102.3", "132.25", "9999.9"]) expect(fitDigitsSize(w, stepperFieldWidths(row).weight, 24, 1, 1.5)).toBeGreaterThanOrEqual(19);
    }
    expect(fitDigitsSize("132.25", stepperFieldWidths(rows["iPhone 17"]).weight, 24)).toBe(24);
  });

  test("reps keep 24 pt beside a normal weight", () => {
    for (const row of Object.values(rows)) expect(fitDigitsSize("12", stepperFieldWidths(row).reps, 24, 1, 1.5)).toBe(24);
  });

  test("at every text size the weight is never smaller than the reps or its label, and always fits", () => {
    for (const row of Object.values(rows)) {
      const field = stepperFieldWidths(row);
      for (const fontScale of [1, 1.35, 1.5, 2, 3.1]) {
        const scale = Math.min(fontScale, 1.5);
        for (const w of weights) {
          const weight = fitDigitsSize(w, field.weight, 24, fontScale, 1.5);
          // The logger caps reps at the weight's size (maxSize), so they shrink together.
          const reps = Math.min(fitDigitsSize("12", field.reps, 24, fontScale, 1.5), weight);
          expect(reps).toBeLessThanOrEqual(weight);
          expect(weight * scale).toBeGreaterThanOrEqual(LABEL);
          expect(digitsWidthEm(w) * weight * scale).toBeLessThanOrEqual(field.weight - 4);
        }
      }
    }
  });

  test("the − and + keep a 44 pt touch area, inside a row at least that tall (Android drops touches outside the parent)", () => {
    expect(STEPPER.button + 2 * STEPPER.hitSlop).toBeGreaterThanOrEqual(44);
    expect(STEPPER.rowMinHeight).toBe(STEPPER.button + 2 * STEPPER.hitSlop);
    expect(STEPPER.rowMinHeight).toBeGreaterThanOrEqual(44);
    // The number at 24 pt fits the row, so the row stays 44 pt while the size steps down as you type.
    expect(STEPPER.fieldHeight).toBeLessThanOrEqual(STEPPER.rowMinHeight);
  });

  test("the box keeps its height: the padding gives back what the taller row adds", () => {
    const file = require.resolve("@expo-google-fonts/geist/700Bold/Geist_700Bold.ttf");
    const b = readFileSync(file);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let head = 0, hhea = 0;
    for (let i = 0; i < dv.getUint16(4); i++) {
      const tag = b.toString("latin1", 12 + i * 16, 16 + i * 16);
      if (tag === "head") head = dv.getUint32(20 + i * 16);
      if (tag === "hhea") hhea = dv.getUint32(20 + i * 16);
    }
    const line = (dv.getInt16(hhea + 4) - dv.getInt16(hhea + 6) + dv.getInt16(hhea + 8)) / dv.getUint16(head + 18);
    expect(STEPPER.lineEm).toBeCloseTo(line, 6);
    expect(STEPPER.fieldHeight).toBeCloseTo(24 * line + 2 * STEPPER.inputPadY, 6);
    const before = 2 * STEPPER.oldPadY + Math.max(STEPPER.button, STEPPER.fieldHeight);
    const after = 2 * STEPPER.padY + Math.max(STEPPER.rowMinHeight, STEPPER.fieldHeight);
    expect(after).toBeCloseTo(before, 6);
    expect(STEPPER.padY).toBeGreaterThan(0);
  });

  test("the logger's stepper uses the row shares, caps reps at the weight's size and its label at 1.5x", () => {
    const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
    const stepper = logger.slice(logger.indexOf("function Stepper("), logger.indexOf("const SET_ROW_MIN"));
    expect(stepper).toContain('fitDigitsSize(shown || placeholder || "", room, 24, fontScale, 1.5)');
    expect(stepper).toContain("Math.min(fitted, maxSize)");
    expect(stepper).toContain("flex: 1, minWidth: 0, height: stepperFieldHeight(fontScale), textAlign: \"center\", textAlignVertical: \"center\", fontFamily: \"Geist_700Bold\", fontSize,");
    expect(stepper).toContain("width: STEPPER.button, height: STEPPER.button");
    expect(stepper).toContain("hitSlop={STEPPER.hitSlop}");
    expect(stepper).toContain("flex: share,");
    expect(stepper).toContain("paddingVertical: STEPPER.padY, gap: space.xs");
    expect(stepper).toContain("minHeight: STEPPER.rowMinHeight, paddingHorizontal: STEPPER.padX");
    expect(stepper).toContain("paddingVertical: STEPPER.inputPadY, paddingHorizontal: 0");
    expect(stepper).toContain('variant="caption" tone="muted" maxFontSizeMultiplier={1.5}');
    expect(logger).toContain("<Stepper share={STEPPER.weightShare} onSize={setWeightSize}");
    expect(logger).toContain("<Stepper share={labels.weight ? STEPPER.repsShare : 1} maxSize={labels.weight ? weightSize : undefined}");
    expect(logger).toContain('flexDirection: "row", gap: STEPPER.rowGap');
  });
});

// A long figure drawn smaller to fit moved Start set by about 4 pt: the field's height followed its font. It is now
// fixed at the full size's height, so the row keeps its height while the font shrinks.
describe("the field keeps its height while its font shrinks", () => {
  test("the height is the 24 pt line and its padding, at the phone's text size up to 1.5x", () => {
    expect(stepperFieldHeight(1)).toBe(Math.ceil(24 * STEPPER.lineEm + 2 * STEPPER.inputPadY));
    expect(stepperFieldHeight(1.35)).toBe(Math.ceil(24 * 1.35 * STEPPER.lineEm + 2 * STEPPER.inputPadY));
    expect(stepperFieldHeight(3)).toBe(stepperFieldHeight(1.5));
  });

  test("the logger's field has that fixed height, whatever size its figure is drawn at", () => {
    const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
    expect(logger).toContain("height: stepperFieldHeight(fontScale), textAlign");
  });
});
