import { describe, expect, it, test } from "bun:test";
import { DEFAULT_LOG_BUTTON_SIDE, LOG_BUTTON, LOG_BUTTON_SIDE_LABEL, LOG_BUTTON_SIDES, logButtonClearance, logButtonContentPadding, logButtonListBottom, logButtonSide, LOG_BUTTON_LIFT, ACCESSIBILITY_TEXT_SCALE, tileColumns, stackBesideFigure, MINIMAL_BACK_FROM, minimalBackButton, logButtonRowInset, toastDuration, TOAST_AFTER_SHEET_MS, TOAST_TAP_SHIELD_MS, BOLDER_FONT, fitSheetDetents, stackLabelRows, LIST_END_GAP, keyboardSpacerPadding, KEYBOARD_SPACER } from "../src/display.ts";

describe("log button side", () => {
  it("defaults to the right", () => {
    expect(DEFAULT_LOG_BUTTON_SIDE).toBe("right");
    expect(LOG_BUTTON_SIDES).toEqual(["right", "left"]);
    expect(LOG_BUTTON_SIDE_LABEL).toEqual({ right: "Right", left: "Left" });
  });

  it("reads stored values back, falling back to the right", () => {
    expect(logButtonSide("left")).toBe("left");
    expect(logButtonSide("right")).toBe("right");
    for (const bad of [null, undefined, "", "Left", "middle", 1, {}]) expect(logButtonSide(bad)).toBe("right");
  });

  it("keeps the hexagon’s proportions", () => {
    expect(LOG_BUTTON.width).toBeCloseTo(52.52, 2);
  });

  it("clears the button on its own side only", () => {
    const right = logButtonClearance("right", 16);
    expect(right.left).toBe(16);
    expect(right.right).toBe(Math.ceil(18 + LOG_BUTTON.width + 8));
    expect(logButtonClearance("left", 16)).toEqual({ left: right.right, right: 16 });
    // A base wider than the button wins.
    expect(logButtonClearance("left", 120)).toEqual({ left: 120, right: 120 });
  });

  it("tab lists stop above the + button's top, on any phone", () => {
    // iPhone with a home indicator: 34 pt safe area, button lifted 60 pt, 60 pt tall, 8 pt gap.
    expect(logButtonListBottom(34, "ios")).toBe(34 + 60 + 60 + LIST_END_GAP);
    expect(logButtonListBottom(0, "android")).toBe(LOG_BUTTON_LIFT.android + LOG_BUTTON.height + LIST_END_GAP);
    // The last row stops well clear of the button, not just off it.
    expect(LIST_END_GAP).toBeGreaterThanOrEqual(16);
    expect(logButtonListBottom(34.5, "ios", 0)).toBe(Math.ceil(34.5 + 120));
  });

  it("pads after the last item only the rest of the way up to the button", () => {
    const listBottom = logButtonListBottom(34, "ios");
    // Inside a tab the safe area counts the tab bar (34 + 49): the scroll view insets that much on its own.
    expect(logButtonContentPadding(listBottom, 34 + 49)).toBe(listBottom - 83);
    // Never flush against the bar, even if the bar is taller than the button's lift.
    expect(logButtonContentPadding(listBottom, 400)).toBe(24);
    expect(logButtonContentPadding(100.2, 0, 8)).toBe(101);
  });
});

describe("rows the + button must not cover", async () => {
  const { logButtonRowInset, logButtonClearance: clearance, LOG_BUTTON: B } = await import("../src/display.ts");
  it("pads the button's side of a card row just enough", () => {
    // A card row on Today sits 16 (screen) + 20 (card) from the edge.
    const right = logButtonRowInset("right", 36);
    expect(right.left).toBe(0);
    expect(36 + right.right).toBe(clearance("right", 0).right);
    expect(36 + right.right).toBeGreaterThanOrEqual(B.edge + B.width + 8);
    expect(logButtonRowInset("left", 36)).toEqual({ left: right.right, right: 0 });
  });
  it("adds nothing when the row is already clear", () => {
    expect(logButtonRowInset("right", 200)).toEqual({ left: 0, right: 0 });
  });
});

describe("stackBesideFigure", () => {
  test("words and a figure share a row at everyday sizes", () => {
    expect(stackBesideFigure(1)).toBe(false);
    expect(stackBesideFigure(1.3)).toBe(false);
  });
  test("the words take the full width from the first accessibility size", () => {
    expect(stackBesideFigure(ACCESSIBILITY_TEXT_SCALE)).toBe(true);
    expect(stackBesideFigure(3.1)).toBe(true);
  });
});

describe("tileColumns", () => {
  test("two to a row at everyday sizes", () => {
    expect(tileColumns(1)).toBe(2);
    expect(tileColumns(1.3)).toBe(2);
  });
  test("one to a row from the first accessibility size", () => {
    expect(tileColumns(ACCESSIBILITY_TEXT_SCALE)).toBe(1);
    expect(tileColumns(3.1)).toBe(1);
  });
});

describe("logButtonRowInset", () => {
  it("pads only the button's side, by what the outer inset leaves", () => {
    const right = logButtonRowInset("right", 40);
    expect(right.left).toBe(0);
    expect(right.right).toBe(Math.ceil(LOG_BUTTON.edge + LOG_BUTTON.width + 8) - 40);
    expect(logButtonRowInset("left", 40)).toEqual({ left: right.right, right: 0 });
  });
  it("adds nothing once the outer inset already clears it", () => expect(logButtonRowInset("right", 200)).toEqual({ left: 0, right: 0 }));
});

