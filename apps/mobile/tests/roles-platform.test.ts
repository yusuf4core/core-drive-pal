// The shared roles (src/ui/roles.ts) on both platforms. roles.ts reads the platform each time it is called, so the test
// set-up's stand-in for React Native (tests/setup/native.tsx) switches it between iOS and Android here. Never a
// mock.module of react-native in a test file: Bun applies it to the whole run, replacing the set-up's stand-in for
// every file that runs after it (tests/setup-guard.test.ts checks).
import { describe, expect, test } from "bun:test";
import { checkboxRole, radioRole, tabListRole, tabRole } from "../src/ui/roles";
import { setPlatform } from "./setup/native";

describe("iOS: the roles VoiceOver knows", () => {
  test("a tick is a toggle, a choice a selected button, a tab row a tab bar and a tab a selected button", () => {
    setPlatform("ios");
    expect(checkboxRole(true, { disabled: true })).toEqual({ accessibilityRole: "switch", accessibilityState: { disabled: true, checked: true } });
    expect(radioRole(true)).toEqual({ accessibilityRole: "button", accessibilityState: { selected: true } });
    expect(tabListRole()).toBe("tabbar");
    expect(tabRole(false)).toEqual({ accessibilityRole: "button", accessibilityState: { selected: false } });
  });
});

describe("Android: TalkBack's own roles", () => {
  test("a tick is a checkbox, a choice a checked radio, a tab row a tab list and a tab a selected tab", () => {
    setPlatform("android");
    expect(checkboxRole(false)).toEqual({ accessibilityRole: "checkbox", accessibilityState: { checked: false } });
    expect(radioRole(true, { disabled: false })).toEqual({ accessibilityRole: "radio", accessibilityState: { disabled: false, checked: true } });
    expect(tabListRole()).toBe("tablist");
    expect(tabRole(true)).toEqual({ accessibilityRole: "tab", accessibilityState: { selected: true } });
  });
});
