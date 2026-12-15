// Pinned footers give way at accessibility text sizes: a screen whose buttons sit below its form lets them scroll with
// the form whenever useFooterInForm says so (keyboard up, or an accessibility text size), not only while typing.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..", "src");
const PINNED = ["components/onboarding/parts.tsx", "components/fuel/SheetScreen.tsx", "app/plan/event.tsx"];

describe("pinned footers", () => {
  for (const file of PINNED) {
    test(`${file} lets its footer scroll at accessibility sizes`, () => {
      const src = readFileSync(join(root, file), "utf8");
      expect(src).toContain("useFooterInForm()");
    });
  }

  test("the threshold is the first accessibility size", () => {
    const src = readFileSync(join(root, "ui/keyboard.tsx"), "utf8");
    expect(src).toContain("export const ACCESSIBILITY_FONT_SCALE = 1.6;");
  });
});
