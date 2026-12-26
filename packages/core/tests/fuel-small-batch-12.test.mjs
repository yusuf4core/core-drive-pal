import { describe, expect, it } from "bun:test";
import { FLOATING_RETURN_ROOM, FOOD_DRAWN_WAIT_FRAMES, foodPlacedOnFuel, mealRowsGrew, pinnedFooterBottom, TOAST_SETTLE_FRAMES } from "../src/display.ts";
import { LAUNCH_OUTSIDE_CLEAR_MS, outsideClearDelayMs } from "../src/outside-app.ts";

describe("food messages on Fuel", () => {
  it("are placed only with Fuel in front and for the day it shows", () => {
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: ["2026-12-26"], shown: "2026-12-26" })).toBe(true);
    expect(foodPlacedOnFuel({ fuelInFront: false, dates: ["2026-12-26"], shown: "2026-12-26" })).toBe(false);
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: ["2026-12-25"], shown: "2026-12-26" })).toBe(false);
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: ["2026-12-26", "2026-12-25"], shown: "2026-12-26" })).toBe(false);
    expect(foodPlacedOnFuel({ fuelInFront: true, dates: [], shown: "2026-12-26" })).toBe(false);
  });

  it("wait until the meal shows the new food", () => {
    expect(mealRowsGrew({ top: 100, bottom: 200 }, { top: 100, bottom: 200 })).toBe(false);
    expect(mealRowsGrew({ top: 100, bottom: 200 }, { top: 120, bottom: 220 })).toBe(false);
    expect(mealRowsGrew({ top: 100, bottom: 200 }, { top: 100, bottom: 341 })).toBe(true);
    // An empty meal: no rows before, rows now.
    expect(mealRowsGrew(undefined, { top: 100, bottom: 200 })).toBe(true);
    expect(mealRowsGrew(undefined, undefined)).toBe(false);
  });

  it("wait at most about half a second, longer than a settle", () => {
    expect(FOOD_DRAWN_WAIT_FRAMES).toBeGreaterThan(TOAST_SETTLE_FRAMES);
    expect(FOOD_DRAWN_WAIT_FRAMES).toBeLessThanOrEqual(36);
  });
});

describe("Add above the floating Done key", () => {
  it("makes room only with the floating key and a focused field", () => {
    expect(pinnedFooterBottom({ base: 34, floatingReturn: true, focused: true })).toBe(FLOATING_RETURN_ROOM);
    expect(pinnedFooterBottom({ base: 34, floatingReturn: true, focused: false })).toBe(34);
    expect(pinnedFooterBottom({ base: 34, floatingReturn: false, focused: true })).toBe(34);
    expect(pinnedFooterBottom({ base: 80, floatingReturn: true, focused: true })).toBe(80);
  });
});

describe("the lock screen rest countdown at launch", () => {
  it("is cleared once the start has settled, and at once otherwise", () => {
    expect(outsideClearDelayMs(true)).toBe(LAUNCH_OUTSIDE_CLEAR_MS);
    expect(LAUNCH_OUTSIDE_CLEAR_MS).toBeGreaterThanOrEqual(2000);
    expect(LAUNCH_OUTSIDE_CLEAR_MS).toBeLessThanOrEqual(10_000);
    expect(outsideClearDelayMs(false)).toBe(0);
  });
});
