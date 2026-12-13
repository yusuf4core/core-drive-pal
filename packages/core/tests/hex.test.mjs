import { describe, expect, it } from "bun:test";
import { hexDashOffset, hexPath, hexPerimeter, hexLinesFit } from "../src/hex.ts";

describe("hexPath", () => {
  it("matches the web hexagon: pointy top, clockwise from the top vertex", () => {
    expect(hexPath(29, 36)).toBe("M 36,7 L 61.1147366,21.5 L 61.1147366,50.5 L 36,65 L 10.885263400000003,50.5 L 10.885263400000003,21.5 Z");
  });

  it("takes a separate vertical centre", () => {
    expect(hexPath(10, 50, 20).startsWith("M 50,10 ")).toBe(true);
  });
});

describe("hexDashOffset", () => {
  it("is the full outline at 0% and nothing at 100%", () => {
    expect(hexPerimeter(10)).toBe(60);
    expect(hexDashOffset(10, 0)).toBe(60);
    expect(hexDashOffset(10, 100)).toBe(0);
    expect(hexDashOffset(10, 50)).toBe(30);
  });

  it("clamps out of range and bad values", () => {
    expect(hexDashOffset(10, 140)).toBe(0);
    expect(hexDashOffset(10, -5)).toBe(60);
    expect(hexDashOffset(10, Number.NaN)).toBe(60);
  });
});

describe("hexLinesFit", () => {
  it("passes lines that sit inside and fails one that reaches a side", () => {
    expect(hexLinesFit(50, 10, 6, [{ width: 60, height: 20 }, { width: 30, height: 12 }])).toBe(true);
    expect(hexLinesFit(50, 10, 6, [{ width: 70, height: 20 }])).toBe(false);
  });

  it("checks each line at its own height, so a wide line in the middle fits between narrow ones", () => {
    // As one 60 by 46 block its corners would cross the sloping sides.
    expect(hexLinesFit(50, 10, 6, [{ width: 20, height: 18 }, { width: 60, height: 10 }, { width: 20, height: 18 }])).toBe(true);
    expect(hexLinesFit(50, 10, 6, [{ width: 60, height: 18 }, { width: 60, height: 10 }, { width: 60, height: 18 }])).toBe(false);
  });

  it("fails a stack taller than the hexagon", () => {
    expect(hexLinesFit(50, 10, 6, [{ width: 10, height: 80 }])).toBe(false);
  });
});
