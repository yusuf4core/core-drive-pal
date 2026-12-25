// The place at the top of the plan editor (Before you save, Ready to save): when it closes to the Ready card, and what
// height it keeps (round 11: a change made with a stepper never moves that stepper on screen).
import { describe, expect, test } from "bun:test";
import { FIRST_DAY_INDEX, fitted, nextSlotMin, settlesNow, slotMinHeight } from "../src/lib/ready-slot";

describe("ready slot", () => {
  test("the days start right after the one view above them", () => {
    expect(FIRST_DAY_INDEX).toBe(1);
  });

  test("closes only for Ready to save, only once, and only when scrolled past its bottom", () => {
    expect(settlesNow("ready", false, 401, 400)).toBe(true);
    // In view, or just at its edge: hold.
    expect(settlesNow("ready", false, 400, 400)).toBe(false);
    expect(settlesNow("ready", false, -100, 400)).toBe(false);
    // Already closed: nothing to do.
    expect(settlesNow("ready", true, 900, 400)).toBe(false);
    // Before you save, or nothing at the top, never closes.
    expect(settlesNow("reasons", false, 900, 400)).toBe(false);
    expect(settlesNow(null, false, 900, 400)).toBe(false);
  });

  test("the least height: the tallest it has been until it closes, then none", () => {
    expect(slotMinHeight("reasons", false, 357)).toBe(357);
    expect(slotMinHeight("reasons", true, 357)).toBe(357);
    expect(slotMinHeight("ready", false, 357)).toBe(357);
    expect(slotMinHeight("ready", true, 357)).toBe(0);
    expect(fitted("ready", true)).toBe(true);
    expect(fitted("reasons", true)).toBe(false);
  });

  test("the tallest height kept: grows while open, starts again from the closed height", () => {
    expect(nextSlotMin(160, 357, false)).toBe(357);
    expect(nextSlotMin(357, 160, false)).toBe(357);
    expect(nextSlotMin(357, 160, true)).toBe(160);
    // Before you save coming back after it closed: the kept height grows to it again.
    expect(nextSlotMin(160, 357, false)).toBe(357);
  });
});
