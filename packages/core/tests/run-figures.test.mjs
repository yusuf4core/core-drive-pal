import { describe, expect, it } from "bun:test";
import { musicBarA11y, musicBarTap, RUN_START, runKindsOneRow, runKindWords, runFigureSizes, runFiguresFit, runFiguresRoom, runGiveWay, runGiveWayWithGuide, runGuideOpen, runNotesHeight, runStatusLine, RUN_FIXED, RUN_NOTE, spokenRunDistance, spokenRunPace, spokenRunTime } from "../src/run-figures.ts";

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

  it("works out the figures’ room from the area, the panel, the strip and the reserved notes area, never from the notes shown", () => {
    // 600 - (260 + 16) - (40 + 16) - 61 at the default size, with one note possible.
    expect(runFiguresRoom({ area: 600, panelHeight: 260, strip: 40, possibleNotes: 1, notesHidden: false, fontScale: 1 })).toBe(207);
    // Music closed and no strip: only the notes area. A crash makes room for two notes: 600 - 138 at 3.1.
    expect(runFiguresRoom({ area: 600, panelHeight: null, strip: 0, possibleNotes: 1, notesHidden: false, fontScale: 1 })).toBe(539);
    expect(runFiguresRoom({ area: 600, panelHeight: null, strip: 0, possibleNotes: 2, notesHidden: false, fontScale: 3.1 })).toBe(462);
    // Once the notes have given way, nothing is kept for them.
    expect(runFiguresRoom({ area: 600, panelHeight: null, strip: 0, possibleNotes: 2, notesHidden: true, fontScale: 3.1 })).toBe(600);
  });

  it("keeps the reserve whole when the note is shorter than it, or there is no note: a stop changes nothing", () => {
    // The reviewer’s case: default text, a full panel of 260, a 562 point area, a one-line auto-pause note.
    const room = runFiguresRoom({ area: 562, panelHeight: 260, strip: 0, possibleNotes: 1, notesHidden: false, fontScale: 1 });
    expect(room).toBe(562 - 276 - 61);
    const oneLine = 22 + 1;
    const reserve = runNotesHeight(1, 1) - RUN_NOTE.gap;
    // The notes area is laid out at its reserved height, so the room measured on screen is the same with no note
    // (moving), a one-line note or a two-line note (stopped).
    for (const content of [0, oneLine, reserve]) expect(562 - 276 - RUN_NOTE.gap - Math.max(reserve, content)).toBe(room);
    // 225 is under the 248 the figures need, so the panel is held to its bar (52): 562 - 68 - 61 = 433. Letting it go
    // would need 248 + 208, so it stays held, the same moving or stopped, at every stop.
    const held = runGiveWay({ budget: room, fontScale: 1, state: { barHeld: false, notesHidden: false }, notesReserve: 61, panel: { full: true, height: 260, fullHeight: 260 } });
    expect(held).toEqual({ barHeld: true, notesHidden: false });
    const asBar = runFiguresRoom({ area: 562, panelHeight: 52, strip: 0, possibleNotes: 1, notesHidden: false, fontScale: 1 });
    expect(asBar).toBe(433);
    for (let i = 0; i < 4; i++) expect(runGiveWay({ budget: asBar, fontScale: 1, state: held, notesReserve: 61, panel: { full: false, height: 52, fullHeight: 260 } })).toEqual(held);
  });
});

