// Logger leftovers (after #219).
// 1. One voice for rep ranges: the Train tab, a cardio or circuit day's card and the timer said “6-10”; they now say
//    it as the preview, the logger and Up next do (“6 to 10 reps”, or “3 × 6 to 10” where it is tight).
// 2. An exercise opened from Up next is brought into view once, at the tap.
// 3. A line of parts set apart with dots is laid out part by part, so no dot starts or ends a line.
// 6. Unticking a done set while another runs leaves the running set running and the member where they were.
// 7. The note above the fields covers the set label, not the coach's line above it, when a shorter form fits there.
// 8. The note stays past its time while the field still shows text the set does not hold.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compactAmount, DOT, liveExerciseLine, liveExerciseParts, plannedExerciseLine, restText, setsByAmount, startSet, targetSummary, targetSummaryParts, targetWithAim, tickSet } from "../src/workout-session.ts";
import { NOTE_GAP, notePlace, noteStays } from "../src/logger-note.ts";
import { openedExerciseScroll, openedExerciseScrollWhen } from "../src/logger-scroll.ts";
import { liftDecimals, liftWeightValue } from "../src/units.ts";
import { SET_MAX_KG, SET_MAX_REPS } from "../src/workout-session.ts";

const squat = { id: "back-squat", name: "Back squat", sets: 3, reps: "6-10", restSec: 150, targetRpe: 8 };

describe("1. one voice for rep ranges", () => {
  it("the short form says a range as the long form does, without the unit", () => {
    expect(compactAmount("6-10", "back-squat", "Back squat")).toBe("6 to 10");
    expect(targetWithAim("6-10", "back-squat", "Back squat")).toBe("6 to 10 reps");
    expect(setsByAmount(3, "6-10", "back-squat", "Back squat")).toBe("3 × 6 to 10");
    expect(setsByAmount(3, "8-12", "back-squat", "Back squat")).toBe("3 × 8 to 12");
  });

  it("anything that is not a range of reps reads as before", () => {
    expect(setsByAmount(3, "8", "back-squat", "Back squat")).toBe("3 × 8");
    expect(setsByAmount(4, "800", "run-distance", "")).toBe("4 × 800 m");
    // A timed range is not reps: as the plan wrote it, as the Train tab did.
    expect(compactAmount("30-45", "front-plank", "Forearm plank")).toBe("30-45");
    // One number written as a range is just that number.
    expect(compactAmount("8-8", "back-squat", "Back squat")).toBe("8-8");
  });

  it("a day with no logger (a cardio or circuit card, the timer) says the range in words", () => {
    expect(plannedExerciseLine(squat, "plain", { sets: true })).toBe(`Back squat ${DOT} 3 × 6 to 10 reps ${DOT} Stop with 2 reps left ${DOT} ${restText(150)}`);
    expect(plannedExerciseLine(squat)).toBe(`Back squat ${DOT} 6 to 10 reps ${DOT} Stop with 2 reps left`);
    expect(plannedExerciseLine(squat)).not.toMatch(/\d-\d/);
  });

  it("one set, or no rest, says neither; a missing effort leaves no stray dot", () => {
    expect(plannedExerciseLine({ ...squat, sets: 1 }, "plain", { sets: true })).toBe(`Back squat ${DOT} 6 to 10 reps ${DOT} Stop with 2 reps left`);
    expect(plannedExerciseLine({ ...squat, restSec: 0 }, "plain", { sets: true })).toBe(`Back squat ${DOT} 3 × 6 to 10 reps ${DOT} Stop with 2 reps left`);
    expect(plannedExerciseLine({ id: "run-distance", name: "Run", sets: 1, reps: "800", restSec: 0, targetRpe: 7 }, "plain", { sets: true })).toBe(`Run ${DOT} 800 m ${DOT} Steady`);
    expect(plannedExerciseLine({ ...squat, name: "Back squat" })).not.toMatch(new RegExp(`${DOT} $`));
  });

  it("no screen a member reads a planned range on builds it as “6-10” any more", () => {
    const read = (p) => readFileSync(join(import.meta.dir, "../../../apps/mobile/src/app", p), "utf8");
    expect(read("(tabs)/train/index.tsx")).toContain("{setsByAmount(e.sets, e.reps, e.id, e.name)}");
    expect(read("timer/[dayId].tsx")).toContain("{plannedExerciseLine(e, view)}");
    expect(read("session/[dayId].tsx")).toContain("{plannedExerciseLine(e, view, { sets: true })}");
    for (const p of ["(tabs)/train/index.tsx", "timer/[dayId].tsx", "session/[dayId].tsx"]) expect(read(p)).not.toContain("targetText(e.reps");
  });
});

