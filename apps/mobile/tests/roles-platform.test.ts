// The shared roles (src/ui/roles.ts) on both platforms. roles.ts reads the platform each time it is called, so one
// stand-in for React Native's Platform can be switched between iOS and Android here.
// The real roles.ts is run with the stand-in handed to it, not through mock.module: that replaced react-native for the
// whole test run, so other files that import it broke or passed by luck of the order. (When #161's preload with
// setPlatform is on main, its version of this file should win.)
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const platform = { OS: "ios" };
const IMPORT = /^import \{ Platform[^}]*\} from "react-native";$/m;
const source = readFileSync(resolve(import.meta.dir, "../src/ui/roles.ts"), "utf8");
if (!IMPORT.test(source)) throw new Error("roles.ts no longer imports Platform from react-native as this test expects.");
const js = new Bun.Transpiler({ loader: "ts" }).transformSync(source.replace(IMPORT, "const { Platform } = __reactNative;")).replace(/^export /gm, "");
const { checkboxRole, radioRole, tabListRole, tabRole } = new Function("__reactNative", `${js}\nreturn { checkboxRole, radioRole, tabListRole, tabRole };`)({ Platform: platform }) as typeof import("../src/ui/roles");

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