describe("the live screen settles, and auto-pause never moves anything (sweep)", () => {
  // A model of the screen: an area of `height` holds the music panel (full, bar or closed), the figures and the notes
  // area. The notes area is a fixed box (runNotesHeight less the gap above it) whatever the notes in it; the figures get
  // what is left, as measured on screen. The panel lays out one step after a hold, as it does on the phone.
  const lineAt = (fs) => Math.ceil(RUN_NOTE.line * Math.min(fs, RUN_NOTE.maxScale));
  const contentHeight = (notes, fs) => (notes.length === 0 ? 0 : notes.reduce((a, lines) => a + lines * lineAt(fs) + 1, 0) + (notes.length - 1) * RUN_NOTE.between);
  const BAR = 52;
  const FULL = 260;

  function screen(height, fs, mode, recovered, notes, state, laidOut) {
    const possible = recovered ? 2 : 1;
    const reserve = runNotesHeight(possible, fs);
    const box = reserve - RUN_NOTE.gap;
    const content = contentHeight(notes, fs);
    expect(content).toBeLessThanOrEqual(box);
    const panelHeight = laidOut === null ? null : laidOut.height;
    const measured = height - (panelHeight === null ? 0 : panelHeight + 16) - (state.notesHidden ? 0 : RUN_NOTE.gap + Math.max(box, content));
    const room = runFiguresRoom({ area: height, panelHeight, strip: 0, possibleNotes: possible, notesHidden: state.notesHidden, fontScale: fs });
    expect(measured).toBe(room);
    return { room, reserve };
  }

  function layout(mode, state) {
    if (mode === "closed") return null;
    const full = mode === "full" && !state.barHeld;
    return { full, height: full ? FULL : BAR, fullHeight: FULL };
  }

  function settle(height, fs, mode, recovered, notes, start) {
    let state = start ?? { barHeld: false, notesHidden: false };
    let laidOut = layout(mode, state);
    for (let i = 0; i < 6; i++) {
      const { room, reserve } = screen(height, fs, mode, recovered, notes, state, laidOut);
      const next = runGiveWay({ budget: room, fontScale: fs, state, notesReserve: reserve, panel: laidOut });
      const nextLaidOut = layout(mode, next);
      if (JSON.stringify(next) === JSON.stringify(state) && JSON.stringify(nextLaidOut) === JSON.stringify(laidOut)) {
        return { state, laidOut, room, reserve, sizes: runFigureSizes(room, fs) };
      }
      state = next;
      laidOut = nextLaidOut;
    }
    throw new Error(`did not settle: ${height} ${fs} ${mode}`);
  }

  it("over heights 120 to 770, text sizes 0.82 to 3.12, the panel full, bar or closed, and 0 to 2 notes of 1 or 2 lines", () => {
    const scales = [0.82, 0.88, 1, 1.12, 1.23, 1.3, 1.35, 1.5, 1.76, 2, 2.35, 2.76, 3.12];
    let cases = 0;
    for (let height = 120; height <= 770; height += 1) {
      for (const fs of scales) {
        for (const mode of ["full", "bar", "closed"]) {
          for (const recovered of [false, true]) {
            const crashNote = recovered ? [[1], [2]] : [[]];
            for (const crash of crashNote) {
              for (const pauseLines of [1, 2]) {
                const moving = crash;
                const stopped = [pauseLines, ...crash];
                const a = settle(height, fs, mode, recovered, moving);
                // Stop, then start again, from the settled screen: nothing changes.
                const b = settle(height, fs, mode, recovered, stopped, a.state);
                const c = settle(height, fs, mode, recovered, moving, b.state);
                for (const x of [b, c]) {
                  expect(x.state).toEqual(a.state);
                  expect(x.laidOut).toEqual(a.laidOut);
                  expect(x.sizes).toEqual(a.sizes);
                }
                // Give and release are never both true once settled.
                const fit = (h) => runFiguresFit(h, fs);
                const give = !fit(a.room) && ((a.laidOut?.full && !a.state.barHeld) || (!a.state.notesHidden && a.reserve > 0));
                const release = (a.state.notesHidden && fit(a.room - a.reserve)) || (!a.state.notesHidden && a.state.barHeld && a.laidOut !== null && fit(a.room - (FULL - a.laidOut.height)));
                expect(give && release).toBe(false);
                expect(give || release).toBe(false);
                cases++;
              }
            }
          }
        }
      }
    }
    expect(cases).toBe(651 * 13 * 3 * 3 * 2);
  });

  it("waits for the panel to lay out as a bar before anything else gives way", () => {
    const held = { barHeld: true, notesHidden: false };
    // The hold is set, but the panel still reports full: nothing more gives way yet, even with no room.
    expect(runGiveWay({ budget: 10, fontScale: 1, state: held, notesReserve: 61, panel: { full: true, height: 260, fullHeight: 260 } })).toEqual(held);
    // Once it is a bar, the rule goes on.
    expect(runGiveWay({ budget: 10, fontScale: 1, state: held, notesReserve: 61, panel: { full: false, height: 52, fullHeight: 260 } })).toEqual({ barHeld: true, notesHidden: true });
  });
});

describe("how the slim bar is heard", () => {
  it("is a button only when a tap does something, with a hint saying what", () => {
    expect(musicBarA11y("expand")).toEqual({ role: "button", hint: "Opens the music player" });
    expect(musicBarA11y("chooseApp")).toEqual({ role: "button", hint: "Opens the list of music apps" });
    // Held with an app it can control: play and pause stay, the tap does nothing, so it is not announced as a button.
    expect(musicBarA11y("none")).toEqual({ role: "text", hint: undefined });
    expect(musicBarA11y(musicBarTap({ held: true, canControl: true }))).toEqual({ role: "text", hint: undefined });
    expect(musicBarA11y(musicBarTap({ held: true, canControl: false })).hint).toBe("Opens the list of music apps");
  });
});

