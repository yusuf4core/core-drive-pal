// The coach's guide on the Sets a week bars (PlanEditorExtrasViews.tsx) is two marks with no text: a non-text part
// that needs 3:1 (WCAG 1.4.11). Each mark stands out past the track onto the card, in the muted text colour, so it is
// checked against the card and the track, in light and dark, with and without Increase Contrast. Where it crosses the
// fill it is edged in the card colour, which is checked against the fill.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { increasedContrast, palette } from "../src/ui/tokens";

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe("the guide marks", () => {
  for (const scheme of ["light", "dark"] as const)
    for (const more of [false, true]) {
      const c = more ? { ...palette[scheme], ...increasedContrast[scheme] } : palette[scheme];
      test(`${scheme}${more ? ", Increase Contrast" : ""}`, () => {
        expect(contrast(c.textMuted, c.surface)).toBeGreaterThanOrEqual(3);
        expect(contrast(c.textMuted, c.track)).toBeGreaterThanOrEqual(3);
        expect(contrast(c.surface, c.accentMark)).toBeGreaterThanOrEqual(3);
      });
    }

  test("are drawn in those colours, over the fill and past the track", () => {
    const view = readFileSync(join(import.meta.dir, "..", "src", "components", "train", "PlanEditorExtrasViews.tsx"), "utf8");
    expect(view).toContain("backgroundColor: c.textMuted, borderWidth: 1, borderColor: c.surface");
    expect(view).toMatch(/height: TRACK \+ MARK_OUT \* 2/);
    // Drawn after the track, so on top of the fill.
    expect(view.indexOf("guide.map(")).toBeGreaterThan(view.indexOf("backgroundColor: c.accentMark"));
  });
});