describe("toastDuration", () => {
  it("is short without a screen reader", () => {
    expect(toastDuration({ action: false, screenReader: false })).toBe(3000);
    expect(toastDuration({ action: true, screenReader: false })).toBe(5000);
    expect(toastDuration({ action: false, screenReader: false, requested: 4000 })).toBe(4000);
  });
  it("gives VoiceOver time, and never times out an action", () => {
    expect(toastDuration({ action: false, screenReader: true })).toBe(8000);
    expect(toastDuration({ action: false, screenReader: true, requested: 12000 })).toBe(12000);
    expect(toastDuration({ action: true, screenReader: true })).toBeNull();
  });
  it("gives an action shown as a sheet closes 8 seconds, and changes nothing else", () => {
    expect(toastDuration({ action: true, screenReader: false, afterSheet: true })).toBe(8000);
    expect(toastDuration({ action: true, screenReader: false, afterSheet: true, requested: 3000 })).toBe(8000);
    expect(toastDuration({ action: false, screenReader: false, afterSheet: true })).toBe(3000);
    expect(toastDuration({ action: true, screenReader: true, afterSheet: true })).toBeNull();
    expect(toastDuration({ action: true, screenReader: false, afterSheet: false })).toBe(5000);
    expect(TOAST_AFTER_SHEET_MS).toBe(8000);
    expect(TOAST_TAP_SHIELD_MS).toBeGreaterThanOrEqual(300);
  });
});

describe("BOLDER_FONT", () => {
  it("steps every body and display weight up once, never down", () => {
    const weight = (f) => Number(f.match(/_(\d+)/)[1]);
    for (const [from, to] of Object.entries(BOLDER_FONT)) {
      expect(to.split("_")[0]).toBe(from.split("_")[0]);
      expect(weight(to)).toBeGreaterThan(weight(from));
    }
  });
});

describe("fitSheetDetents", () => {
  it("rests at medium when the content fits in it", () => {
    expect(fitSheetDetents(300, 800)).toEqual([0.5]);
    expect(fitSheetDetents(400, 800)).toEqual([0.5]);
  });

  it("is just tall enough for content taller than medium", () => {
    expect(fitSheetDetents(401, 800)).toEqual([0.51]);
    expect(fitSheetDetents(620, 800)).toEqual([0.78]);
  });

  it("goes full height when the content needs it, and the content scrolls", () => {
    expect(fitSheetDetents(800, 800)).toEqual([1]);
    expect(fitSheetDetents(2400, 800)).toEqual([1]);
  });

  it("starts at medium before anything is measured", () => {
    expect(fitSheetDetents(0, 800)).toEqual([0.5]);
    expect(fitSheetDetents(300, 0)).toEqual([0.5]);
  });
});

describe("stackLabelRows", () => {
  test("stays side by side while every row fits", () => {
    expect(stackLabelRows([{ label: 60, value: 100 }, { label: 50, value: 120 }], 300, 8)).toBe(false);
  });
  test("one row too wide stacks the whole group", () => {
    expect(stackLabelRows([{ label: 60, value: 100 }, { label: 90, value: 210 }], 300, 8)).toBe(true);
  });
  test("counts the gap", () => {
    expect(stackLabelRows([{ label: 100, value: 192 }], 300, 8)).toBe(false);
    expect(stackLabelRows([{ label: 100, value: 193 }], 300, 8)).toBe(true);
  });
  test("rows with no value, and an unmeasured width, never stack", () => {
    expect(stackLabelRows([{ label: 400, value: 0 }], 300, 8)).toBe(false);
    expect(stackLabelRows([{ label: 400, value: 400 }], 0, 8)).toBe(false);
  });
});

describe("minimalBackButton", () => {
  it("keeps the back title up to xLarge, where it still fits", () => {
    expect(minimalBackButton(0.82)).toBe(false);
    expect(minimalBackButton(1)).toBe(false);
    expect(minimalBackButton(1.118)).toBe(false);
  });

  it("shows the chevron alone from xxLarge (1.235) and at every larger size, so nothing reads as an ellipsis", () => {
    expect(minimalBackButton(MINIMAL_BACK_FROM)).toBe(true);
    expect(minimalBackButton(1.235)).toBe(true);
    expect(minimalBackButton(1.353)).toBe(true);
    expect(minimalBackButton(3.571)).toBe(true);
  });

  it("starts before the accessibility sizes, where the figure beside the coach's line also stacks", () => {
    expect(MINIMAL_BACK_FROM).toBeLessThan(ACCESSIBILITY_TEXT_SCALE);
  });
});

describe("keyboard spacer padding", () => {
  it("gives back the spacer and its gap while the screen is in front, so the list ends in the same place", () => {
    expect(KEYBOARD_SPACER).toBe(1);
    expect(keyboardSpacerPadding(120, 16, true)).toBe(103);
    // Padding plus gap plus spacer is the same as the padding alone.
    expect(keyboardSpacerPadding(120, 16, true) + 16 + KEYBOARD_SPACER).toBe(keyboardSpacerPadding(120, 16, false));
  });
  it("leaves the padding alone without the spacer, and never goes below 0", () => {
    expect(keyboardSpacerPadding(120, 16, false)).toBe(120);
    expect(keyboardSpacerPadding(10, 16, true)).toBe(0);
  });
});
