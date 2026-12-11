import { describe, expect, it } from "bun:test";
import { DEFAULT_LOG_BUTTON_SIDE, LOG_BUTTON, LOG_BUTTON_SIDE_LABEL, LOG_BUTTON_SIDES, logButtonClearance, logButtonContentPadding, logButtonListBottom, logButtonSide, LOG_BUTTON_LIFT } from "../src/display.ts";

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
    expect(logButtonListBottom(34, "ios")).toBe(34 + 60 + 60 + 8);
    expect(logButtonListBottom(0, "android")).toBe(LOG_BUTTON_LIFT.android + LOG_BUTTON.height + 8);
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
