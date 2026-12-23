// Every KeyboardScroll leaves room under a focused number field for the floating Return key (iOS 26 on).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "src", "ui/keyboard.tsx"), "utf8");

describe("number pad floating key", () => {
  test("every keyboard scroll view makes room for it", () => {
    expect(src).toContain("const type = useKeyboardState((s) => s.type);");
    expect(src).toContain("bottomOffset={keyboardGap(KEYBOARD_GAP, type, numberPadHasReturn)}");
  });
  test("only where the key floats", () => {
    expect(src).toContain("numberPadHasReturn = Platform.OS === \"ios\" && parseInt(String(Platform.Version), 10) >= 26");
  });
});
