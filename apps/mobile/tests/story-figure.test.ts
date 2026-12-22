// A story card's big figure never breaks inside a number or a unit and never runs off the card: it wraps only at a
// space, and is made smaller only when one word would not fit. Measured with the Saira width table (with its safety
// margin) for the longest values the recap and Wrapped can show, on the smallest phone at the 1.4x text cap.
import { describe, expect, test } from "bun:test";
import { liftText, movedWords } from "@4core/core/recap";
import { METRIC, type Units } from "@4core/core/units";
import { FIGURE_MAX_SCALE, FIGURE_MIN_SHARE, figureLayout, figureText } from "../src/components/recap/figure";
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
          // Never shrunk past the floor: the floor is never what makes it fit.
          expect(f.fontSize).toBeGreaterThan(typeScale.figure.fontSize * Math.min(scale, FIGURE_MAX_SCALE) * FIGURE_MIN_SHARE);
        }
      });
    }
  }

  test("a total wraps between the number and its unit, never inside either", () => {
    const value = moved(45_000, 0, METRIC);
    expect(figureText(value)).toBe(value);
    expect(words(figureLayout(value, SE, FIGURE_MAX_SCALE).text)).toEqual(value.split(" "));
    // Wrapping is enough here, so it keeps its full size.
    expect(figureLayout(value, SE, FIGURE_MAX_SCALE).fontSize).toBe(Math.floor(FULL * 10) / 10);
  });

  test("a lift keeps its number with its unit and × with the reps, so it breaks only between them", () => {
    const f = figureLayout(liftText({ weightKg: 100, reps: 6 }, METRIC), SE, FIGURE_MAX_SCALE);
    expect(words(f.text)).toEqual(["100 kg", "× 6"]);
    expect(f.fontSize).toBe(Math.floor(FULL * 10) / 10);
  });

  test("short figures are drawn at the member's text size, capped at 1.4x", () => {
    expect(figureLayout("3", SE, 1).fontSize).toBe(typeScale.figure.fontSize);
    expect(figureLayout("3", SE, 2).fontSize).toBe(Math.floor(FULL * 10) / 10);
    expect(figureLayout("3", SE, 1).lineHeight).toBe(typeScale.figure.lineHeight);
  });

  test("a word too wide for the card makes the whole figure smaller, with its line height", () => {
    const f = figureLayout("1,234,567,890", SE, FIGURE_MAX_SCALE);
    expect(f.fontSize).toBeLessThan(FULL);
    expect(lineWidth(f.text, ringFont("figure", false), f.fontSize)).toBeLessThanOrEqual(SE);
    expect(f.lineHeight).toBe(Math.ceil(f.fontSize * (typeScale.figure.lineHeight / typeScale.figure.fontSize)));
  });
});
