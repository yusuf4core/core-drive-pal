// From iOS 26 a number pad's Return key (Next, Done) floats in a band above the keyboard and takes every tap there.
// KeyboardScroll keeps the end of the form (its button) clear of it: Add to Breakfast, Continue.
import { describe, expect, test } from "bun:test";
import { FLOATING_RETURN_ROOM, NUMBER_PAD_TYPES, hasFloatingReturn, keyboardMaxGap, keyboardRoom } from "../src/display.ts";

const BASE = 116; // KEYBOARD_GAP in the app
const WINDOW = 874; // iPhone 17
const KEYBOARD = 300;
const KEY_TOP = WINDOW - KEYBOARD; // the keyboard's top edge on screen

/**
 * What the keyboard scroll view does with the gap (react-native-keyboard-controller's `maybeScroll`): if the field's
 * bottom is closer to the keyboard than `gap`, the content scrolls up until it is exactly `gap` above; otherwise
 * nothing moves. Returns how far the content moved up.
 */
const lift = (fieldBottom, gap) => (KEY_TOP - fieldBottom <= gap ? fieldBottom - (KEY_TOP - gap) : 0);

/** Where the field and the end of the form sit once the keyboard is up, for a field and form placed on screen. */
function settle({ fieldTop, fieldHeight = 50, toFormEnd, visibleTop = 120, keyboardType = "decimal-pad", floatingReturn = true }) {
  const maxGap = keyboardMaxGap({ windowHeight: WINDOW, keyboardHeight: KEYBOARD, fieldHeight, visibleTop });
  const room = keyboardRoom({ base: BASE, keyboardType, floatingReturn, toFormEnd, maxGap });
  const fieldBottom = fieldTop + fieldHeight;
  const moved = lift(fieldBottom, room.gap);
  return { room, fieldTop: fieldTop - moved, formEnd: fieldBottom + toFormEnd - moved };
}

describe("a number pad's floating Return key never covers the button at the end of the form", () => {
  test("a field high on the screen, button further down (Quick add, the onboarding birthday): the button is lifted clear", () => {
    // The fault the review found: Energy sits high, Add to Breakfast ends 150 below it, just above the keyboard, in the
    // key's band. Growing only the gap under the field moved nothing, because the field was already high enough.
    const quickAdd = settle({ fieldTop: KEY_TOP - 250, toFormEnd: 150 });
    expect(quickAdd.formEnd).toBeLessThanOrEqual(KEY_TOP - FLOATING_RETURN_ROOM);
    expect(quickAdd.fieldTop).toBeGreaterThanOrEqual(120);
    // The birthday step: Continue joins the form under the date fields.
    const birthday = settle({ fieldTop: KEY_TOP - 180, toFormEnd: 110 });
    expect(birthday.formEnd).toBeLessThanOrEqual(KEY_TOP - FLOATING_RETURN_ROOM);
  });

  test("the form gets the room to scroll that far", () => {
    expect(settle({ fieldTop: KEY_TOP - 250, toFormEnd: 150 }).room.extra).toBe(FLOATING_RETURN_ROOM);
  });

  test("a field low on the screen with its button straight after (Body, Waist)", () => {
    const waist = settle({ fieldTop: KEY_TOP - 60, toFormEnd: 70 });
    expect(waist.formEnd).toBeLessThanOrEqual(KEY_TOP - FLOATING_RETURN_ROOM);
  });

  test("a form already clear does not move", () => {
    const clear = settle({ fieldTop: 200, toFormEnd: 120 });
    expect(clear.fieldTop).toBe(200);
  });

  test("the field never leaves the screen: a long form keeps only the button straight after the field clear", () => {
    // The workout logger: sets and exercises run far below the field.
    const logger = settle({ fieldTop: KEY_TOP - 40, toFormEnd: 2000 });
    expect(logger.fieldTop).toBeGreaterThanOrEqual(120);
    expect(logger.room.gap).toBe(BASE + FLOATING_RETURN_ROOM);
    // A field already near the top of a long form stays where it is.
    expect(settle({ fieldTop: 130, toFormEnd: 2000 }).fieldTop).toBe(130);
    // A tiny visible area: the gap is cut so the field still fits.
    const room = keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, toFormEnd: 400, maxGap: 150 });
    expect(room.gap).toBe(150);
  });

  test("unknown distances fall back to the button straight after the field", () => {
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true })).toEqual({ gap: BASE + FLOATING_RETURN_ROOM, extra: FLOATING_RETURN_ROOM });
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, toFormEnd: Number.NaN })).toEqual({ gap: BASE + FLOATING_RETURN_ROOM, extra: FLOATING_RETURN_ROOM });
  });

  test("never less than the usual gap", () => {
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, toFormEnd: 0, maxGap: 500 }).gap).toBe(BASE);
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, toFormEnd: -20, maxGap: 500 }).gap).toBe(BASE);
  });

  // Known limit, pinned as it is today: when even the usual gap does not fit (maxGap below base, only on a 667 pt
  // screen with a keyboard of 380 pt or more), the gap stays the usual one but the extra room is still given, so a
  // short form can scroll the field a little past the top. A change here is a change of behaviour, made on purpose.
  test("known limit: with the most gap below the usual one, the gap stays the usual one and the extra room is still given", () => {
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, toFormEnd: 200, maxGap: 80 })).toEqual({ gap: BASE, extra: FLOATING_RETURN_ROOM });
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, maxGap: 80 })).toEqual({ gap: BASE, extra: FLOATING_RETURN_ROOM });
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, toFormEnd: 0, maxGap: -40 })).toEqual({ gap: BASE, extra: FLOATING_RETURN_ROOM });
  });
});

