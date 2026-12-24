// A frame with a fixed header row above a KeyboardScroll clips the scrolling form to its own area. Lifted for the
// keyboard at the largest text sizes, the onboarding step heading otherwise drew over “Step 1 of 7” and Back. The
// clip is on a view of its own (collapsable={false}), so it is never flattened into the frame around it.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "..", "src");
const read = (...p: string[]) => readFileSync(join(SRC, ...p), "utf8");

/** The opening tag of the nearest View before the first KeyboardScroll element (not the ref type) at or after `from`. */
function viewAroundScroll(source: string, from = 0): string {
  const found = /<KeyboardScroll\s/.exec(source.slice(from));
  expect(found).not.toBeNull();
  const scroll = from + (found?.index ?? 0);
  const view = source.lastIndexOf("<View", scroll);
  return source.slice(view, source.indexOf(">", view) + 1);
}

const CLIP = /<View collapsable=\{false\} style=\{\{ flex: 1, overflow: "hidden" \}\}>/;

describe("the scrolling form stays under the header row", () => {
  test("StepFrame (onboarding)", () => {
    const parts = read("components", "onboarding", "parts.tsx");
    expect(viewAroundScroll(parts, parts.indexOf("export function StepFrame"))).toMatch(CLIP);
  });

  test("SheetScreen", () => {
    expect(viewAroundScroll(read("components", "fuel", "SheetScreen.tsx"))).toMatch(CLIP);
  });

  test("Screen, only with a header row of its own", () => {
    const screen = read("ui", "Screen.tsx");
    expect(screen).toMatch(/\{list && header \? \(\s*(\/\/[^\n]*\n\s*)*<View collapsable=\{false\} style=\{\{ flex: 1, overflow: "hidden" \}\}>\{list\}<\/View>/);
    // Under a native header the list runs under the glass bar, so it is not clipped there.
    expect(screen).toMatch(/\) : list \? \(\s*list\s*\) : \(/);
  });
});
