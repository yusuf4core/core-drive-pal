import { describe, expect, it } from "bun:test";
import { closenessText, loopRows, problemText, retrySameDistance, routeDistance, surfaceText } from "../src/route-suggest-text.ts";

describe("route words", () => {
  it("writes distances in the member’s unit", () => {
    expect(routeDistance(5230, "km")).toBe("5.2 km");
    expect(routeDistance(5000, "km")).toBe("5 km");
    expect(routeDistance(8047, "mi")).toBe("5 mi");
  });

  it("says how close a loop is to the asked distance", () => {
    expect(closenessText({ offByShare: 0.015 })).toBe("Right on distance");
    expect(closenessText({ offByShare: 0.04 })).toBe("4% longer");
    expect(closenessText({ offByShare: -0.12 })).toBe("12% shorter");
  });

  it("says what a loop is mostly on", () => {
    expect(surfaceText({ pathShare: 0.9 })).toBe("Mostly paths");
    expect(surfaceText({ pathShare: 0.1 })).toBe("Mostly streets");
    expect(surfaceText({ pathShare: 0.4 })).toBe("Paths and streets");
  });

  it("names loops in order, with a screen reader label", () => {
    const rows = loopRows([{ id: "loop-1", distanceM: 5200, offByShare: 0.04, pathShare: 0.8 }, { id: "loop-2", distanceM: 4900, offByShare: -0.02, pathShare: 0.3 }], "km");
    expect(rows.map((r) => r.name)).toEqual(["Route 1", "Route 2"]);
    expect(rows[0].label).toBe("Route 1, 5.2 km, 4% longer, Mostly paths");
  });

  it("has a title and line for every state with no loops, with no exclamation marks", () => {
    for (const p of ["none", "offline", "slow", "cap", "too-big", "unavailable", "signed-out", "bad-request"]) {
      const { title, body } = problemText(p);
      expect(title.length).toBeGreaterThan(0);
      expect(body.length).toBeGreaterThan(0);
      expect(`${title}${body}`).not.toContain("!");
    }
    expect(problemText("none").title).toBe("No route found near you");
    expect(retrySameDistance("unavailable")).toBe(true);
    expect(retrySameDistance("none")).toBe(false);
    expect(retrySameDistance("too-big")).toBe(false);
  });
});
