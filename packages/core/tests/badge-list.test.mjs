import { describe, expect, it } from "bun:test";
import { badgeProgress, badgeSections } from "../src/badge-list.ts";
import { BADGES } from "../src/game.ts";

const rows = (sections) => sections.flatMap((s) => s.rows);

describe("Badges list", () => {
  it("lists every badge in the catalogue once, grouped by family", () => {
    const sections = badgeSections([]);
    expect(rows(sections).map((r) => r.id).sort()).toEqual(BADGES.map((b) => b.id).sort());
    expect(sections.map((s) => s.family)).toEqual(["Consistency", "Strength", "Fuel", "Explorer", "Social"]);
    for (const s of sections) for (const r of s.rows) expect(r.family).toBe(s.family);
  });

  it("shows locked badges with how to earn them", () => {
    const streak = rows(badgeSections([])).find((r) => r.id === "consistency-7");
    expect(streak).toMatchObject({ earned: false, count: 0, countLabel: null, how: "Reach a 7-day streak" });
    expect(streak.accessibilityLabel).toBe("First week: not earned yet. Reach a 7-day streak to earn it.");
  });

  it("puts earned badges first in their family, with a count from two times up", () => {
    const sections = badgeSections([
      { code: "league-winner", count: 5, firstEarnedAt: "2026-12-01T00:00:00Z" },
      { code: "social-friend", count: 1, firstEarnedAt: "2026-12-02T00:00:00Z" },
    ]);
    const social = sections.find((s) => s.family === "Social").rows;
    expect(social.slice(0, 2).map((r) => r.id)).toEqual(["social-friend", "league-winner"]);
    const winner = social.find((r) => r.id === "league-winner");
    expect(winner.countLabel).toBe("× 5");
    expect(winner.accessibilityLabel).toBe("League winner: earned 5 times. You finished first in your weekly league.");
    expect(social.find((r) => r.id === "social-friend").countLabel).toBeNull();
    expect(social.slice(2).every((r) => !r.earned)).toBe(true);
  });

  it("ignores codes no longer in the catalogue, and never shows a count under 1", () => {
    const list = rows(badgeSections([{ code: "retired-badge", count: 3, firstEarnedAt: null }, { code: "strength-first", count: 0, firstEarnedAt: null }]));
    expect(list.some((r) => r.id === "retired-badge")).toBe(false);
    expect(list.find((r) => r.id === "strength-first")).toMatchObject({ earned: true, count: 1, countLabel: null });
  });

  it("counts badges earned, not times", () => {
    const p = badgeProgress(badgeSections([{ code: "league-winner", count: 5, firstEarnedAt: null }, { code: "fuel-perfect", count: 1, firstEarnedAt: null }]));
    expect(p.earned).toBe(2);
    expect(p.total).toBe(BADGES.length);
    expect(p.line).toBe(`2 of ${BADGES.length} earned`);
  });
});
