import { describe, expect, it } from "bun:test";
import { musicBarTap, runFigureSizes, runFiguresBudget, runFiguresFit, runGiveWay, runNotesHeight, spokenRunDistance, spokenRunPace, spokenRunTime } from "../src/run-figures.ts";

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

describe("notes under the figures", () => {
  it("takes at most 2 lines of body text, capped at 1.3 times, with the gap above", () => {
    // 2 x 22 + 1 + 16 at the default size; 2 x ceil(22 x 1.3 = 28.6) + 1 + 16 at any size from 1.3 up.
    expect(runNotesHeight(1)).toBe(61);
    expect(runNotesHeight(1, 3.1)).toBe(75);
    expect(runNotesHeight(1, 1.3)).toBe(75);
    // Two notes: 2 x 59, 4 between them, 16 above.
    expect(runNotesHeight(2, 3.1)).toBe(138);
    expect(runNotesHeight(0, 3.1)).toBe(0);
    expect(runNotesHeight(Number.NaN)).toBe(0);
    expect(runNotesHeight(1, Number.NaN)).toBe(61);
  });

  it("plans the figures as if the auto-pause note were showing, so a stop changes nothing", () => {
    const moving = runFiguresBudget({ room: 300, shownNotes: 0, possibleNotes: 1, notesHidden: false, fontScale: 3.1 });
    const stopped = runFiguresBudget({ room: 225, shownNotes: 75, possibleNotes: 1, notesHidden: false, fontScale: 3.1 });
    expect(moving).toBe(225);
    expect(stopped).toBe(225);
    expect(runFigureSizes(moving, 3.1)).toEqual(runFigureSizes(stopped, 3.1));
    // Once the notes have given way, nothing is kept for them.
    expect(runFiguresBudget({ room: 300, shownNotes: 0, possibleNotes: 1, notesHidden: true, fontScale: 3.1 })).toBe(300);
  });
});

describe("what gives way so the figures fit", () => {
  const none = { barHeld: false, notesHidden: false };

  it("holds the full music panel to its bar first, when the figures do not fit at their smallest (248 points)", () => {
    const full = { full: true, height: 260, fullHeight: 260 };
    expect(runGiveWay({ budget: 247, fontScale: 3.1, state: none, notesReserve: 75, panel: full })).toEqual({ barHeld: true, notesHidden: false });
    expect(runGiveWay({ budget: 248, fontScale: 3.1, state: none, notesReserve: 75, panel: full })).toEqual(none);
  });

  it("then the notes, when the bar is already held, the panel is a bar or music is closed", () => {
    const bar = { full: false, height: 52, fullHeight: 260 };
    expect(runGiveWay({ budget: 230, fontScale: 3.1, state: { barHeld: true, notesHidden: false }, notesReserve: 75, panel: bar })).toEqual({ barHeld: true, notesHidden: true });
    expect(runGiveWay({ budget: 230, fontScale: 3.1, state: none, notesReserve: 75, panel: null })).toEqual({ barHeld: false, notesHidden: true });
    // With no notes that could appear, there is nothing more to give.
    expect(runGiveWay({ budget: 230, fontScale: 3.1, state: none, notesReserve: 0, panel: null })).toEqual(none);
  });

  it("brings back the last to give way first, and only when the figures would still fit with it", () => {
    const bar = { full: false, height: 52, fullHeight: 260 };
    const both = { barHeld: true, notesHidden: true };
    // The notes need 75: back at 323 (248 + 75), not at 322.
    expect(runGiveWay({ budget: 322, fontScale: 3.1, state: both, notesReserve: 75, panel: bar })).toEqual(both);
    expect(runGiveWay({ budget: 323, fontScale: 3.1, state: both, notesReserve: 75, panel: bar })).toEqual({ barHeld: true, notesHidden: false });
    // The full panel is 208 taller than the bar: let go at 456 (248 + 208), not at 455.
    const held = { barHeld: true, notesHidden: false };
    expect(runGiveWay({ budget: 455, fontScale: 3.1, state: held, notesReserve: 75, panel: bar })).toEqual(held);
    expect(runGiveWay({ budget: 456, fontScale: 3.1, state: held, notesReserve: 75, panel: bar })).toEqual(none);
    // Never let go without knowing how tall the full panel is.
    expect(runGiveWay({ budget: 900, fontScale: 3.1, state: held, notesReserve: 75, panel: { ...bar, fullHeight: null } })).toEqual(held);
  });

  it("does not switch back and forth: after giving way, the next step keeps it", () => {
    const full = { full: true, height: 260, fullHeight: 260 };
    const first = runGiveWay({ budget: 230, fontScale: 3.1, state: none, notesReserve: 75, panel: full });
    // Held: the bar frees 208 points, so the budget is now 438. It fits, and letting go would not.
    const next = runGiveWay({ budget: 438, fontScale: 3.1, state: first, notesReserve: 75, panel: { full: false, height: 52, fullHeight: 260 } });
    expect(next).toEqual(first);
  });

  it("a held bar keeps play and pause, or opens the audio apps when there is nothing to control", () => {
    expect(musicBarTap({ held: false, canControl: true })).toBe("expand");
    expect(musicBarTap({ held: false, canControl: false })).toBe("expand");
    expect(musicBarTap({ held: true, canControl: true })).toBe("none");
    expect(musicBarTap({ held: true, canControl: false })).toBe("chooseApp");
  });

  it("forgets the hold when music is closed", () => {
    expect(runGiveWay({ budget: 500, fontScale: 1, state: { barHeld: true, notesHidden: false }, notesReserve: 61, panel: null })).toEqual(none);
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
