// A story card's big figure never breaks inside a number or a unit and never runs off the card: it wraps only at a
// space, and is made smaller only when one word would not fit. Measured with the Saira width table (with its safety
// margin) for the longest values the recap and Wrapped can show, on the smallest phone at the 1.4x text cap.
import { describe, expect, test } from "bun:test";
import { liftText, movedWords } from "@4core/core/recap";
import { METRIC, type Units } from "@4core/core/units";
import { FIGURE_LINE_PITCH, FIGURE_MAX_SCALE, FIGURE_MIN_SHARE, FIGURE_ONE_LINE_CUT, figureLayout as layoutOrNull, figureText } from "../src/components/recap/figure";
import { lineWidth, ringFont } from "../src/lib/ring-label";
import { space, type as typeScale } from "../src/ui/tokens";

const IMPERIAL: Units = { ...METRIC, weight: "lb", distance: "mi" };
/** iPhone SE: 375 pt wide, less the card's padding on both sides. */
const SE = 375 - space.xxl * 2;
const FULL = typeScale.figure.fontSize * FIGURE_MAX_SCALE;

const moved = (kg: number, km: number, units: Units) => movedWords(kg, km, units)!.value;
// The worst cases: a six-digit "You moved" total, a four-digit distance, the longest lift line.
const WORST = [
  moved(999_999, 0, METRIC),
  moved(999_999, 0, IMPERIAL),
  moved(120_000, 0, METRIC),
  moved(0, 9_999.9, METRIC),
  moved(0, 9_999.9, IMPERIAL),
  liftText({ weightKg: 502.5, reps: 12 }, METRIC),
  liftText({ weightKg: 502.5, reps: 12 }, IMPERIAL),
];

const words = (text: string) => text.split(" ");
/** The layout, for values that are figures (every value here but the long food name, tested on its own). */
const figureLayout = (...args: Parameters<typeof layoutOrNull>) => {
  const f = layoutOrNull(...args);
  if (!f) throw new Error(`${args[0]} was not laid out as a figure`);
  return f;
};
/** A line's width, measured as drawn: a no-break space is as wide as a space. */
const drawn = (line: string, bold: boolean, size: number) => lineWidth(line.replace(/\u00a0/g, " "), ringFont("figure", bold), size);

