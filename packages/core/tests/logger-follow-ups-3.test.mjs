// Logger follow-ups 3.
// 1. A note over the ceiling named the kept figure as if it were the most: “Kept 1,000 reps. That’s the most one set
//    holds.”, while a set holds 10,000. It now names the real ceiling unless the figure is the ceiling.
// 3. Where the note goes: above the fields when it fits, else under the buttons; when the whole note fits in neither,
//    its first sentence alone (the figure). Nothing moves for it.
// 8. The session preview said “6-10 reps” over a Targets box of “6 reps”. Both are true (the plan's range, and today's
//    aim at the bottom of it); the line now says so.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { noteFigure, refusedFigureText, refusedLimitText, refusedText, report } from "../src/typed-field.ts";
import { liftWeightValue } from "../src/units.ts";
import { keepDotWithNext, liveExerciseLine, SET_MAX_KG, SET_MAX_REPS, DONE_GUARD_MS, doneReady, pressStartOrDone, startOrDone, startSet, tickSet, targetSummary, targetText, targetWithAim, upNextCounts } from "../src/workout-session.ts";
import { upNextLine } from "../src/cardio-entry.ts";
import { NOTE_GAP, noteArea, notePlace } from "../src/logger-note.ts";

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
  // Room above: fieldsTop − gap − area.top = 396 − 200 = 196. Room below: area.bottom − (buttonsBottom + gap) = 176.
  const base = { height: 40, shortHeight: 20, fieldsTop: 400, buttonsBottom: 520, area };
  const whole = (place) => ({ place, form: "whole" });
  const short = (place) => ({ place, form: "figure" });
  const limit = (place) => ({ place, form: "limit" });

  it("1. the whole note above the fields when it shows whole there", () => {
    expect(notePlace(base)).toEqual(whole("above"));
    expect(notePlace({ ...base, area: { ...area, top: 400 - NOTE_GAP - 40 } })).toEqual(whole("above"));
  });

  it("2. else the whole note under the buttons when it shows whole there", () => {
    expect(notePlace({ ...base, area: { ...area, top: 380 } })).toEqual(whole("below"));
    expect(notePlace({ ...base, area: { top: 380, bottom: 520 + NOTE_GAP + 40 } })).toEqual(whole("below"));
  });

  it("3. else the short form above when it shows whole there", () => {
    // Room above 26, below 16: neither takes the whole 40; above takes the short 20.
    expect(notePlace({ ...base, area: { top: 370, bottom: 540 } })).toEqual(short("above"));
    // Even when below has more room: whole-or-short above comes first.
    expect(notePlace({ ...base, area: { top: 374, bottom: 555 } })).toEqual(short("above"));
  });

  it("4. else the short form under the buttons when it shows whole there", () => {
    // Room above 6, below 31.
    expect(notePlace({ ...base, area: { top: 390, bottom: 555 } })).toEqual(short("below"));
  });

  it("5. else the short form wherever more of it shows (above on a tie)", () => {
    // Room above 16, below 6: more above.
    expect(notePlace({ ...base, area: { top: 380, bottom: 530 } })).toEqual(short("above"));
    // Room above 6, below 16: more below.
    expect(notePlace({ ...base, area: { top: 390, bottom: 540 } })).toEqual(short("below"));
    // Room above 10, below 10.
    expect(notePlace({ ...base, area: { top: 386, bottom: 534 } })).toEqual(short("above"));
    // No room either side at all.
    expect(notePlace({ ...base, area: { top: 420, bottom: 500 } })).toEqual(short("above"));
  });

  it("a note with no short form (no figure) is its own short form", () => {
    expect(notePlace({ ...base, shortHeight: 40, area: { top: 370, bottom: 540 } })).toEqual(short("above"));
  });

  describe("over the ceiling, with a middle form (the figure and a short limit, 30 high)", () => {
    const over = { ...base, limitHeight: 30 };
    it("1. the whole note above first", () => {
      expect(notePlace(over)).toEqual(whole("above"));
    });
    it("2. else the whole note below", () => {
      expect(notePlace({ ...over, area: { top: 380, bottom: 700 } })).toEqual(whole("below"));
    });
    it("3. else the figure and limit above", () => {
      // Room above 36, below 26.
      expect(notePlace({ ...over, area: { top: 360, bottom: 550 } })).toEqual(limit("above"));
    });
    it("4. else the figure and limit below", () => {
      // Room above 16, below 36.
      expect(notePlace({ ...over, area: { top: 380, bottom: 560 } })).toEqual(limit("below"));
    });
    it("5. else the figure alone above", () => {
      // Room above 26, below 16: no room for 30 either side.
      expect(notePlace({ ...over, area: { top: 370, bottom: 540 } })).toEqual(short("above"));
    });
    it("6. else the figure alone below", () => {
      // Room above 6, below 26.
      expect(notePlace({ ...over, area: { top: 390, bottom: 550 } })).toEqual(short("below"));
    });
    it("7. else the figure alone wherever more of it shows", () => {
      expect(notePlace({ ...over, area: { top: 380, bottom: 530 } })).toEqual(short("above"));
      expect(notePlace({ ...over, area: { top: 390, bottom: 540 } })).toEqual(short("below"));
    });
    it("no middle form (null) goes straight from the whole note to the figure alone", () => {
      expect(notePlace({ ...over, limitHeight: null, area: { top: 360, bottom: 550 } })).toEqual(short("above"));
    });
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
    const note = { height: 110, shortHeight: 44, fieldsTop: 280, buttonsBottom: 420 };
    expect(notePlace({ ...note, area: noteArea({ ...at, pinnedBottom: null }) })).toEqual(whole("above"));
    // Under the row, 46 points above: the short form, whole, above.
    expect(notePlace({ ...note, area: noteArea({ ...at, pinnedBottom: 230 }) })).toEqual(short("above"));
  });

  it("a hardware keyboard with a rest running: below is judged against the rest bar", () => {
    const at = { scrollTop: 160, pinnedBottom: 230, windowHeight: 874, keyboardHeight: 0, returnBand: 0, bottomInset: 34 };
    const note = { height: 80, shortHeight: 30, fieldsTop: 280, buttonsBottom: 600 };
    expect(notePlace({ ...note, area: noteArea({ ...at, restTop: null }) })).toEqual(whole("below"));
    // The rest bar starts at 640: only 36 points under the buttons, so the short form, above (46 points there).
    expect(notePlace({ ...note, area: noteArea({ ...at, restTop: 640 }) })).toEqual(short("above"));
  });

  it("measured on screen (largest text, keypad up, hack squat): the short form, above, and nothing scrolls", () => {
    // The figures the logger measured: the whole note 89 high, its one line 36.5 (45 in the short form's slimmer
    // frame); 46 points above the fields under the Focus view row; the buttons under the keypad's floating key.
    const area = { top: 228.3, bottom: 460 };
    const at = { height: 89, shortHeight: 45, fieldsTop: 278.3, buttonsBottom: 530.7, area };
    expect(notePlace(at)).toEqual(short("above"));
    // A short form taller than the room: still above, where some of it shows; below shows none.
    expect(notePlace({ ...at, shortHeight: 53 })).toEqual(short("above"));
  });

  it("the tester's case: a plate lift with the clock running, keypad up, goes above", () => {
    // The buttons end 30 points above the key's band, too little for a two-line note: it went under the key.
    const a = noteArea({ scrollTop: 200, pinnedBottom: null, windowHeight: 874, keyboardHeight: 336, returnBand: 64, bottomInset: 34, restTop: null });
    expect(notePlace({ height: 52, shortHeight: 26, fieldsTop: 300, buttonsBottom: a.bottom - 30, area: a })).toEqual(whole("above"));
  });
});

