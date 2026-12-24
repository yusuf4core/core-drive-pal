// The shared roles (src/ui/roles.ts) on both platforms. roles.ts reads the platform each time it is called, so one
// stand-in for React Native's Platform can be switched between iOS and Android here.
import { describe, expect, mock, test } from "bun:test";

const platform = { OS: "ios" };
mock.module("react-native", () => ({ Platform: platform }));
const { checkboxRole, radioRole, tabListRole, tabRole } = await import("../src/ui/roles");

describe("iOS: the roles VoiceOver knows", () => {
  test("a tick is a toggle, a choice a selected button, a tab row a tab bar and a tab a selected button", () => {
    platform.OS = "ios";
    expect(checkboxRole(true, { disabled: true })).toEqual({ accessibilityRole: "switch", accessibilityState: { disabled: true, checked: true } });
    expect(radioRole(true)).toEqual({ accessibilityRole: "button", accessibilityState: { selected: true } });
    expect(tabListRole()).toBe("tabbar");
    expect(tabRole(false)).toEqual({ accessibilityRole: "button", accessibilityState: { selected: false } });
  });
});

describe("Android: TalkBack's own roles", () => {
  test("a tick is a checkbox, a choice a checked radio, a tab row a tab list and a tab a selected tab", () => {
    platform.OS = "android";
    expect(checkboxRole(false)).toEqual({ accessibilityRole: "checkbox", accessibilityState: { checked: false } });
    expect(radioRole(true, { disabled: false })).toEqual({ accessibilityRole: "radio", accessibilityState: { disabled: false, checked: true } });
    expect(tabListRole()).toBe("tablist");
    expect(tabRole(true)).toEqual({ accessibilityRole: "tab", accessibilityState: { selected: true } });
    platform.OS = "ios";
  });
});