describe("story figure", () => {
  test("the worst values are what the recap writes", () => {
    for (const v of WORST) expect(v).toMatch(/\d/);
    // A six-digit lifted total is long enough to need a wrap or a smaller size at the cap.
    expect(lineWidth(moved(999_999, 0, IMPERIAL), ringFont("figure", false), FULL)).toBeGreaterThan(SE);
  });

  for (const bold of [false, true]) {
    for (const scale of [1, 1.35, FIGURE_MAX_SCALE, 3.2]) {
      test(`no word overflows a ${SE} pt card at ${scale}x${bold ? " with Bold Text" : ""}`, () => {
        for (const v of WORST) {
          const f = figureLayout(v, SE, scale, bold);
          for (const w of words(f.text)) expect(lineWidth(w, ringFont("figure", bold), f.fontSize)).toBeLessThanOrEqual(SE);
          // Every line it is drawn in fits too, and together they are the whole figure.
          for (const line of f.lines) expect(drawn(line, bold, f.fontSize)).toBeLessThanOrEqual(SE);
          expect(f.lines.join(" ")).toBe(f.text);
          // Never shrunk past the floor: the floor is never what makes it fit.
          expect(f.fontSize).toBeGreaterThan(typeScale.figure.fontSize * Math.min(scale, FIGURE_MAX_SCALE) * FIGURE_MIN_SHARE);
        }
      });
    }
  }

  test("a total too long for one line wraps between the number and its unit, never inside either", () => {
    const value = moved(120_000, 0, METRIC);
    expect(figureText(value)).toBe(value);
    // One line would need more than the one-line cut, so it wraps instead, at full size.
    expect(SE / drawn(value, false, FULL)).toBeLessThan(1 - FIGURE_ONE_LINE_CUT);
    const f = figureLayout(value, SE, FIGURE_MAX_SCALE);
    expect(f.lines).toEqual(value.split(" "));
    expect(f.fontSize).toBe(78.4);
  });

  for (const [bold, scale] of [[false, 1.35], [false, 1.4], [true, 1.35]] as const) {
    test(`“18,480 kg” sits on one line at ${scale}x${bold ? " with Bold Text" : ""}, so “kg” is never alone`, () => {
      const value = moved(18_480, 0, METRIC);
      expect(value).toBe("18,480 kg");
      const f = figureLayout(value, SE, scale, bold);
      expect(f.lines).toEqual(["18,480 kg"]);
      expect(f.lineGap).toBe(0);
      expect(drawn(f.lines[0]!, bold, f.fontSize)).toBeLessThanOrEqual(SE);
      // A cut of 20% at most from the size at this text size.
      expect(f.fontSize).toBeGreaterThanOrEqual(56 * scale * 0.8);
    });
  }

  test("“18,480 kg” at 1.4x with Bold Text measures just past the 20% cut, so it wraps with its lines close", () => {
    // Bold is measured with a margin over the regular widths, so one line would need a 20.1% cut here.
    expect(SE / drawn("18,480 kg", true, FULL)).toBeLessThan(0.8);
    const f = figureLayout("18,480 kg", SE, 1.4, true);
    expect(f.lines).toEqual(["18,480", "kg"]);
    expect(f.fontSize).toBe(78.4);
    expect(f.lineHeight + f.lineGap).toBe(Math.round(78.4 * 1.1));
  });

  test("a lift keeps its number with its unit and × with the reps, so it breaks only between them, never shrunk to one line", () => {
    const value = liftText({ weightKg: 100, reps: 6 }, METRIC);
    // It would fit one line with a small cut, which a lift never takes.
    expect(SE / drawn(value, false, FULL)).toBeGreaterThanOrEqual(1 - FIGURE_ONE_LINE_CUT);
    const f = figureLayout(value, SE, FIGURE_MAX_SCALE);
    expect(words(f.text)).toEqual(["100\u00a0kg", "×\u00a06"]);
    expect(f.lines).toEqual(["100\u00a0kg", "×\u00a06"]);
    expect(f.fontSize).toBe(78.4);
  });

  test("wrapped lines sit about 1.1 times the size apart, each keeping its safe line height", () => {
    expect(FIGURE_LINE_PITCH).toBe(1.1);
    const f = figureLayout(liftText({ weightKg: 100, reps: 6 }, METRIC), SE, FIGURE_MAX_SCALE);
    expect(f.lineHeight).toBe(Math.ceil(f.fontSize * (typeScale.figure.lineHeight / typeScale.figure.fontSize)));
    expect(f.lineHeight + f.lineGap).toBe(Math.round(f.fontSize * 1.1));
    expect(f.lineGap).toBeLessThan(0);
  });

  test("the text size cap is 1.4x", () => {
    // Literal on purpose: changing the cap must fail here.
    expect(FIGURE_MAX_SCALE).toBe(1.4);
    expect(figureLayout("3", SE, 3).fontSize).toBe(78.4);
    expect(figureLayout("3", SE, 1.4).fontSize).toBe(78.4);
    expect(figureLayout("3", SE, 1.3).fontSize).toBe(72.8);
  });

  test("a food name with a digit and one very long word is shown as a word, never broken mid-word", () => {
    // Wider than twice the card even at the floor: not a figure, so the card sets it in the title style.
    const typed = "2xProteinpancakeswithblueberries";
    expect(lineWidth(typed, ringFont("figure", false), FULL * FIGURE_MIN_SHARE)).toBeGreaterThan(SE);
    expect(layoutOrNull(typed, SE, FIGURE_MAX_SCALE)).toBeNull();
    // A long word that fits once smaller stays a figure, made smaller, not broken.
    const f = figureLayout("2xProteinbars", SE, FIGURE_MAX_SCALE);
    expect(f.lines).toEqual(["2xProteinbars"]);
    expect(f.fontSize).toBeLessThan(FULL);
    expect(drawn(f.lines[0]!, false, f.fontSize)).toBeLessThanOrEqual(SE);
  });

  test("short figures are drawn at the member's text size, capped at 1.4x", () => {
    expect(figureLayout("3", SE, 1).fontSize).toBe(typeScale.figure.fontSize);
    expect(figureLayout("3", SE, 2).fontSize).toBe(78.4);
    expect(figureLayout("3", SE, 1).lineHeight).toBe(typeScale.figure.lineHeight);
  });

  test("a word too wide for the card makes the whole figure smaller, with its line height", () => {
    const f = figureLayout("1,234,567,890", SE, FIGURE_MAX_SCALE);
    expect(f.fontSize).toBeLessThan(FULL);
    expect(lineWidth(f.text, ringFont("figure", false), f.fontSize)).toBeLessThanOrEqual(SE);
    expect(f.lineHeight).toBe(Math.ceil(f.fontSize * (typeScale.figure.lineHeight / typeScale.figure.fontSize)));
  });
});