describe("the note is two sentences, each its own key, so no language relies on English order", () => {
  const screens = JSON.parse(readFileSync(new URL("../languages/en-GB/screens.json", import.meta.url), "utf8")).logger.index;

  it("the figure sentence has its own keys, and the pattern joins figure and reason", () => {
    expect(screens.refusedKeptFigure).toBe("Kept {{figure}}.");
    expect(screens.refusedSavedFigure).toBe("Saved {{figure}}.");
    expect(screens.refusedFigureThenWhy).toBe("{{figure}} {{why}}");
    expect(screens.refusedKept).toBeUndefined();
    expect(screens.refusedSaved).toBeUndefined();
  });

  it("English reads byte for byte as before, whole and short", () => {
    const cases = [
      [["max", "reps", 1000, 1000, SET_MAX_REPS], "Kept 1,000 reps. A set holds up to 10,000 reps.", "Kept 1,000 reps."],
      [["max", "reps", SET_MAX_REPS, SET_MAX_REPS, SET_MAX_REPS], "Kept 10,000 reps. That’s the most one set holds.", "Kept 10,000 reps."],
      [["max", "kg", 132.55, 132.55, SET_MAX_KG], "Kept 132.55 kg. A set holds up to 500 kg.", "Kept 132.55 kg."],
      [["max", "lb", 231.5, 231.5, LB_MAX], "Kept 231.5 lb. A set holds up to 1,102.3 lb.", "Kept 231.5 lb."],
      [["decimals", "kg", 132.55, 130, SET_MAX_KG], "Saved 132.55 kg. Kilos go to two decimal places.", "Saved 132.55 kg."],
      [["number", "lb", 180, 180, LB_MAX], "Kept 180 lb. Numbers only here.", "Kept 180 lb."],
      [["whole", "reps", 8, 10, SET_MAX_REPS], "Saved 8 reps. Reps are whole numbers.", "Saved 8 reps."],
      [["max", "seconds", 45, 45, SET_MAX_REPS], "Kept 45 sec. A set holds up to 10,000 sec.", "Kept 45 sec."],
    ];
    for (const [[why, field, figure, held, max], whole, short] of cases) {
      expect(refusedText(why, field, figure, held, max)).toBe(whole);
      expect(refusedFigureText(field, figure, held)).toBe(short);
    }
    // No figure: the reason alone, as before.
    expect(refusedText("max", "kg", null, 0, SET_MAX_KG)).toBe("A set holds up to 500 kg.");
  });
});

