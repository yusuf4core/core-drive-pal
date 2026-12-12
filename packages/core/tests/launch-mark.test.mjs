import { describe, expect, it } from "bun:test";
import { BAND, FOUR_PATH, MARK_CORNERS, inkCentre, launchMark, outlinePoints } from "../src/launch-mark.ts";

const SQRT3 = Math.sqrt(3);
const coords = (path) => [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const near = (a, b, within = 0.05) => Math.hypot(a[0] - b[0], a[1] - b[1]) < within;
const lineDistance = (p, a, b) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);

describe("outlinePoints", () => {
  it("reads the corners of an M L Z outline, without repeats", () => {
    expect(outlinePoints("M0 0L10 0L10 0L10 10L0 0Z")).toEqual([[0, 0], [10, 0], [10, 10]]);
  });
  it("reads the real mark", () => {
    const points = outlinePoints(FOUR_PATH);
    expect(points.length).toBeGreaterThan(60);
    expect(Math.min(...points.map((p) => p[0]))).toBe(24);
    expect(Math.max(...points.map((p) => p[1]))).toBe(818);
  });
});

describe("inkCentre", () => {
  it("is the middle of a square", () => expect(inkCentre([[0, 0], [10, 0], [10, 10], [0, 10]])).toEqual([5, 5]));
  it("puts the 4's ink right of and below the middle of its box", () => {
    const [x, y] = inkCentre(outlinePoints(FOUR_PATH));
    expect(x).toBeCloseTo(510.4, 0);
    expect(y).toBeCloseTo(457.7, 0);
  });
});

describe("the mark's corners", () => {
  const points = outlinePoints(FOUR_PATH);
  const has = (p) => points.some((q) => q[0] === p[0] && q[1] === p[1]);
  it("are all corners of the real outline", () => {
    for (const p of [...MARK_CORNERS.uprightOuter, ...MARK_CORNERS.uprightInner, MARK_CORNERS.foot]) expect(has(p)).toBe(true);
  });
  it("give an upright as wide as BAND, with parallel edges", () => {
    const [a, b] = MARK_CORNERS.uprightOuter;
    for (const p of MARK_CORNERS.uprightInner) expect(Math.abs(lineDistance(p, a, b) - BAND)).toBeLessThan(0.5);
  });
});

describe("launchMark", () => {
  const mark = launchMark();
  const { cx, cy, r, corners } = mark.hex;
  it("centres a pointy-top hexagon on the 4's ink", () => {
    expect([cx, cy]).toEqual(mark.ink);
    expect(corners[0]).toEqual([cx, cy - r]);
    expect(corners[3]).toEqual([cx, cy + r]);
  });
  it("makes the 4 between 55 and 60% of the hexagon's height", () => {
    expect(mark.heightShare).toBeGreaterThan(0.55);
    expect(mark.heightShare).toBeLessThan(0.6);
  });
  it("joins exactly at the middle of the upper-right edge, on the upright's centre line", () => {
    const middle = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2];
    expect(near(mark.join, middle, 1e-6)).toBe(true);
    const [o0] = MARK_CORNERS.uprightOuter;
    const [i0] = MARK_CORNERS.uprightInner;
    const centre = [(o0[0] + i0[0]) / 2, (o0[1] + i0[1]) / 2];
    const along = [centre[0] + (MARK_CORNERS.uprightOuter[1][0] - o0[0]), centre[1] + (MARK_CORNERS.uprightOuter[1][1] - o0[1])];
    expect(lineDistance(mark.join, centre, along)).toBeLessThan(1e-6);
  });
  it("keeps the rest of the 4 clear of the hexagon", () => {
    expect(mark.clearance).toBeGreaterThan(0.1 * r);
  });
  it("traces the outline from the foot of the upright back to it", () => {
    const points = coords(mark.outline.path);
    expect(points[0]).toEqual([...MARK_CORNERS.foot]);
    expect(points[points.length - 1]).toEqual([...MARK_CORNERS.foot]);
    expect(points).toHaveLength(outlinePoints(FOUR_PATH).length + 1);
  });
  it("runs the line up the upright, out to the join, round the hexagon anticlockwise and back to the join", () => {
    const points = coords(mark.line.path);
    expect(points[0][1]).toBe(MARK_CORNERS.footMiddle);
    expect(near(points[1], mark.join)).toBe(true);
    expect(near(points[2], corners[0])).toBe(true);
    expect(near(points[3], corners[5])).toBe(true);
    expect(near(points[points.length - 1], mark.join)).toBe(true);
    expect(points).toHaveLength(9);
  });
  it("measures the pen's two parts", () => {
    expect(mark.line.length).toBeGreaterThan(6 * r);
    expect(mark.total).toBeCloseTo(mark.outline.length + mark.line.length, 6);
  });
  it("starts the line inside the upright", () => {
    const base = coords(mark.line.path)[0];
    expect(lineDistance(base, ...MARK_CORNERS.uprightOuter)).toBeCloseTo(BAND / 2, 0);
  });
  it("has the hexagon's slanted sides at 30 degrees", () => {
    const [a, b] = [corners[0], corners[1]];
    expect(Math.atan2(b[1] - a[1], b[0] - a[0])).toBeCloseTo(Math.atan2(1, SQRT3), 6);
  });
});
