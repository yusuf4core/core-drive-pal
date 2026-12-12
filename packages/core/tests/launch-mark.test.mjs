import { describe, expect, it } from "bun:test";
import { FOUR_PATH, inkCentre, launchDrawing, outlinePoints } from "../src/launch-mark.ts";

const SQRT3 = Math.sqrt(3);
// A point's place relative to a flat-top hexagon: 1 on the edge, under 1 inside.
const reach = ([x, y], { cx, cy, r }) => Math.max(Math.abs(y - cy) / ((r * SQRT3) / 2), (Math.abs(x - cx) + Math.abs(y - cy) / SQRT3) / r);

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
  it("puts the 4's ink right of and below the middle of its box, which is why box-centring looked off", () => {
    const [x, y] = inkCentre(outlinePoints(FOUR_PATH));
    expect(x).toBeCloseTo(510.4, 0);
    expect(y).toBeCloseTo(457.7, 0);
  });
});

describe("launchDrawing", () => {
  const drawing = launchDrawing();
  it("holds the whole mark inside the hexagon, with both sharp tips touching it", () => {
    for (const p of outlinePoints(FOUR_PATH)) expect(reach(p, drawing.hex)).toBeLessThanOrEqual(1 + 1e-9);
    expect(reach(drawing.tip, drawing.hex)).toBeGreaterThan(0.995);
    expect(reach([24, 621], drawing.hex)).toBeGreaterThan(0.995);
  });
  it("centres the hexagon on the ink: level with it, and within 2% of the mark's width across", () => {
    expect(drawing.hex.cy).toBeCloseTo(drawing.ink[1], 6);
    expect(Math.abs(drawing.hex.cx - drawing.ink[0])).toBeLessThan(800 * 0.02);
  });
  it("starts at the top tip, goes down the diagonal first, and the hexagon closes where it joined the mark", () => {
    const [first, second] = [...drawing.path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(first).toEqual([816, 24]);
    expect(second[0]).toBeLessThan(first[0]);
    expect(second[1]).toBeGreaterThan(first[1]);
    const points = [...drawing.path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const join = points[points.length - 1];
    expect(Math.hypot(join[0] - 816, join[1] - 24)).toBeLessThan(2);
    expect(reach(join, drawing.hex)).toBeCloseTo(1, 4);
    expect(drawing.path.match(/M/g)).toHaveLength(1);
  });
  it("measures both parts of the line", () => {
    expect(drawing.hexLength).toBeGreaterThan(6 * drawing.hex.r);
    expect(drawing.hexLength).toBeLessThan(6 * drawing.hex.r + 4);
    expect(drawing.markLength).toBeCloseTo(5141, -1);
    expect(drawing.total).toBeCloseTo(drawing.markLength + drawing.hexLength, 6);
  });
});
