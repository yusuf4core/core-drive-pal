// Logger follow-ups 3.
// 1. A note over the ceiling named the kept figure as if it were the most: “Kept 1,000 reps. That’s the most one set
//    holds.”, while a set holds 10,000. It now names the real ceiling unless the figure is the ceiling.
// 3. Where the note goes: above the fields when it fits, else under the buttons, always where it can be read whole.
// 8. The session preview said “6-10 reps” over a Targets box of “6 reps”. Both are true (the plan's range, and today's
//    aim at the bottom of it); the line now says so.
import { describe, expect, it } from "bun:test";
import { noteFigure, refusedText, report } from "../src/typed-field.ts";
import { liftWeightValue } from "../src/units.ts";
import { keepDotWithNext, liveExerciseLine, SET_MAX_KG, SET_MAX_REPS, targetSummary, targetText, targetWithAim, upNextCounts } from "../src/workout-session.ts";
import { upNextLine } from "../src/cardio-entry.ts";
import { NOTE_GAP, noteArea, notePlace, notePlan } from "../src/logger-note.ts";

const LB_MAX = liftWeightValue(SET_MAX_KG, "lb");

describe("the note over the ceiling names the real ceiling", () => {
  it("reps: a figure under the ceiling is kept, and the ceiling is named", () => {
    expect(refusedText("max", "reps", 1000, 1000, SET_MAX_REPS)).toBe("Kept 1,000 reps. A set holds up to 10,000 reps.");
    expect(refusedText("max", "reps", 1, 1, SET_MAX_REPS)).toBe("Kept 1 rep. A set holds up to 10,000 reps.");
  });

  it("reps: the figure is the ceiling itself, so it is the most", () => {
    expect(refusedText("max", "reps", SET_MAX_REPS, SET_MAX_REPS, SET_MAX_REPS)).toBe("Kept 10,000 reps. That’s the most one set holds.");
  });

  it("kilos: under the ceiling, and at it", () => {
    expect(refusedText("max", "kg", 132.55, 132.55, SET_MAX_KG)).toBe("Kept 132.55 kg. A set holds up to 500 kg.");
    expect(refusedText("max", "kg", 500, 500, SET_MAX_KG)).toBe("Kept 500 kg. That’s the most one set holds.");
  });

  it("pounds: under the ceiling, and at it, at the pound's precision", () => {
    expect(LB_MAX).toBe(1102.3);
    expect(refusedText("max", "lb", 231.5, 231.5, LB_MAX)).toBe("Kept 231.5 lb. A set holds up to 1,102.3 lb.");
    expect(refusedText("max", "lb", LB_MAX, LB_MAX, LB_MAX)).toBe("Kept 1,102.3 lb. That’s the most one set holds.");
  });

  it("other counts name their own unit", () => {
    expect(refusedText("max", "seconds", 45, 45, SET_MAX_REPS)).toBe("Kept 45 sec. A set holds up to 10,000 sec.");
    expect(refusedText("max", "metres", 800, 800, SET_MAX_REPS)).toBe("Kept 800 m. A set holds up to 10,000 m.");
  });

  it("an empty weight with its placeholder names only the ceiling", () => {
    expect(refusedText("max", "kg", null, 0, SET_MAX_KG)).toBe("A set holds up to 500 kg.");
  });

  it("the tester's case, through report: 1,000 reps, then more digits typed on", () => {
    const next = report("s:reps", "10009999", 0, SET_MAX_REPS, 1000);
    expect(next.why).toBe("max");
    expect(next.commit).toBe(1000);
    expect(refusedText(next.why, "reps", noteFigure(next, 1000, false), 1000, SET_MAX_REPS)).toBe("Kept 1,000 reps. A set holds up to 10,000 reps.");
  });

  it("other reasons do not change with the ceiling", () => {
    expect(refusedText("decimals", "kg", 132.55, 130, SET_MAX_KG)).toBe("Saved 132.55 kg. Kilos go to two decimal places.");
    expect(refusedText("number", "lb", 180, 180, LB_MAX)).toBe("Kept 180 lb. Numbers only here.");
    expect(refusedText("whole", "reps", 8, 10, SET_MAX_REPS)).toBe("Saved 8 reps. Reps are whole numbers.");
  });

  it("without a ceiling the words are as before", () => {
    expect(refusedText("max", "reps", 1000, 1000)).toBe("Kept 1,000 reps. That’s the most one set holds.");
  });
});

