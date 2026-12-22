import { describe, expect, it } from "bun:test";
import { RUN_FIGURES_FULL, RUN_FIGURES_MIN_SCALE, runFigureSizes, runFiguresHeight, spokenRunDistance, spokenRunPace, spokenRunTime } from "../src/run-figures.ts";

describe("live run figure sizes", () => {
  it("keeps the full sizes when there is room", () => {
    expect(runFigureSizes(500)).toEqual({ time: 96, distance: 80, pace: 44, gap: 48 });
    expect(runFigureSizes(runFiguresHeight(RUN_FIGURES_FULL, 18), 18)).toEqual(RUN_FIGURES_FULL);
  });

  it("fits the space it has, so Pause and Finish are never covered", () => {
    // iPhone SE, music panel open, largest text size: about 195 pt left, labels 27 pt tall.
    for (const [available, label] of [[195, 27], [260, 18], [300, 27], [380, 18]]) {
      const s = runFigureSizes(available, label);
      expect(runFiguresHeight(s, label)).toBeLessThanOrEqual(available);
    }
  });

  it("shrinks everything by the same share, in whole points", () => {
    const s = runFigureSizes(250, 18);
    expect(s.time).toBeLessThan(96);
    for (const k of ["time", "distance", "pace", "gap"]) expect(Number.isInteger(s[k])).toBe(true);
    expect(s.time / 96).toBeCloseTo(s.distance / 80, 1);
  });

  it("never goes below the smallest size, even with no room at all", () => {
    const floor = runFigureSizes(0, 27);
    expect(floor.time).toBe(Math.floor(96 * RUN_FIGURES_MIN_SCALE));
    expect(runFigureSizes(-50)).toEqual(runFigureSizes(0, 18));
  });

  it("never grows as the space gets smaller, and keeps time largest, then distance, then pace", () => {
    const heights = [700, 500, 400, 300, 250, 200, 150, 100];
    const sizes = heights.map((h) => runFigureSizes(h, 18));
    for (let i = 1; i < sizes.length; i++) {
      for (const k of ["time", "distance", "pace", "gap"]) expect(sizes[i][k]).toBeLessThanOrEqual(sizes[i - 1][k]);
    }
    for (const s of sizes) {
      expect(s.time).toBeGreaterThan(s.distance);
      expect(s.distance).toBeGreaterThan(s.pace);
    }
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
