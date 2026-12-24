import { describe, expect, it } from "bun:test";
import { chosenLine, closenessText, locationText, loopRows, mapLabel, privacyLine, problemAction, problemText, routeDistance, routeEntryShows, routesFoundSpoken, routeShortDistance, surfaceText } from "../src/route-suggest-text.ts";
import { loopLabelPoint, routeMapLines } from "../src/route-suggest.ts";

describe("the lines on the map of suggested routes", () => {
  const a = [[51.5, -0.1], [51.51, -0.1], [51.5, -0.1]];
  const b = [[51.5, -0.1], [51.5, -0.12], [51.5, -0.1]];
  const c = [[51.5, -0.1], [51.49, -0.1], [51.5, -0.1]];
  const routes = [a, b, c];
  const chosenOf = (lines) => lines.filter((l) => l.role === "chosen");

  it("draws the chosen route's own points, on top, over its halo, for every selection", () => {
    for (const [i, points] of routes.entries()) {
      const lines = routeMapLines(routes, i);
      expect(lines.map((l) => l.role)).toEqual(["other", "other", "halo", "chosen"]);
      expect(chosenOf(lines)).toHaveLength(1);
      expect(lines.at(-1).points).toBe(points);
      expect(lines.at(-2).points).toBe(points);
      expect(lines.filter((l) => l.role === "other").map((l) => l.route)).toEqual([0, 1, 2].filter((r) => r !== i));
    }
  });

  it("changes every key, and the chosen line's points, when the selection changes (Route 1 to Route 2 included)", () => {
    const one = routeMapLines(routes, 0);
    const two = routeMapLines(routes, 1);
    expect(chosenOf(one)[0].points).toBe(a);
    expect(chosenOf(two)[0].points).toBe(b);
    const keysOne = new Set(one.map((l) => l.key));
    for (const l of two) expect(keysOne.has(l.key)).toBe(false);
    expect(new Set(two.map((l) => l.key)).size).toBe(two.length);
  });

  it("falls back to the first route for a selection out of range, and draws nothing with no routes", () => {
    expect(chosenOf(routeMapLines(routes, 7))[0].points).toBe(a);
    expect(chosenOf(routeMapLines(routes, -1))[0].points).toBe(a);
    expect(routeMapLines([], 0)).toEqual([]);
    expect(routeMapLines([a], 0).map((l) => l.role)).toEqual(["halo", "chosen"]);
  });
});