describe("where the note goes", () => {
  const area = { top: 200, bottom: 700 };
  const base = { height: 40, fieldsTop: 400, buttonsBottom: 520, area };

  it("above the fields when it fits there", () => {
    expect(notePlace(base)).toBe("above");
    expect(notePlace({ ...base, area: { ...area, top: 400 - NOTE_GAP - 40 } })).toBe("above");
  });

  it("under the buttons when above would run off the top", () => {
    expect(notePlace({ ...base, area: { ...area, top: 380 } })).toBe("below");
  });

  it("when neither fits whole, below if its first line (the figure) shows there", () => {
    expect(notePlace({ ...base, height: 200, area: { top: 300, bottom: 560 }, firstLine: 24 })).toBe("below");
    expect(notePlace({ ...base, height: 200, area: { top: 380, bottom: 600 }, firstLine: 24 })).toBe("below");
  });

  it("when below shows not even the first line, above if more of it shows there", () => {
    expect(notePlace({ ...base, height: 200, area: { top: 300, bottom: 540 }, firstLine: 24 })).toBe("above");
    expect(notePlace({ ...base, height: 200, area: { top: 390, bottom: 545 }, firstLine: 24 })).toBe("below");
  });

  it("what can be seen ends above the keyboard and the floating Return key's band", () => {
    const at = { scrollTop: 150, pinnedBottom: null, windowHeight: 874, returnBand: 64, bottomInset: 34, restTop: null };
    expect(noteArea({ ...at, keyboardHeight: 300 })).toEqual({ top: 150, bottom: 510 });
    expect(noteArea({ ...at, keyboardHeight: 0, returnBand: 0 })).toEqual({ top: 150, bottom: 840 });
  });

  it("what can be seen starts under the row pinned over the scrolling area", () => {
    const at = { scrollTop: 150, windowHeight: 874, keyboardHeight: 0, returnBand: 0, bottomInset: 34, restTop: null };
    expect(noteArea({ ...at, pinnedBottom: 230 }).top).toBe(230);
    // A row that ends above the scrolling area changes nothing.
    expect(noteArea({ ...at, pinnedBottom: 120 }).top).toBe(150);
  });

  it("what can be seen ends at the rest bar while a rest runs, unless the keyboard is over it", () => {
    const at = { scrollTop: 150, pinnedBottom: 230, windowHeight: 874, returnBand: 0, bottomInset: 34 };
    expect(noteArea({ ...at, keyboardHeight: 0, restTop: 700 }).bottom).toBe(700);
    expect(noteArea({ ...at, keyboardHeight: 336, returnBand: 64, restTop: 700 }).bottom).toBe(474);
  });

  it("the reviewer's case: largest text, keypad up, the Focus and List row over the top: never above with the figure hidden", () => {
    // Measured from the top of the scrolling area, a 3-line note fitted above; its first line was under the row.
    const at = { scrollTop: 160, windowHeight: 874, keyboardHeight: 336, returnBand: 64, bottomInset: 34, restTop: null };
    const note = { height: 110, fieldsTop: 280, buttonsBottom: 420, firstLine: 34 };
    expect(notePlace({ ...note, area: noteArea({ ...at, pinnedBottom: null }) })).toBe("above");
    expect(notePlace({ ...note, area: noteArea({ ...at, pinnedBottom: 230 }) })).toBe("below");
  });

  it("no rest bar ahead: with a hardware keyboard and a rest running, below is not judged to fit under the rest bar", () => {
    const at = { scrollTop: 160, pinnedBottom: 230, windowHeight: 874, keyboardHeight: 0, returnBand: 0, bottomInset: 34 };
    const note = { height: 80, fieldsTop: 280, buttonsBottom: 600, firstLine: 30 };
    expect(notePlace({ ...note, area: noteArea({ ...at, restTop: null }) })).toBe("below");
    // The rest bar starts at 640: only 36 points under the buttons, so not whole, though its first line shows.
    expect(notePlace({ ...note, area: noteArea({ ...at, restTop: 640 }) })).toBe("below");
    // The rest bar starts at 620: not even the first line shows below; above shows more.
    expect(notePlace({ ...note, area: noteArea({ ...at, restTop: 620 }) })).toBe("above");
  });

  it("measured on screen (largest text, keypad up): the list scrolls back just enough for the note to read whole above", () => {
    // The figures the logger measured: the note 89 high, 46 points above the fields under the Focus view row, the
    // buttons under the keypad's floating key, the list scrolled 300 down.
    const area = { top: 228.3, bottom: 460 };
    const at = { height: 89, fieldsTop: 278.3, fieldsBottom: 376, buttonsBottom: 530.7, area, firstLine: 44 };
    expect(notePlace(at)).toBe("above");
    expect(notePlan({ ...at, scrolled: 300 })).toEqual({ place: "above", scrollBy: 43 });
    // Not scrolled that far: it cannot make room, and notePlace decides.
    expect(notePlan({ ...at, scrolled: 20 })).toEqual({ place: notePlace(at), scrollBy: 0 });
    // Scrolling would push the field being typed in under the keyboard: no scroll.
    expect(notePlan({ ...at, fieldsBottom: 440, scrolled: 300 }).scrollBy).toBe(0);
  });

  it("never scrolls when a place already shows the note whole", () => {
    expect(notePlan({ ...base, fieldsBottom: 470, scrolled: 500 })).toEqual({ place: "above", scrollBy: 0 });
    expect(notePlan({ ...base, area: { ...area, top: 380 }, fieldsBottom: 470, scrolled: 500 })).toEqual({ place: "below", scrollBy: 0 });
  });

  it("the tester's case: a plate lift with the clock running, keypad up, goes above", () => {
    // The buttons end 30 points above the key's band, too little for a two-line note: it went under the key.
    const a = noteArea({ scrollTop: 200, pinnedBottom: null, windowHeight: 874, keyboardHeight: 336, returnBand: 64, bottomInset: 34, restTop: null });
    expect(notePlace({ height: 52, fieldsTop: 300, buttonsBottom: a.bottom - 30, area: a })).toBe("above");
  });
});