describe("only number pads where the key floats", () => {
  test("the number pad types", () => {
    expect(NUMBER_PAD_TYPES).toEqual(["number-pad", "decimal-pad", "numeric", "phone-pad"]);
    for (const type of NUMBER_PAD_TYPES) expect(hasFloatingReturn(type, true)).toBe(true);
  });

  test("text keyboards, Android and iOS before 26 keep the usual gap and no extra room, wherever the form ends", () => {
    for (const keyboardType of ["default", "email-address", "numbers-and-punctuation", undefined, null]) {
      expect(keyboardRoom({ base: BASE, keyboardType, floatingReturn: true, toFormEnd: 150, maxGap: 400 })).toEqual({ gap: BASE, extra: 0 });
    }
    for (const keyboardType of NUMBER_PAD_TYPES) {
      expect(keyboardRoom({ base: BASE, keyboardType, floatingReturn: false, toFormEnd: 150, maxGap: 400 })).toEqual({ gap: BASE, extra: 0 });
    }
    // So the high-field case is exactly as before there: nothing moves.
    const before = settle({ fieldTop: KEY_TOP - 250, toFormEnd: 150, floatingReturn: false });
    expect(before.fieldTop).toBe(KEY_TOP - 250);
    const text = settle({ fieldTop: KEY_TOP - 250, toFormEnd: 150, keyboardType: "default" });
    expect(text.fieldTop).toBe(KEY_TOP - 250);
  });

  test("a number pad field with no Return key (the sign-up code boxes) keeps the usual gap", () => {
    expect(hasFloatingReturn("number-pad", true, null)).toBe(false);
    expect(hasFloatingReturn("number-pad", true, "next")).toBe(true);
    expect(hasFloatingReturn("number-pad", true, "done")).toBe(true);
    expect(hasFloatingReturn("number-pad", true, undefined)).toBe(true);
    expect(hasFloatingReturn("default", true, "next")).toBe(false);
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, returnKeyType: null, toFormEnd: 150, maxGap: 400 })).toEqual({ gap: BASE, extra: 0 });
    expect(keyboardRoom({ base: BASE, keyboardType: "number-pad", floatingReturn: true, returnKeyType: "done", toFormEnd: 150, maxGap: 400 }).extra).toBe(64);
  });

  test("the most gap keeps the whole field below the top of the visible area", () => {
    expect(keyboardMaxGap({ windowHeight: 874, keyboardHeight: 300, fieldHeight: 50, visibleTop: 120 })).toBe(404);
  });
});
