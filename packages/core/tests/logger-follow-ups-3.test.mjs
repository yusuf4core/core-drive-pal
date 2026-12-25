// Logger follow-ups 3.
// 1. A note over the ceiling named the kept figure as if it were the most: “Kept 1,000 reps. That’s the most one set
//    holds.”, while a set holds 10,000. It now names the real ceiling unless the figure is the ceiling.
// 3. Where the note goes: above the fields when it fits, else under the buttons, always where it can be read whole.
// 8. The session preview said “6-10 reps” over a Targets box of “6 reps”. Both are true (the plan's range, and today's
//    aim at the bottom of it); the line now says so.
import { describe, expect, it } from "bun:test";
import { noteFigure, refusedText, report } from "../src/typed-field.ts";
import { liftWeightValue } from "../src/units.ts";
import { SET_MAX_KG, SET_MAX_REPS, targetSummary, targetText, targetWithAim } from "../src/workout-session.ts";
import { NOTE_GAP, notePlace, visibleBottomOf } from "../src/logger-note.ts";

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
  const base = { height: 40, fieldsTop: 400, buttonsBottom: 520, visibleTop: 200, visibleBottom: 700 };

  it("above the fields when it fits there", () => {
    expect(notePlace(base)).toBe("above");
    expect(notePlace({ ...base, visibleTop: 400 - NOTE_GAP - 40 })).toBe("above");
  });

  it("under the buttons when above would run off the top", () => {
    expect(notePlace({ ...base, visibleTop: 380 })).toBe("below");
  });

  it("when neither fits whole, where more of it shows", () => {
    expect(notePlace({ ...base, height: 200, visibleTop: 300, visibleBottom: 560 })).toBe("above");
    expect(notePlace({ ...base, height: 200, visibleTop: 380, visibleBottom: 600 })).toBe("below");
  });

  it("what can be seen ends above the keyboard and the floating Return key's band", () => {
    expect(visibleBottomOf({ windowHeight: 874, keyboardHeight: 300, returnBand: 64, bottomInset: 34 })).toBe(510);
    expect(visibleBottomOf({ windowHeight: 874, keyboardHeight: 0, returnBand: 0, bottomInset: 34 })).toBe(840);
  });

  it("the tester's case: a plate lift with the clock running, keypad up, goes above", () => {
    // The buttons end 30 points above the key's band, too little for a two-line note: it went under the key.
    const visibleBottom = visibleBottomOf({ windowHeight: 874, keyboardHeight: 336, returnBand: 64, bottomInset: 34 });
    expect(notePlace({ height: 52, fieldsTop: 300, buttonsBottom: visibleBottom - 30, visibleTop: 200, visibleBottom })).toBe("above");
  });
});

describe("the preview's range says what today aims for", () => {
  it("one aim for every set", () => {
    expect(targetWithAim("6-10", "back-squat", "Back squat", [6, 6, 6])).toBe("6 to 10 reps, aim for 6");
  });

  it("sets that differ", () => {
    expect(targetWithAim("8-12", "back-squat", "Back squat", [9, 9, 8])).toBe("8 to 12 reps, aim for 8 to 9");
  });

  it("the amount as before for one number, no sets, or a timed or distance amount", () => {
    expect(targetWithAim("8", "back-squat", "Back squat", [8, 8])).toBe(targetText("8", "back-squat", "Back squat"));
    expect(targetWithAim("6-10", "back-squat", "Back squat", [])).toBe("6-10 reps");
    expect(targetWithAim("30-45", "plank", "Plank", [30])).toBe(targetText("30-45", "plank", "Plank"));
  });

  it("the summary line carries it, and no number changes", () => {
    const t = { id: "back-squat", name: "Back squat", reps: "6-10", sets: 3, restSec: 150, targetRpe: 8 };
    const line = targetSummary(t, "plain", [6, 6, 6]);
    expect(line).toContain("6 to 10 reps, aim for 6");
    expect(line.replace("6 to 10 reps, aim for 6", "6-10 reps")).toBe(targetSummary(t, "plain"));
  });
});