describe("the preview's range says what today aims for", () => {
  it("one aim for every set", () => {
    expect(targetWithAim("6-10", "back-squat", "Back squat", [6, 6, 6])).toBe("6 to 10 reps, aim for 6");
  });

  it("two neighbouring counts read “or”, a wider spread “to”", () => {
    expect(targetWithAim("8-12", "back-squat", "Back squat", [9, 9, 8])).toBe("8 to 12 reps, aim for 8 or 9");
    expect(targetWithAim("8-12", "bulgarian-split-squat", "Bulgarian split squat", [10, 11, 11])).toBe("8 to 12 reps, aim for 10 or 11");
    expect(targetWithAim("8-12", "back-squat", "Back squat", [8, 10, 9])).toBe("8 to 12 reps, aim for 8 to 10");
  });

  it("a range with no sets says “to”, never “6-10”; one number, a timed or a distance amount as before", () => {
    expect(targetWithAim("6-10", "back-squat", "Back squat", [])).toBe("6 to 10 reps");
    expect(targetWithAim("8", "back-squat", "Back squat", [8, 8])).toBe(targetText("8", "back-squat", "Back squat"));
    expect(targetWithAim("8-8", "back-squat", "Back squat", [8])).toBe(targetText("8-8", "back-squat", "Back squat"));
    expect(targetWithAim("30-45", "plank", "Plank", [30])).toBe(targetText("30-45", "plank", "Plank"));
    expect(targetWithAim("30-45", "plank", "Plank")).toBe(targetText("30-45", "plank", "Plank"));
  });

  it("the summary line carries it, and no number changes", () => {
    const t = { id: "back-squat", name: "Back squat", reps: "6-10", sets: 3, restSec: 150, targetRpe: 8 };
    const line = targetSummary(t, "plain", [6, 6, 6]);
    expect(line).toContain("6 to 10 reps, aim for 6");
    expect(line.replace("6 to 10 reps, aim for 6", "6 to 10 reps")).toBe(targetSummary(t, "plain"));
  });

  it("no separator is left hanging at the end of a wrapped line: each stays with the part after it", () => {
    const t = { id: "back-squat", name: "Back squat", reps: "6-10", sets: 3, restSec: 150, targetRpe: 8 };
    const line = keepDotWithNext(targetSummary(t, "plain", [6, 6, 6]));
    expect(line).not.toContain(" · ");
    expect(line).toContain(" · ");
  });
});

describe("one voice: the logger's line and Up next word the range as the preview does", () => {
  const set = (id, setType = "working", done = false) => ({ id, setType, done, reps: 6, weightKg: 100 });
  const squat = { key: "a", exerciseId: "back-squat", name: "Back squat", isLower: true, restSec: 150, targetReps: "6-10", targetRir: 2, hasHistory: true, sets: [set("w", "warmup", true), set("1", "working", true), set("2"), set("3")] };

  it("the logger's exercise line says “6 to 10 reps”", () => {
    expect(liveExerciseLine(squat)).toContain("6 to 10 reps");
    expect(liveExerciseLine(squat)).not.toContain("6-10");
  });

  it("Up next counts working sets, as the preview does: a warm-up is not one of “3 sets”", () => {
    expect(upNextCounts(squat)).toEqual({ done: 1, total: 3 });
    const line = upNextLine(squat.exerciseId, upNextCounts(squat).total, targetWithAim(squat.targetReps, squat.exerciseId, squat.name));
    expect(line).toContain("3 sets");
    expect(line).toContain("6 to 10 reps");
    expect(targetSummary({ id: "back-squat", name: "Back squat", reps: "6-10", sets: 3, restSec: 150 }, "plain")).toContain("3 sets");
  });
});