describe("route words", () => {
  it("writes distances in the member’s unit", () => {
    expect(routeDistance(5230, "km")).toBe("5.2 km");
    expect(routeDistance(5000, "km")).toBe("5 km");
    expect(routeDistance(8047, "mi")).toBe("5 mi");
  });

  it("writes short distances in metres under 1 km, and miles never under 0.1", () => {
    expect(routeShortDistance(318, "km")).toBe("320 m");
    expect(routeShortDistance(500, "km")).toBe("500 m");
    expect(routeShortDistance(3, "km")).toBe("10 m");
    expect(routeShortDistance(1400, "km")).toBe("1.4 km");
    expect(routeShortDistance(500, "mi")).toBe("0.3 mi");
    expect(routeShortDistance(20, "mi")).toBe("0.1 mi");
  });

  it("puts the rounding in the privacy line in the member’s unit", () => {
    expect(privacyLine("km")).toContain("about 500 m before");
    expect(privacyLine("mi")).toContain("about 0.3 mi before");
    expect(privacyLine("mi")).not.toContain(" m ");
  });

  it("says where the chosen route starts in one line", () => {
    expect(chosenLine({ distanceM: 5230, toStartM: 318 }, "km")).toBe("5.2 km route, starts 320 m from you");
    expect(chosenLine({ distanceM: 8047, toStartM: 900 }, "mi")).toBe("5 mi route, starts 0.6 mi from you");
    expect(chosenLine({ distanceM: 5230, toStartM: 20 }, "km")).toBe("5.2 km route, starts where you are");
  });

  it("says how close a route is to the asked distance", () => {
    expect(closenessText({ offByShare: 0.015 })).toBe("Right on distance");
    expect(closenessText({ offByShare: 0.04 })).toBe("4% longer");
    expect(closenessText({ offByShare: -0.12 })).toBe("12% shorter");
  });

  it("says what a route is mostly on", () => {
    expect(surfaceText({ pathShare: 0.9 })).toBe("Mostly paths");
    expect(surfaceText({ pathShare: 0.1 })).toBe("Mostly streets");
    expect(surfaceText({ pathShare: 0.4 })).toBe("Paths and streets");
  });

  it("names routes in order, in whole sentences, with a screen reader label and what is said when they arrive", () => {
    const rows = loopRows([{ id: "loop-1", distanceM: 5200, offByShare: 0.04, pathShare: 0.8 }, { id: "loop-2", distanceM: 4900, offByShare: -0.02, pathShare: 0.3 }], "km");
    expect(rows.map((r) => r.name)).toEqual(["Route 1", "Route 2"]);
    expect(rows[0].title).toBe("Route 1 · 5.2 km");
    expect(rows[0].detail).toBe("4% longer. Mostly paths");
    expect(rows[0].label).toBe("Route 1, 5.2 km, 4% longer, Mostly paths");
    expect(routesFoundSpoken(rows, 0)).toBe("Selected: Route 1, 5.2 km, 4% longer, Mostly paths");
    expect(routesFoundSpoken([], 0)).toBe("");
    expect(mapLabel(rows, 1)).toBe("Map of the suggested routes, numbered as in the list. Route 2 is highlighted.");
  });

  it("has a title and line for every state with no routes, with no exclamation marks", () => {
    for (const p of ["none", "offline", "slow", "cap", "too-big", "unavailable", "signed-out", "bad-request"]) {
      const { title, body } = problemText(p);
      expect(title.length).toBeGreaterThan(0);
      expect(body.length).toBeGreaterThan(0);
      expect(`${title}${body}`).not.toContain("!");
    }
    expect(problemText("none").title).toBe("No route found near you");
  });

  it("offers a way on that matches the words", () => {
    expect(problemAction("unavailable")).toBe("retry");
    expect(problemAction("offline")).toBe("retry");
    expect(problemAction("none")).toBe("otherDistance");
    expect(problemAction("too-big")).toBe("otherDistance");
    // “Wait a minute” and today’s limit: nothing to press but Close.
    expect(problemAction("slow")).toBe("close");
    expect(problemAction("cap")).toBe("close");
  });

  it("tells location never asked apart from turned off, and never asks for it here", () => {
    expect(locationText("ask")).toEqual({ title: "Location isn’t allowed yet", body: expect.stringContaining("Start a session once"), settings: false });
    expect(locationText("denied")).toMatchObject({ title: "Location is off for 4Core", settings: true });
    expect(locationText("off")).toMatchObject({ title: "Location services are off", settings: true });
    expect(routeEntryShows(null)).toBe(false);
    expect(routeEntryShows("ask")).toBe(false);
    for (const a of ["granted", "denied", "off"]) expect(routeEntryShows(a)).toBe(true);
  });

  it("uses one word, “route”, for the member", () => {
    const words = [problemText("none").body, loopRows([{ id: "a", distanceM: 1, offByShare: 0, pathShare: 0 }], "km")[0].label, locationText("ask").body];
    for (const w of words) expect(w.toLowerCase()).not.toContain("loop");
  });
});

describe("route numbers on the map", () => {
  it("sit at each route’s point farthest from its start", () => {
    expect(loopLabelPoint([[51.5, -0.1], [51.501, -0.1], [51.503, -0.1], [51.501, -0.1], [51.5, -0.1]])).toEqual([51.503, -0.1]);
    expect(loopLabelPoint([])).toBe(null);
  });
});
