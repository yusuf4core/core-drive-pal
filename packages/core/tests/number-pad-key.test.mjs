// From iOS 26 a number pad's Return key (Next, Done) floats above the keyboard. KeyboardScroll leaves room for it
// under a focused number field, so the key never covers the button after the field (Add to Breakfast, Continue).
import { describe, expect, test } from "bun:test";
import { FLOATING_RETURN_ROOM, NUMBER_PAD_TYPES, keyboardGap } from "../src/display.ts";

describe("a number pad's floating Return key never covers the button after a field", () => {
  test("number pads get the key's room where the key floats (iOS 26 on)", () => {
    for (const type of NUMBER_PAD_TYPES) expect(keyboardGap(116, type, true)).toBe(116 + FLOATING_RETURN_ROOM);
    expect(NUMBER_PAD_TYPES).toEqual(["number-pad", "decimal-pad", "numeric", "phone-pad"]);
  });
  test("text keyboards, and number pads with a toolbar instead, keep the usual gap", () => {
    expect(keyboardGap(116, "default", true)).toBe(116);
    expect(keyboardGap(116, "email-address", true)).toBe(116);
    expect(keyboardGap(116, "decimal-pad", false)).toBe(116);
    expect(keyboardGap(116, undefined, true)).toBe(116);
    expect(keyboardGap(116, null, true)).toBe(116);
  });
});
