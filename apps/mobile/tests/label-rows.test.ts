import { describe, expect, test } from "bun:test";
import { labelRowsStack } from "../src/lib/label-rows";

// Row widths on an iPhone 17 (402 pt): the Energy sheet's content, and the Fuel macros beside the ring at the default
// size or under it, full width, at accessibility sizes.
const SHEET = 346;
const MACROS_BESIDE_RING = 158;
const MACROS_FULL = 330;

const energy = [
  { label: "Calories", value: "1,732 of 3,130 kcal" },
  { label: "Protein", value: "161 of 168 g" },
];
const macros = [
  { label: "Protein", value: "161 g / 168 g" },
  { label: "Carbs", value: "189 g / 341 g" },
  { label: "Fat", value: "34 g / 122 g" },
];

describe("label and value rows", () => {
  test("stay side by side at the default text size", () => {
    expect(labelRowsStack(energy, SHEET, 1)).toBe(false);
    expect(labelRowsStack(macros, MACROS_BESIDE_RING, 1)).toBe(false);
    expect(labelRowsStack(macros, MACROS_FULL, 1, true)).toBe(false);
  });

  test("at the largest size, the Energy rows stack together, though Protein alone would fit", () => {
    expect(labelRowsStack([energy[1]!], SHEET, 3.1)).toBe(false);
    expect(labelRowsStack(energy, SHEET, 3.1)).toBe(true);
  });

  test("at the largest size, the Fuel macros fit full width, and one long figure stacks all three", () => {
    expect(labelRowsStack(macros, MACROS_FULL, 3.1)).toBe(false);
    const long = [macros[0]!, { label: "Carbohydrate", value: "1,189 g / 1,341 g" }, macros[2]!];
    expect(labelRowsStack(long, MACROS_FULL, 3.1)).toBe(true);
  });

  test("with numbers hidden there is nothing to stack", () => {
    expect(labelRowsStack(energy.map((r) => ({ ...r, value: null })), SHEET, 3.1)).toBe(false);
  });
});
