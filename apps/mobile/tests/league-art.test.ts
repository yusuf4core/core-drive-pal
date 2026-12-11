import { describe, expect, test } from "bun:test";
import { LEAGUE_TIERS } from "@4core/core/game";
import { blankArt, DOWN_COLOURS, LEAGUE_COLOURS, leagueArt, medalArt, shade } from "../src/components/league/art";

const lum = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe("league badges", () => {
  test("every league has its own", () => expect(new Set(LEAGUE_TIERS.map((t) => JSON.stringify(leagueArt(t, "M 0 0 Z")))).size).toBe(LEAGUE_TIERS.length));
  test("each drawing is complete", () => {
    for (const art of [...LEAGUE_TIERS.map((t) => leagueArt(t, "M 0 0 Z")), medalArt("streak"), blankArt()]) {
      const ids = art.gradients.map((g) => g.id);
      for (const s of art.shapes) {
        expect(s.d).not.toContain("NaN");
        expect(s.fill !== undefined || ids.includes(s.paint ?? "")).toBe(true);
        if (s.fill) expect(s.fill).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });
  test("a ramp goes from its darkest to its lightest", () => expect([shade(["#000000", "#111111", "#222222", "#333333", "#ffffff"], -1), shade(["#000000", "#111111", "#222222", "#333333", "#ffffff"], 2)]).toEqual(["#000000", "#ffffff"]));
  test("a zone's words can be read on its tint, light and dark", () => {
    for (const scheme of ["light", "dark"] as const) {
      for (const c of [DOWN_COLOURS[scheme], ...LEAGUE_TIERS.map((t) => LEAGUE_COLOURS[t][scheme])]) {
        expect(contrast(c.text, c.soft)).toBeGreaterThan(4.5);
        expect(contrast(scheme === "dark" ? "#ffffff" : "#000000", c.soft)).toBeGreaterThan(7);
      }
    }
  });
});
