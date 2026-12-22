import { describe, expect, it } from "bun:test";
import { musicBarHeld, runFigureSizes, runFiguresFit, spokenRunDistance, spokenRunPace, spokenRunTime } from "../src/run-figures.ts";

// Every expected size below is worked out by hand from the rule, not from the module:
//   label line = ceil(18 x min(text size, 1.5)); room = available - 3 x label line - 3
//   scale = clamp(room / 393, 0.5, 1), where 393 = 1.35 x (96 + 80 + 44) + 2 x 48
//   figures and gap = floor(full x scale); label = min(floor(14 x text size), floor(0.6 x pace)), line = ceil(label x 18 / 14)
//   height = ceil(1.35 time) + ceil(1.35 distance) + ceil(1.35 pace) + 2 gap + 3 label lines

describe("live run figure sizes", () => {
  it("keeps the full sizes when there is room", () => {
    // 393 + 3 x 18 + 3 = 450.
    expect(runFigureSizes(450)).toEqual({ time: 96, distance: 80, pace: 44, gap: 48, label: 14, labelLine: 18 });
    expect(runFigureSizes(1000, 1)).toEqual({ time: 96, distance: 80, pace: 44, gap: 48, label: 14, labelLine: 18 });
  });

  it("shrinks everything by the same share, in whole points, once there is less", () => {
    // 449: room 392, scale 0.9975.
    expect(runFigureSizes(449)).toEqual({ time: 95, distance: 79, pace: 43, gap: 47, label: 14, labelLine: 18 });
    // 300 at the 1.5 text size: room 300 - 81 - 3 = 216, scale 0.5496. The label would be 21, held to 0.6 x 24 = 14.
    expect(runFigureSizes(300, 1.5)).toEqual({ time: 52, distance: 43, pace: 24, gap: 26, label: 14, labelLine: 18 });
  });

  it("fits the space it has, so Pause and Finish are never covered", () => {
    // 300 at 1.5: 71 + 59 + 33 + 52 + 54 = 269 points.
    expect(runFiguresFit(300, 1.5)).toBe(true);
    expect(runFiguresFit(450)).toBe(true);
    // iPhone SE, music panel open, largest text size: about 195 points. At the smallest sizes the figures need
    // 65 + 54 + 30 + 48 + 51 = 248, so they do not fit and the music panel has to give way.
    expect(runFiguresFit(195, 3.1)).toBe(false);
    expect(runFiguresFit(248, 1)).toBe(true);
    expect(runFiguresFit(247, 1)).toBe(false);
  });

  it("never goes below half size: pace is never under 22 points", () => {
    const floor = { time: 48, distance: 40, pace: 22, gap: 24, label: 13, labelLine: 17 };
    expect(runFigureSizes(0)).toEqual(floor);
    expect(runFigureSizes(-50)).toEqual(floor);
    expect(runFigureSizes(195, 3.1)).toEqual(floor);
    // A room that is not a number goes to the smallest size too, never to full size.
    expect(runFigureSizes(Number.NaN)).toEqual(floor);
    expect(runFiguresFit(Number.NaN)).toBe(false);
  });

  it("treats a text size that is not a number as the default", () => {
    expect(runFigureSizes(450, Number.NaN)).toEqual(runFigureSizes(450, 1));
    expect(runFigureSizes(450, 0)).toEqual(runFigureSizes(450, 1));
  });

  it("never draws a label bigger than its figure", () => {
    for (const available of [0, 120, 195, 260, 300, 380, 450, 700]) {
      for (const fontScale of [0.8, 1, 1.35, 1.5, 2, 3.1]) {
        const s = runFigureSizes(available, fontScale);
        expect(s.label).toBeLessThanOrEqual(Math.floor(s.pace * 0.6));
        expect(s.pace).toBeGreaterThanOrEqual(22);
      }
    }
  });

  it("never grows as the space gets smaller, and keeps time largest, then distance, then pace", () => {
    const heights = [700, 500, 400, 300, 250, 200, 150, 100];
    const sizes = heights.map((h) => runFigureSizes(h));
    for (let i = 1; i < sizes.length; i++) {
      for (const k of ["time", "distance", "pace", "gap", "label"]) expect(sizes[i][k]).toBeLessThanOrEqual(sizes[i - 1][k]);
    }
    for (const s of sizes) {
      expect(s.time).toBeGreaterThan(s.distance);
      expect(s.distance).toBeGreaterThan(s.pace);
    }
  });
});

describe("the music panel gives way before the figures shrink further", () => {
  it("holds the full panel to its bar when the figures no longer fit at their smallest", () => {
    expect(musicBarHeld({ room: 195, fontScale: 3.1, held: false, panelFull: true, panelHeight: 260, fullHeight: 260 })).toBe(true);
    expect(musicBarHeld({ room: 300, fontScale: 1.5, held: false, panelFull: true, panelHeight: 260, fullHeight: 260 })).toBe(false);
  });

  it("leaves the bar alone when it is already a bar", () => {
    expect(musicBarHeld({ room: 195, fontScale: 3.1, held: false, panelFull: false, panelHeight: 52, fullHeight: null })).toBe(false);
  });

  it("lets go only once the full panel would fit again, so it does not flick between the two", () => {
    // Bar 52, full 300: the figures would have 400 - 248 = 152 points, under the 248 they need.
    expect(musicBarHeld({ room: 400, fontScale: 3.1, held: true, panelFull: false, panelHeight: 52, fullHeight: 300 })).toBe(true);
    // Full 150: 302 points, and at the 1.5 text size the figures need 72 + 60 + 33 + 52 + 54 = 271.
    expect(musicBarHeld({ room: 400, fontScale: 3.1, held: true, panelFull: false, panelHeight: 52, fullHeight: 150 })).toBe(false);
    expect(musicBarHeld({ room: 400, fontScale: 3.1, held: true, panelFull: false, panelHeight: 52, fullHeight: null })).toBe(true);
  });
});

describe("live run figures spoken in words", () => {
  it("says the time in words, never as a clock", () => {
    expect(spokenRunTime(754)).toBe("Time: 12 minutes 34 seconds");
    expect(spokenRunTime(0)).toBe("Time: 0 seconds");
    expect(spokenRunTime(3725)).toBe("Time: 1 hour 2 minutes");
    expect(spokenRunTime(61)).not.toMatch(/\d:\d/);
  });

  it("says the distance as shown, in the session's unit", () => {
    expect(spokenRunDistance(3425, "km")).toBe("Kilometres: 3.42");
    expect(spokenRunDistance(1609.344 * 2, "mi")).toBe("Miles: 2.00");
  });

  it("says the pace per kilometre or mile in words", () => {
    expect(spokenRunPace(312, "km")).toBe("Pace: 5 minutes 12 seconds per kilometre");
    expect(spokenRunPace(480, "mi")).toBe("Pace: 8 minutes per mile");
    expect(spokenRunPace(301, "km", true)).toBe("Average pace: 5 minutes 1 second per kilometre");
    expect(spokenRunPace(600, "mi", true)).toBe("Average pace: 10 minutes per mile");
  });

  it("says there is no pace yet where the screen shows --:--", () => {
    for (const sec of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 6000]) {
      expect(spokenRunPace(sec, "km")).toBe("Pace: none yet");
      expect(spokenRunPace(sec, "mi", true)).toBe("Average pace: none yet");
    }
  });
});
