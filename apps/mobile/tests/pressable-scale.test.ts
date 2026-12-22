// PressableScale puts the styles that place a button on its touch area and the rest on the view that scales. A
// position key left off that list lands on the inner view: an absolute button with `end: 4` is then drawn at the
// leading edge. This checks the list against every position, inset and margin key React Native's own style types have.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const source = readFileSync(resolve(root, "src/ui/PressableScale.tsx"), "utf8");
const block = source.match(/const OUTER = new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const outer = new Set([...block.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1]!));

const types = readFileSync(resolve(root, "node_modules/react-native/Libraries/StyleSheet/StyleSheetTypes.js"), "utf8");
const PLACING = /^(position|zIndex|top|bottom|left|right|start|end|inset[A-Za-z]*|margin[A-Za-z]*)$/;
const rnKeys = [...new Set([...types.matchAll(/^\s+([A-Za-z]+)\?:/gm)].map((m) => m[1]!).filter((k) => PLACING.test(k)))];

describe("PressableScale style split", () => {
  test("React Native's style types were read", () => {
    expect(rnKeys).toContain("end");
    expect(rnKeys).toContain("insetInlineEnd");
    expect(rnKeys.length).toBeGreaterThan(20);
  });

  test("every key that places a view goes on the touch area", () => {
    expect(rnKeys.filter((k) => !outer.has(k))).toEqual([]);
  });
});