describe("the middle form says why in a few words, over the ceiling only", () => {
  it("the figure and a short limit, in the field's unit", () => {
    expect(refusedLimitText("max", "kg", 32.5, 32.5, SET_MAX_KG)).toBe("Kept 32.5 kg. Max 500 kg.");
    expect(refusedLimitText("max", "lb", 77.2, 77.2, LB_MAX)).toBe("Kept 77.2 lb. Max 1,102.3 lb.");
    expect(refusedLimitText("max", "reps", 11, 11, SET_MAX_REPS)).toBe("Kept 11 reps. Max 10,000 reps.");
    expect(refusedLimitText("max", "seconds", 45, 45, SET_MAX_REPS)).toBe("Kept 45 sec. Max 10,000 sec.");
  });

  it("none for the other reasons, with no figure, or with no ceiling known", () => {
    expect(refusedLimitText("decimals", "kg", 132.55, 130, SET_MAX_KG)).toBeNull();
    expect(refusedLimitText("whole", "reps", 8, 10, SET_MAX_REPS)).toBeNull();
    expect(refusedLimitText("number", "lb", 180, 180, LB_MAX)).toBeNull();
    expect(refusedLimitText("max", "kg", null, 0, SET_MAX_KG)).toBeNull();
    expect(refusedLimitText("max", "kg", 32.5, 32.5)).toBeNull();
  });

  it("starts with the figure sentence, and its limit is its own key", () => {
    const screens = JSON.parse(readFileSync(new URL("../languages/en-GB/screens.json", import.meta.url), "utf8")).logger.index;
    expect(screens.refusedMaxShort).toBe("Max {{max}}.");
    expect(refusedLimitText("max", "kg", 32.5, 32.5, SET_MAX_KG).startsWith(`${refusedFigureText("kg", 32.5, 32.5)} `)).toBe(true);
  });
});