describe("3. a line of parts", () => {
  const live = { exerciseId: "back-squat", name: "Back squat", targetReps: "6-10", targetRir: 2, restSec: 150, sets: [{ setType: "working", rpe: 8 }] };

  it("the parts are the line's, in order, and join to the same words", () => {
    expect(liveExerciseParts(live)).toEqual(["6 to 10 reps", "Stop with 2 reps left", restText(150)]);
    expect(liveExerciseParts(live).join(` ${DOT} `)).toBe(liveExerciseLine(live));
    expect(targetSummaryParts(squat)).toEqual(["3 sets", "6 to 10 reps", restText(150), "Stop with 2 reps left"]);
    expect(targetSummaryParts(squat).join(` ${DOT} `)).toBe(targetSummary(squat));
  });

  it("no part is empty, and no part carries a dot of its own at either end", () => {
    for (const parts of [liveExerciseParts(live), targetSummaryParts(squat), liveExerciseParts({ ...live, exerciseId: "walk-mins", name: "Brisk walk", targetReps: "20", restSec: 0 })]) {
      for (const p of parts) {
        expect(p.length).toBeGreaterThan(0);
        expect(p.startsWith(DOT)).toBe(false);
        expect(p.endsWith(DOT)).toBe(false);
      }
    }
  });
});

describe("6. unticking a done set while another set runs", () => {
  const set = (id, done = false) => ({ id, setType: "working", done, reps: 8, weightKg: 60, rpe: 8 });
  const workout = () => ({
    activeSetId: null,
    rest: null,
    restFrom: null,
    focus: { exIdx: 0, setIdx: 1 },
    exercises: [{ key: "x1", exerciseId: "hack-squat", name: "Machine hack squat", restSec: 150, sets: [set("s1", true), set("s2"), set("s3")] }],
  });

  it("the running set keeps running, keeps its start time and keeps the focus (its Done and clock)", () => {
    const running = startSet(workout(), "s2", 1000);
    const unticked = tickSet(running, "s1", 5000);
    expect(unticked.activeSetId).toBe("s2");
    expect(unticked.exercises[0].sets[1].startedAt).toBe(1000);
    expect(unticked.focus).toEqual(running.focus);
    expect(unticked.focus).toEqual({ exIdx: 0, setIdx: 1 });
    // The earlier set is unticked, as before.
    expect(unticked.exercises[0].sets[0].done).toBe(false);
  });

  it("a press on Done after the mis-aimed tick still finishes the running set, not the unticked one", () => {
    const unticked = tickSet(startSet(workout(), "s2", 1000), "s1", 5000);
    const done = tickSet(unticked, "s2", 9000);
    expect(done.exercises[0].sets[1]).toMatchObject({ done: true, startedAt: 1000, completedAt: 9000 });
    expect(done.exercises[0].sets[0].done).toBe(false);
  });

  it("with no set running, unticking opens that set, as before", () => {
    const unticked = tickSet(workout(), "s1", 5000);
    expect(unticked.focus).toEqual({ exIdx: 0, setIdx: 0 });
    expect(unticked.activeSetId).toBe(null);
  });

  it("unticking the running set itself is unchanged: it stops and opens", () => {
    const w = startSet(workout(), "s2", 1000);
    const ticked = tickSet(w, "s2", 3000);
    const back = tickSet({ ...ticked, focus: { exIdx: 0, setIdx: 2 } }, "s2", 4000);
    expect(back.activeSetId).toBe(null);
    expect(back.focus).toEqual({ exIdx: 0, setIdx: 1 });
  });
});