describe("the status line", () => {
  it("says the session’s own word, and after a crash still says paused or auto-paused", () => {
    expect(runStatusLine({ status: "auto-paused", words: "Auto-paused", recovered: false })).toEqual({ shown: "Auto-paused", spoken: "Auto-paused" });
    expect(runStatusLine({ status: "recording", words: "Recording", recovered: true })).toEqual({ shown: "Recording, unfinished", spoken: "Recording, unfinished" });
    expect(runStatusLine({ status: "auto-paused", words: "Auto-paused", recovered: true })).toEqual({ shown: "Auto-paused, unfinished", spoken: "Auto-paused, unfinished" });
    expect(runStatusLine({ status: "paused", words: "Paused", recovered: true })).toEqual({ shown: "Paused, unfinished", spoken: "Paused, unfinished" });
  });

  it("after a crash, shows the session’s own word first, so a line cut short still says what the session is doing", () => {
    const words = { recording: "Recording", paused: "Paused", "auto-paused": "Auto-paused" };
    for (const [status, word] of Object.entries(words)) {
      const line = runStatusLine({ status, words: word, recovered: true });
      expect(line.shown.startsWith(word)).toBe(true);
      // The screen reader hears the same words as shown, whole: the session's own word and that it is unfinished.
      expect(line.spoken).toBe(line.shown);
      expect(line.spoken.startsWith(word)).toBe(true);
      expect(line.spoken).toContain("unfinished");
    }
  });

  it("keeps the recovered line short enough to be whole on an iPhone SE at the largest text size", () => {
    // A recovered session is always paused (recoverRun) until it resumes, which ends the recovered state. The status
    // text is about 211 points wide on an SE beside the two 40 point buttons; at the largest size its text is capped
    // at 32 points and shrinks to 0.6 of that, about 19 points, where Geist semibold fits about 19 characters.
    const recovered = runStatusLine({ status: "paused", words: "Paused", recovered: true });
    const fits = Math.floor(211 / (32 * RUN_FIXED.statusMinScale * 0.55));
    expect(recovered.shown.length).toBeLessThanOrEqual(fits);
    // What is said matches what is shown, in every state.
    for (const status of ["recording", "paused", "auto-paused"]) {
      for (const rec of [false, true]) {
        const line = runStatusLine({ status, words: status, recovered: rec });
        expect(line.spoken).toBe(line.shown);
      }
    }
  });

  it("takes the same height whatever it says, so the figures' area never changes at a stop", () => {
    // Every wording differs in length (and will in every language), so the line never wraps: one line, shrunk to fit.
    const lines = new Set();
    for (const recovered of [false, true]) {
      for (const status of ["recording", "paused", "auto-paused"]) lines.add(runStatusLine({ status, words: status, recovered }).shown);
    }
    expect(Math.max(...[...lines].map((l) => l.length))).toBeGreaterThan(Math.min(...[...lines].map((l) => l.length)) * 2);
    expect(RUN_FIXED.statusLines).toBe(1);
    expect(RUN_FIXED.statusMinScale).toBeGreaterThan(0);
    expect(RUN_FIXED.statusMinScale).toBeLessThan(1);
  });

  it("keeps the controls row as tall as Pause, so a pause or a resume changes nothing above it", () => {
    // Pause is 96 points; Finish and Resume are 56 (48 + 8), so the row is held at 96 either way.
    expect(RUN_FIXED.controls).toBe(96);
    expect(48 + 8).toBeLessThanOrEqual(RUN_FIXED.controls);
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

describe("the start screen", () => {
  it("pins a Start button whose one word fits inside it at the largest text size", () => {
    // Start is the heading style: Saira semibold, 20 points, capped at 1.5 times. Saira's letters average under 0.6 em.
    const word = "Start";
    expect(word.length * 20 * RUN_START.labelMaxScale * 0.6).toBeLessThan(RUN_START.button - 16);
    // At least a full-size target, as the audit asks of primary actions.
    expect(RUN_START.button).toBeGreaterThanOrEqual(48);
    // The gap above the pinned button is the screen's own gap, space.xl (20), as it was before Start was pinned.
    expect(RUN_START.gap).toBe(20);
  });

  it("fits an iPhone SE at the default text size without scrolling, laid out as before (Run, location on)", () => {
    // The SE is 667 points tall, 20 of them the status bar, no home indicator. Heights at the default size, from the
    // type scale (apps/mobile/src/ui/tokens.ts): label 18, bodyStrong 22, display 44, body 22, caption 18; space.lg 16,
    // space.xl 20, space.md 12. The choices are one row (runKindsOneRow), as tall as “Open-water swim” in three lines
    // of its 61 point column; the location card’s text takes 4 lines at the SE’s width, the spoken-splits hint 2.
    const top = 20;
    const footer = RUN_START.gap + RUN_START.button + 0 + 20;
    const room = 667 - footer;
    const gaps = 5 * 20;
    const content =
      top + 16 + // padding above, under the status bar
      22 + // “Record a session” and Close
      44 + // the activity's name
      3 * 22 + // the choices, one row
      (16 + 18 + 8 + 4 * 22 + 16) + // the location card
      (12 + 18 + 2 * 18 + 12) + // spoken splits
      gaps;
    expect(content).toBeLessThanOrEqual(room);
    // About 20 points to spare, as on main. Not enough for another entry of about 80 points: with one more, it scrolls.
    expect(room - content).toBeLessThan(80);
  });
});

describe("the start screen's activity choices", () => {
  it("breaks names only between words and after a hyphen", () => {
    expect(runKindWords("Open-water swim")).toEqual(["Open-", "water", "swim"]);
    expect(runKindWords("Run")).toEqual(["Run"]);
  });

  it("stays one row while every part fits its column, and wraps by whole names once one would not", () => {
    // Five choices in 335 points with 8 between: 60.6 points a column.
    const words = (w) => [[30], [36], [33], [31], [40, w, 35]];
    expect(runKindsOneRow({ words: words(48), width: 335, gap: 8 })).toBe(true);
    expect(runKindsOneRow({ words: words(60.6), width: 335, gap: 8 })).toBe(true);
    expect(runKindsOneRow({ words: words(61), width: 335, gap: 8 })).toBe(false);
    // Not measured yet: one row, as before.
    expect(runKindsOneRow({ words: words(200), width: 0, gap: 8 })).toBe(true);
  });
});

describe("the route guide gives way first", () => {
  // At text size 3.1 the figures fit 248 points at their smallest and not 247 (see “gives way” above).
  const none = { barHeld: false, notesHidden: false };
  const full = { full: true, height: 260, fullHeight: 260 };
  const open = { wanted: true, open: true, height: 200, openHeight: 200 };
  const folded = { wanted: true, open: false, height: 48, openHeight: 200 };
  const ask = (budget, state, guideHeld, guide, panel = full) => runGiveWayWithGuide({ budget, fontScale: 3.1, state, notesReserve: 75, panel, guideHeld, guide });

  it("folds the open guide before the music panel or the notes give way", () => {
    expect(ask(247, none, false, open)).toEqual({ ...none, guideHeld: true });
    expect(ask(248, none, false, open)).toEqual({ ...none, guideHeld: false });
  });

  it("waits for the guide to fold before anything else gives way", () => {
    expect(ask(10, none, true, open)).toEqual({ ...none, guideHeld: true });
    // Folded and still short: the panel goes to its bar next, then the notes.
    expect(ask(10, none, true, folded)).toEqual({ barHeld: true, notesHidden: false, guideHeld: true });
    expect(ask(10, { barHeld: true, notesHidden: false }, true, folded, { full: false, height: 52, fullHeight: 260 })).toEqual({ barHeld: true, notesHidden: true, guideHeld: true });
  });

  it("opens again last, only when the figures would still fit with it open", () => {
    // The open guide is 152 taller than its row: let go at 400 (248 + 152), not at 399.
    expect(ask(399, none, true, folded, null)).toEqual({ ...none, guideHeld: true });
    expect(ask(400, none, true, folded, null)).toEqual({ ...none, guideHeld: false });
    // Not while the panel is still held as a bar.
    expect(ask(900, { barHeld: true, notesHidden: false }, true, folded, { full: false, height: 52, fullHeight: 260 }).guideHeld).toBe(true);
    // Never without knowing how tall it is open.
    expect(ask(900, none, true, { ...folded, openHeight: null }, null).guideHeld).toBe(true);
  });

  it("counts the held row as measured, whatever its height (the row that says why there is no map)", () => {
    // A held row two lines tall at a large text size (64, not 48): it opens again only when the open guide's extra
    // height over that row fits, 248 + (200 - 64) = 384, not at 383.
    const heldTall = { ...folded, height: 64 };
    expect(ask(383, none, true, heldTall, null)).toEqual({ ...none, guideHeld: true });
    expect(ask(384, none, true, heldTall, null)).toEqual({ ...none, guideHeld: false });
    // Still short with the held row in place: the rest gives way as before.
    expect(ask(10, none, true, heldTall)).toEqual({ barHeld: true, notesHidden: false, guideHeld: true });
  });

  it("holds nothing when there is no guide or the member folded it", () => {
    expect(ask(247, none, true, null)).toEqual({ barHeld: true, notesHidden: false, guideHeld: false });
    expect(ask(247, none, true, { ...folded, wanted: false })).toEqual({ barHeld: true, notesHidden: false, guideHeld: false });
    expect(runGuideOpen({ wanted: true, held: false })).toBe(true);
    expect(runGuideOpen({ wanted: true, held: true })).toBe(false);
    expect(runGuideOpen({ wanted: false, held: false })).toBe(false);
  });
});