describe("the short form is the note's figure sentence, in the same words", () => {
  it("kept and saved, in the field's unit", () => {
    expect(refusedFigureText("reps", 1000, 1000)).toBe("Kept 1,000 reps.");
    expect(refusedFigureText("kg", 132.55, 130)).toBe("Saved 132.55 kg.");
    expect(refusedFigureText("lb", 231.5, 231.5)).toBe("Kept 231.5 lb.");
    expect(refusedFigureText("seconds", 45)).toBe("Kept 45 sec.");
  });

  it("is where the whole note starts", () => {
    for (const [why, field, figure, held, max] of [["max", "reps", 1000, 1000, SET_MAX_REPS], ["decimals", "kg", 132.55, 130, SET_MAX_KG], ["number", "lb", 180, 180, LB_MAX], ["whole", "reps", 8, 10, SET_MAX_REPS]]) {
      const shortForm = refusedFigureText(field, figure, held);
      expect(refusedText(why, field, figure, held, max).startsWith(`${shortForm} `)).toBe(true);
    }
  });

  it("none when the note has no figure (it is only the reason)", () => {
    expect(refusedFigureText("kg", null, 0)).toBeNull();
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

  it("with only warm-ups left, Up next counts every set: never “0 sets”, 0/0", () => {
    const warmOnly = { ...squat, sets: [set("w1", "warmup", true), set("w2", "warmup")] };
    expect(upNextCounts(warmOnly)).toEqual({ done: 1, total: 2 });
    expect(upNextCounts({ ...squat, sets: [set("w1", "warmup")] })).toEqual({ done: 0, total: 1 });
    expect(upNextLine(warmOnly.exerciseId, upNextCounts(warmOnly).total, "")).not.toContain("0 sets");
    // No sets at all is still 0 of 0.
    expect(upNextCounts({ ...squat, sets: [] })).toEqual({ done: 0, total: 0 });
  });
});

describe("round 4: the set's one button is Start set, then Done, whatever the screen last drew", () => {
  const set = (id, setType, done = false) => ({ id, setType, done, reps: 5, weightKg: 100 });
  const workout = () => ({
    activeSetId: null,
    rest: { afterSetId: "w", endsAt: 0, length: 150 },
    restFrom: null,
    focus: { exIdx: 0, setIdx: 1 },
    exercises: [{ exerciseId: "deadlift", name: "Conventional deadlift", sets: [set("w", "warmup", true), set("s1", "working"), set("s2", "working")] }],
  });

  it("starts a set that is not under way", () => {
    expect(startOrDone(workout(), "s1")).toBe("start");
  });

  it("is Done for the set under way, read from the workout as it is now", () => {
    const started = startSet(workout(), "s1", 1000);
    expect(startOrDone(started, "s1")).toBe("done");
    // Start set then a quick second tap, before any redraw: the second asks the started workout, so it ticks the set.
    const ticked = tickSet(started, "s1", 2000);
    expect(ticked.exercises[0].sets[1].done).toBe(true);
    // The warm-up is untouched and the focus moves on, not back to the warm-up.
    expect(ticked.exercises[0].sets[0].done).toBe(true);
    expect(ticked.focus).toEqual({ exIdx: 0, setIdx: 2 });
  });

  it("another set under way does not make this one Done", () => {
    expect(startOrDone(startSet(workout(), "s2", 1000), "s1")).toBe("start");
  });
});

describe("round 5: a double tap on Start set never finishes the set", () => {
  const set = (id, setType, done = false) => ({ id, setType, done, reps: 5, weightKg: 100 });
  const workout = () => ({
    activeSetId: null,
    rest: null,
    restFrom: null,
    focus: { exIdx: 0, setIdx: 1 },
    exercises: [{ exerciseId: "deadlift", name: "Conventional deadlift", restSec: 150, sets: [set("w", "warmup", true), set("s1", "working"), set("s2", "working")] }],
  });

  it("the guard is half a second", () => {
    expect(DONE_GUARD_MS).toBe(500);
  });

  it("doneReady: no at 0 and just under the limit, yes at and over it", () => {
    expect(doneReady(0)).toBe(false);
    expect(doneReady(DONE_GUARD_MS - 1)).toBe(false);
    expect(doneReady(DONE_GUARD_MS)).toBe(true);
    expect(doneReady(DONE_GUARD_MS + 1)).toBe(true);
    expect(doneReady(60_000)).toBe(true);
  });

  it("pressStartOrDone: start, then ignored inside the guard, then Done", () => {
    expect(pressStartOrDone(workout(), "s1", 1000)).toBe("start");
    const started = startSet(workout(), "s1", 1000);
    expect(pressStartOrDone(started, "s1", 1000)).toBe("ignore");
    expect(pressStartOrDone(started, "s1", 1000 + DONE_GUARD_MS - 1)).toBe("ignore");
    expect(pressStartOrDone(started, "s1", 1000 + DONE_GUARD_MS)).toBe("done");
    expect(pressStartOrDone(started, "s1", 1000 + DONE_GUARD_MS + 1)).toBe("done");
    // Another set's button is still Start set.
    expect(pressStartOrDone(started, "s2", 1100)).toBe("start");
  });

  it("a set finished by Done keeps its real duration", () => {
    const started = startSet(workout(), "s1", 1000);
    expect(pressStartOrDone(started, "s1", 33_000)).toBe("done");
    const done = tickSet(started, "s1", 33_000).exercises[0].sets[1];
    expect(done.done).toBe(true);
    expect(done.startedAt).toBe(1000);
    expect(done.completedAt).toBe(33_000);
  });
});

describe("round 6: Done never goes dead, and the middle form never repeats the figure", () => {
  const workout = () => ({
    exercises: [{ exerciseId: "bench", name: "Bench press", restSec: 120, sets: [{ id: "s1", setType: "working", done: false, reps: 8, weightKg: 60 }] }],
    activeSetId: null,
    restFrom: null,
    rest: null,
    focus: { exIdx: 0, setIdx: 0 },
  });

  it("doneReady: a negative time (the clock set back) is ready; 0, 499, 500 and 501 ms are unchanged", () => {
    expect(doneReady(-1)).toBe(true);
    expect(doneReady(-60_000)).toBe(true);
    expect(doneReady(0)).toBe(false);
    expect(doneReady(499)).toBe(false);
    expect(doneReady(500)).toBe(true);
    expect(doneReady(501)).toBe(true);
  });

  it("pressStartOrDone: a start time in the future makes Done work at once", () => {
    const started = startSet(workout(), "s1", 10_000);
    expect(pressStartOrDone(started, "s1", 9_000)).toBe("done");
    expect(pressStartOrDone(started, "s1", 10_000)).toBe("ignore");
    expect(pressStartOrDone(started, "s1", 10_499)).toBe("ignore");
    expect(pressStartOrDone(started, "s1", 10_500)).toBe("done");
    expect(pressStartOrDone(started, "s1", 10_501)).toBe("done");
  });

  it("at the ceiling there is no middle form, in kg, lb and reps", () => {
    expect(refusedLimitText("max", "kg", SET_MAX_KG, SET_MAX_KG, SET_MAX_KG)).toBeNull();
    expect(refusedLimitText("max", "lb", LB_MAX, LB_MAX, LB_MAX)).toBeNull();
    expect(refusedLimitText("max", "lb", 1102.3, 1102.3, LB_MAX)).toBeNull();
    expect(refusedLimitText("max", "reps", SET_MAX_REPS, SET_MAX_REPS, SET_MAX_REPS)).toBeNull();
  });

  it("at the ceiling the whole note says it is the most, and the figure alone is still there", () => {
    expect(refusedText("max", "kg", SET_MAX_KG, SET_MAX_KG, SET_MAX_KG)).toBe("Kept 500 kg. That’s the most one set holds.");
    expect(refusedText("max", "lb", 1102.3, 1102.3, LB_MAX)).toBe("Kept 1,102.3 lb. That’s the most one set holds.");
    expect(refusedText("max", "reps", SET_MAX_REPS, SET_MAX_REPS, SET_MAX_REPS)).toBe("Kept 10,000 reps. That’s the most one set holds.");
    expect(refusedFigureText("lb", 1102.3, 1102.3)).toBe("Kept 1,102.3 lb.");
  });

  it("just below the ceiling the middle form names it", () => {
    expect(refusedLimitText("max", "kg", 497.5, 497.5, SET_MAX_KG)).toBe("Kept 497.5 kg. Max 500 kg.");
    expect(refusedLimitText("max", "lb", 1100, 1100, LB_MAX)).toBe("Kept 1,100 lb. Max 1,102.3 lb.");
    expect(refusedLimitText("max", "reps", 9_999, 9_999, SET_MAX_REPS)).toBe("Kept 9,999 reps. Max 10,000 reps.");
  });
});
