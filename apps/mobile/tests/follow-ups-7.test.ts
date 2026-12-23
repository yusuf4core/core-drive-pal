// Follow-ups 7: the screens use the rules in core (tests in packages/core/tests/follow-ups-7.test.mjs).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("Follow-ups 7 wiring", () => {
  test("1. every water formatter on screen is the one rule in core", () => {
    const units = src("lib/units.ts");
    expect(units).not.toMatch(/formatLitres|formatLiquid|formatWaterAmount/);
    for (const name of ["liquid", "water", "liquidTotal"]) expect(units).toMatch(new RegExp(`${name}: \\(ml: number\\) => formatWater\\(ml, u\\.liquid\\)`));
    expect(src("data/fuel.ts")).toContain("liquidUnit: currentPrefs().units.liquid");
  });

  test("2. the toast stacks at accessibility sizes, grows with its words and keeps a 44 pt Undo", () => {
    const toast = src("ui/Toast.tsx");
    expect(toast).toContain("toastStacked(fontScale)");
    expect(toast).toMatch(/minHeight: 44, minWidth: 44/);
    expect(toast).not.toMatch(/numberOfLines/);
    expect(src("app/log/food.tsx")).toContain("loggedToast({ names: [entry.name]");
    expect(src("app/log/confirm.tsx")).toContain("loggedToast({ names: entries.map((e) => e.name)");
  });

  test("3. every keyboard scroll view makes room for a floating number pad key", () => {
    expect(src("ui/keyboard.tsx")).toContain("bottomOffset={keyboardGap(KEYBOARD_GAP, type, numberPadHasReturn)}");
  });

  test("4. the macro boxes wrap into rows by text size", () => {
    expect(src("components/fuel/DraftEditor.tsx")).toContain("macroBoxColumns(fontScale)");
  });

  test("7. History gives up waiting and the preview has a Back button", () => {
    const train = src("app/(tabs)/train/index.tsx");
    expect(train).toContain("setTimeout(() => setWaitedTooLong(true), HISTORY_FIRST_READ_WAIT_MS)");
    expect(train).toContain("historyFirstRead({ ...readState, waitedTooLong })");
    expect(src("app/dev/history.tsx")).toContain("onPress={() => router.back()}");
  });

  test("8. Fuel's list ends clear of the toast", () => {
    expect(src("app/(tabs)/fuel/index.tsx")).toContain("<Screen nativeHeader logButton clearToast");
    expect(src("ui/Screen.tsx")).toContain("toastClearPadding(listBottom");
  });

  test("9. volumes are spoken in words on the water sheet, Fuel, + Log and in toasts", () => {
    expect(src("app/log/water.tsx")).toContain("accessibilityLabel={tx(\"screens:log.water.customAmountSpoken\"");
    expect(src("app/log/water.tsx")).toContain("accessibilityLabel={fmt.waterSpoken(amount)}");
    expect(src("app/(tabs)/fuel/index.tsx")).toContain("accessibilityLabel={fmt.waterOfSpoken(");
    expect(src("app/log/index.tsx")).toContain("fmt.waterSpoken(250)");
    expect(src("ui/Toast.tsx")).toContain("spokenVolumes(message)");
  });

  test("the fuel-text preview is development only and reads or writes no data", () => {
    const preview = src("app/dev/fuel-text.tsx");
    expect(preview).toContain('if (!__DEV__) return <Redirect href="/" />;');
    for (const from of [...preview.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]!)) expect(from).not.toMatch(/^@tanstack\/|^@4core\/api|^@\/data\/|^@\/lib\/(supabase|query|auth|prefs|storage)|async-storage|secure-store/);
    for (const word of ["setQueryData", "useQueryClient", "AsyncStorage", "mutate("]) expect(preview).not.toContain(word);
  });

  test("10. the water sheet's Add is off while its field shows an error", () => {
    const water = src("app/log/water.tsx");
    expect(water).toContain("waterAddDisabled({ typed: text, ml, unit: fmt.units.liquid, tried })");
    expect(water).toContain("disabled={addOff}");
    // Button sets accessibilityState.disabled from `disabled`.
    expect(src("ui/Button.tsx")).toContain("accessibilityState={{ disabled: inactive");
  });
});