describe("7. the note above covers the set label, not the coach's line", () => {
  // The fields' top at 400; the label is 24 pt tall with 12 pt either side, so the coach's line ends at 352.
  const area = { top: 100, bottom: 520 };
  const base = { fieldsTop: 400, buttonsBottom: 500, area, lineAboveBottom: 352, height: 60, limitHeight: 30, shortHeight: 28 };
  const onLabel = 400 - NOTE_GAP - 352; // 44

  it("the whole note when it fits on the label alone", () => {
    expect(notePlace({ ...base, height: onLabel })).toEqual({ place: "above", form: "whole" });
  });

  it("the middle form when the whole note would reach over the line above and the middle form fits on the label", () => {
    expect(notePlace(base)).toEqual({ place: "above", form: "limit" });
  });

  it("the figure alone when the middle form would reach over the line too, or there is none", () => {
    expect(notePlace({ ...base, limitHeight: onLabel + 1 })).toEqual({ place: "above", form: "figure" });
    expect(notePlace({ ...base, limitHeight: null })).toEqual({ place: "above", form: "figure" });
  });

  it("the whole note over the line, as before, when no shorter form fits on the label", () => {
    expect(notePlace({ ...base, limitHeight: null, shortHeight: onLabel + 1 })).toEqual({ place: "above", form: "whole" });
  });

  it("unmeasured, anything above counts as on the label (as before)", () => {
    expect(notePlace({ ...base, lineAboveBottom: null })).toEqual({ place: "above", form: "whole" });
    expect(notePlace({ ...base, lineAboveBottom: undefined })).toEqual({ place: "above", form: "whole" });
  });

  it("below, and the last resort, are as before", () => {
    // No room above for anything: the whole note below.
    expect(notePlace({ ...base, area: { top: 390, bottom: 600 } })).toEqual({ place: "below", form: "whole" });
    // Room nowhere: the figure wherever more of it shows.
    expect(notePlace({ ...base, area: { top: 390, bottom: 505 } }).form).toBe("figure");
  });

  it("it moves nothing: only the place and the form are given", () => {
    expect(Object.keys(notePlace(base)).sort()).toEqual(["form", "place"]);
  });
});

describe("8. the note stays while the field shows what the set does not hold", () => {
  const kg = { decimals: liftDecimals("kg"), max: SET_MAX_KG };
  const reps = { decimals: 0, max: SET_MAX_REPS };

  it("over the ceiling: 999 typed, the set holds 8", () => {
    expect(noteStays({ ...reps, text: "99999", holds: 8 })).toBe(true);
    expect(noteStays({ ...kg, text: "999", holds: 32.5 })).toBe(true);
  });

  it("extra decimals: the field shows more than was saved", () => {
    expect(noteStays({ ...kg, text: "32.555", holds: 32.55 })).toBe(true);
    expect(noteStays({ decimals: liftDecimals("lb"), max: liftWeightValue(SET_MAX_KG, "lb"), text: "110.25", holds: 110.2 })).toBe(true);
    expect(noteStays({ ...reps, text: "8.5", holds: 8 })).toBe(true);
  });

  it("not a number", () => {
    expect(noteStays({ ...reps, text: "8a", holds: 8 })).toBe(true);
    expect(noteStays({ ...kg, text: "1.2.3", holds: 1 })).toBe(true);
  });

  it("goes when the field shows what the set holds, is empty, or is not being typed in", () => {
    expect(noteStays({ ...reps, text: "8", holds: 8 })).toBe(false);
    expect(noteStays({ ...kg, text: "32.5", holds: 32.5 })).toBe(false);
    expect(noteStays({ ...kg, text: "", holds: 32.5 })).toBe(false);
    expect(noteStays({ ...kg, text: ".", holds: 32.5 })).toBe(false);
    expect(noteStays({ ...reps, text: null, holds: 8 })).toBe(false);
  });

  it("reads the field's text and never changes it (typed-field's rule)", () => {
    const src = readFileSync(join(import.meta.dir, "../src/logger-note.ts"), "utf8");
    expect(src).toContain('import { savedFrom } from "./typed-field.ts";');
    expect(src).not.toMatch(/report\(|fieldValue\(|selection/);
  });
});

describe("2. an exercise opened from Up next", () => {
  it("scrolls once to the card's top when that top is out of sight above", () => {
    expect(openedExerciseScroll({ cardTop: -300, visibleTop: 140, cardY: 16, gap: 16 })).toBe(0);
    expect(openedExerciseScroll({ cardTop: 20, visibleTop: 140, cardY: 220, gap: 16 })).toBe(204);
  });

  it("stays put when the card's top already shows", () => {
    expect(openedExerciseScroll({ cardTop: 140, visibleTop: 140, cardY: 16, gap: 16 })).toBeNull();
    expect(openedExerciseScroll({ cardTop: 300, visibleTop: 140, cardY: 16, gap: 16 })).toBeNull();
  });

  it("with no keyboard up it scrolls at once", () => {
    expect(openedExerciseScrollWhen(false)).toBe("now");
  });

  it("with the keyboard up it scrolls only once the keyboard has closed, so the list's own scroll back cannot undo it", () => {
    expect(openedExerciseScrollWhen(true)).toBe("keyboardClosed");
  });
});
