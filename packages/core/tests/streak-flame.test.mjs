import { describe, expect, it } from "bun:test";
import { inflateSync } from "node:zlib";
import { crc32, encodePng } from "../src/png.ts";
import {
  STREAK_FLAME_PATH,
  STREAK_FLAME_PX,
  flattenSvgPath,
  streakFlameFileName,
  streakFlameLook,
  streakFlameMask,
  streakFlamePng,
} from "../src/streak-flame.ts";

const near = (a, b, d = 1e-6) => Math.abs(a - b) <= d;

describe("streak flame look", () => {
  it("is filled with a streak and an outline with none, as the app's badge", () => {
    expect(streakFlameLook(1)).toBe("filled");
    expect(streakFlameLook(12)).toBe("filled");
    expect(streakFlameLook(0)).toBe("outline");
    expect(streakFlameLook(-3)).toBe("outline");
    expect(streakFlameLook(Number.NaN)).toBe("outline");
  });
});

describe("flattenSvgPath", () => {
  it("draws lucide's flame as one shape that ends where it starts, inside the 24 x 24 box", () => {
    const sp = flattenSvgPath(STREAK_FLAME_PATH);
    expect(sp.length).toBe(1);
    const p = sp[0].points;
    expect(p[0]).toEqual([12, 3]);
    expect(near(p.at(-1)[0], 12) && near(p.at(-1)[1], 3)).toBe(true);
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    expect(near(Math.min(...xs), 5, 0.01)).toBe(true);
    expect(near(Math.max(...xs), 19, 0.01)).toBe(true);
    expect(near(Math.min(...ys), 3, 0.01)).toBe(true);
    // The bottom is the arc scaled up to a radius of 7 round (12, 15).
    expect(near(Math.max(...ys), 22, 0.01)).toBe(true);
  });

  it("scales up an arc whose radius cannot reach, and takes the sweep it is given", () => {
    const down = flattenSvgPath("M0 0A1 1 0 0 0 4 0")[0].points;
    const up = flattenSvgPath("M0 0a1 1 0 0 1 4 0")[0].points;
    expect(Math.max(...down.map((q) => q[1]))).toBeCloseTo(2, 5);
    expect(Math.min(...up.map((q) => q[1]))).toBeCloseTo(-2, 5);
  });

  it("reads flags written together, lines, curves and closes", () => {
    const sp = flattenSvgPath("M0 0h4v4H0zm10 0l1 1L12 0C13 1 14 1 15 0s2-1 3 0Q19 1 20 0t2 0a1 1 0 014 0", 4);
    expect(sp.length).toBe(2);
    expect(sp[0].closed).toBe(true);
    expect(sp[0].points.slice(0, 4)).toEqual([[0, 0], [4, 0], [4, 4], [0, 4]]);
    expect(sp[1].points[0]).toEqual([10, 0]);
    const end = sp[1].points.at(-1);
    expect(near(end[0], 26) && near(end[1], 0)).toBe(true);
  });

  it("refuses what it cannot draw", () => {
    expect(() => flattenSvgPath("M0 0 X 1 1")).toThrow();
    expect(() => flattenSvgPath("0 0")).toThrow();
  });
});

describe("streak flame mask", () => {
  const px = 48;
  const at = (m, x, y) => m[Math.floor((y / 24) * px) * px + Math.floor((x / 24) * px)];
  const filled = streakFlameMask("filled", px);
  const outline = streakFlameMask("outline", px);

  it("fills the inside only when filled", () => {
    expect(at(filled, 12, 16)).toBe(255);
    expect(at(outline, 12, 16)).toBe(0);
  });

  it("draws the 2-wide stroke in both", () => {
    // The bottom of the flame, on the path at (12, 22).
    expect(at(filled, 12, 21.9)).toBe(255);
    expect(at(outline, 12, 21.9)).toBe(255);
  });

  it("leaves the corners clear, and the outline never covers more than the filled flame", () => {
    for (const m of [filled, outline]) {
      expect(m[0]).toBe(0);
      expect(m[px * px - 1]).toBe(0);
    }
    for (let k = 0; k < px * px; k++) if (outline[k] > filled[k] + 13) throw new Error(`pixel ${k}`);
  });

  it("softens the edges", () => {
    expect([...outline].some((v) => v > 0 && v < 255)).toBe(true);
  });
});

describe("encodePng", () => {
  it("writes a PNG whose pixels read back as given", () => {
    const rgba = new Uint8Array(3 * 2 * 4).map((_, i) => (i * 37) & 0xff);
    const png = encodePng(3, 2, rgba);
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(3);
    expect(view.getUint32(20)).toBe(2);
    expect(png[24]).toBe(8);
    expect(png[25]).toBe(6);
    // Every chunk's CRC is right.
    let at = 8;
    const types = [];
    while (at < png.length) {
      const len = view.getUint32(at);
      types.push(String.fromCharCode(...png.subarray(at + 4, at + 8)));
      expect(view.getUint32(at + 8 + len)).toBe(crc32(png, at + 4, at + 8 + len));
      if (types.at(-1) === "IDAT") {
        const raw = inflateSync(png.subarray(at + 8, at + 8 + len));
        expect(raw.length).toBe(2 * (1 + 3 * 4));
        expect([...raw.subarray(1, 13)]).toEqual([...rgba.subarray(0, 12)]);
        expect([...raw.subarray(14, 26)]).toEqual([...rgba.subarray(12, 24)]);
      }
      at += 12 + len;
    }
    expect(types).toEqual(["IHDR", "IDAT", "IEND"]);
  });

  it("matches the CRC-32 everyone uses", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("splits large pictures over several stored blocks", () => {
    const png = encodePng(200, 200, new Uint8Array(200 * 200 * 4));
    const len = new DataView(png.buffer).getUint32(33);
    expect(inflateSync(png.subarray(41, 41 + len)).length).toBe(200 * (1 + 800));
  });

  it("refuses the wrong number of bytes", () => {
    expect(() => encodePng(2, 2, new Uint8Array(3))).toThrow();
  });
});

describe("streak flame PNG", () => {
  it("is black, its alpha the mask, at the widget size", () => {
    const png = streakFlamePng("filled");
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(STREAK_FLAME_PX);
    const len = view.getUint32(33);
    const raw = inflateSync(png.subarray(41, 41 + len));
    const mask = streakFlameMask("filled");
    const row = 1 + STREAK_FLAME_PX * 4;
    for (let y = 0; y < STREAK_FLAME_PX; y += 7) {
      for (let x = 0; x < STREAK_FLAME_PX; x += 5) {
        expect(raw[y * row + 1 + x * 4]).toBe(0);
        expect(raw[y * row + 1 + x * 4 + 3]).toBe(mask[y * STREAK_FLAME_PX + x]);
      }
    }
  });

  it("has a file name for each look and size, the same each time", () => {
    const a = streakFlameFileName("filled");
    expect(a).toMatch(/^streak-flame-filled-72-[0-9a-f]{8}\.png$/);
    expect(streakFlameFileName("filled")).toBe(a);
    expect(streakFlameFileName("outline")).not.toBe(a);
    expect(streakFlameFileName("filled", 48)).not.toBe(a);
  });
});
