// Logger small batch 7.
// 1. At the largest text size the rest bar came up over Start set: a quick press after Done changed the rest instead.
//    The list now scrolls up just enough, once, as the bar arrives (clearOfRestBar).
// 2. A figure the logger had accepted was lost when a refused one followed: 105, then 110 typed over it, then 1100
//    went back to 105. It now keeps 110 (refusedKeeps), while keys added beside the old figure still never keep a
//    figure only passed through on the way.
// 3. Finishing left sets that were filled in or started, but never ticked, out without saying so when the workout fell
//    short of Performance. The finish confirmation now says how many sets are not ticked and that they won't be saved.
import { describe, expect, it } from "bun:test";
import { afterKey, noteFigure, noteHeld, refusedKeeps, refusedText, report, typingFrom } from "../src/typed-field.ts";
import { clearOfRestBar, scrollOffsetOf } from "../src/logger-scroll.ts";
import { SET_MAX_KG, SET_MAX_REPS, setsLeft, setsNotSaved, startSet, tickSet, finishLiveWorkout } from "../src/workout-session.ts";
import { finishAnywayTitle, finishUntickedLine, workoutCredit } from "../src/workout-credit.ts";
import { liftWeightValue } from "../src/units.ts";

const LB_MAX = liftWeightValue(SET_MAX_KG, "lb");

/** The field as the logger runs it: a tap, then each text the field reports, with the set saving each report. */
function typeInto(shownText, heldFigure, texts, decimals, max) {
  let from = typingFrom(shownText);
  let holds = heldFigure;
  const out = [];
  for (const raw of texts) {
    from = afterKey(from, raw);
    const next = report("s:f", raw, decimals, max, heldFigure, refusedKeeps(from, heldFigure, holds));
    holds = next.commit;
    out.push({ raw, holds, why: next.why, note: next.why ? refusedText(next.why, decimals === 0 ? "reps" : decimals === 1 ? "lb" : "kg", noteFigure(next, heldFigure, false), noteHeld(next, heldFigure), max) : null });
  }
  return { holds, out, from };
}

describe("2. a refused figure keeps the last one the member typed over the old figure", () => {
  it("the tester's case: 105 kg selected, 110 typed, then a fourth digit: keeps 110 with the existing note", () => {
    const run = typeInto("105", 105, ["1", "11", "110", "1100"], 2, SET_MAX_KG);
    expect(run.from.replaced).toBe(true);
    expect(run.holds).toBe(110);
    expect(run.out.at(-1).why).toBe("max");
    expect(run.out.at(-1).note).toBe("Kept 110 kg. A set holds up to 500 kg.");
  });

  it("not to empty and not to the plan's figure: keys after the refusal keep it too", () => {
    const run = typeInto("105", 105, ["1", "11", "110", "1100", "11000"], 2, SET_MAX_KG);
    expect(run.holds).toBe(110);
    expect(run.out.map((o) => o.holds)).toEqual([1, 11, 110, 110, 110]);
  });

  it("reps: 8 typed over 6, then 80000: keeps 8,000, the last figure accepted", () => {
    const run = typeInto("6", 6, ["8", "80", "800", "8000", "80000"], 0, SET_MAX_REPS);
    expect(run.holds).toBe(8000);
    expect(run.out.at(-1).note).toBe("Kept 8,000 reps. A set holds up to 10,000 reps.");
  });

  it("an empty weight (the placeholder) typed into: never back to empty after a figure was accepted", () => {
    const run = typeInto("", 0, ["9", "90", "900"], 2, SET_MAX_KG);
    expect(run.holds).toBe(90);
    expect(run.out.at(-1).note).toBe("Kept 90 kg. A set holds up to 500 kg.");
  });

  it("deleting into the figure counts as typing over it: 105, back to 10, then 100, then 1000 keeps 100", () => {
    const run = typeInto("105", 105, ["10", "100", "1000"], 2, SET_MAX_KG);
    expect(run.from.replaced).toBe(true);
    expect(run.holds).toBe(100);
  });

  it("an emptied field still goes back to the figure held at the tap, quietly", () => {
    const run = typeInto("105", 105, ["1", "11", ""], 2, SET_MAX_KG);
    expect(run.holds).toBe(105);
    expect(run.out.at(-1).why).toBeNull();
    // Then a refused figure straight after keeps that held figure.
    const next = report("s:f", "9999", 2, SET_MAX_KG, 105, refusedKeeps(afterKey(typingFrom("105"), "1"), 105, 105));
    expect(next.commit).toBe(105);
    expect(next.restored).toBe(true);
  });

  it("keys added beside the old figure (no select-all) still never keep a figure only passed through", () => {
    // On-screen try 12: 225 added to 110 lb passes 1102 (a set can hold it) and must end at 110.
    const lb = typeInto("110", 110, ["1102", "11022", "110225"], 1, LB_MAX);
    expect(lb.from.replaced).toBe(false);
    expect(lb.out.map((o) => o.holds)).toEqual([1102, 110, 110]);
    expect(lb.out.at(-1).note).toBe("Kept 110 lb. A set holds up to 1,102.3 lb.");
    // Android, the cursor placed before an old 1: 11, 131, 1351 keeps 1.
    const android = typeInto("1", 1, ["11", "131", "1351"], 1, LB_MAX);
    expect(android.holds).toBe(1);
  });

  it("the first key decides, and a later one does not change it", () => {
    let from = afterKey(typingFrom("110"), "1102");
    expect(from.replaced).toBe(false);
    from = afterKey(from, "5");
    expect(from.replaced).toBe(false);
    const over = afterKey(typingFrom("110"), "5");
    expect(afterKey(over, "5110").replaced).toBe(true);
  });

  it("report: accepted and decimal figures are unchanged by the new argument", () => {
    expect(report("s", "110.256", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 110.25, restored: false, why: "decimals" });
    expect(report("s", "110", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 110, restored: false, why: null });
    expect(report("s", "abc", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 120, restored: false, why: "number" });
    expect(report("s", "", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 105, restored: true, why: null });
    // Without it, as before: refused text goes back to the held figure.
    expect(report("s", "9999", 2, SET_MAX_KG, 105)).toMatchObject({ commit: 105, restored: true, why: "max" });
  });

  it("noteHeld: refused text reads Kept, a decimals note weighs against the held figure", () => {
    expect(noteHeld({ commit: 110, why: "max" }, 105)).toBe(110);
    expect(noteHeld({ commit: 110, why: "number" }, 105)).toBe(110);
    expect(noteHeld({ commit: 110.25, why: "decimals" }, 105)).toBe(105);
    expect(refusedText("decimals", "kg", 110.25, noteHeld({ commit: 110.25, why: "decimals" }, 105), SET_MAX_KG)).toBe("Saved 110.25 kg. Kilos go to two decimal places.");
  });
});

describe("1. the rest bar never sits over Start set", () => {
  // The largest text on the iPhone 17 as seen on main: Start set 1185 to 1307, the bar's top 1180.
  const largest = { buttonsTop: 1185, buttonsBottom: 1307, restTop: 1180, visibleTop: 410, offset: 0, gap: 16 };

  it("scrolls up just far enough for the buttons to sit the gap above the bar", () => {
    const y = clearOfRestBar(largest);
    expect(y).toBe(1307 + 16 - 1180);
    // After the scroll the buttons' bottom is the gap above the bar.
    expect(largest.buttonsBottom - y).toBe(largest.restTop - largest.gap);
  });

  it("adds to how far the list is already scrolled", () => {
    expect(clearOfRestBar({ ...largest, offset: 200 })).toBe(200 + 143);
  });

  it("stays put when the buttons are already clear (the default text size)", () => {
    expect(clearOfRestBar({ buttonsTop: 783, buttonsBottom: 876, restTop: 1300, visibleTop: 330, offset: 0, gap: 16 })).toBeNull();
    expect(clearOfRestBar({ ...largest, buttonsBottom: 1164 })).toBeNull();
  });

  it("never lifts the buttons above what can be seen; on a screen too short for both it lifts as far as it can", () => {
    const y = clearOfRestBar({ ...largest, buttonsTop: 500, buttonsBottom: 1307, visibleTop: 410 });
    expect(y).toBe(500 - (410 + 16));
    expect(clearOfRestBar({ ...largest, buttonsTop: 420 })).toBeNull();
  });

  it("ignores figures that are not numbers", () => {
    expect(clearOfRestBar({ ...largest, restTop: Number.NaN })).toBeNull();
  });

  it("scrollOffsetOf: the list's offset from a view in it", () => {
    expect(scrollOffsetOf({ y: 600, top: 400, listTop: 300 })).toBe(500);
    expect(scrollOffsetOf({ y: 20, top: 400, listTop: 300 })).toBe(0);
  });
});

/** A live workout of two exercises, three working sets each, the first with a warm-up. */
function workout() {
  const set = (id, setType = "working") => ({ id, weightKg: 100, reps: 6, rpe: 8, done: false, setType });
  return {
    id: "w1", programmeId: "p", planId: null, planSessionId: null, dayId: "d", title: "Lower B", date: "2026-12-25", week: 1, startedAt: 0,
    plannedSets: 6, view: "focus", focus: { exIdx: 0, setIdx: 0 }, activeSetId: null, rest: null, restFrom: null,
    exercises: [
      { key: "a", exerciseId: "hack-squat", name: "Machine hack squat", isLower: true, restSec: 150, targetReps: "6-10", targetRir: 2, hasHistory: true, sets: [set("a0", "warmup"), set("a1"), set("a2"), set("a3")] },
      { key: "b", exerciseId: "deadlift", name: "Conventional deadlift", isLower: true, restSec: 150, targetReps: "5-8", targetRir: 2, hasHistory: true, sets: [set("b1"), set("b2"), set("b3")] },
    ],
  };
}

describe("3. the finish confirmation says which sets will not be saved", () => {
  it("on main a filled-in or started set that is not ticked is left out of the saved workout", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    w = startSet(w, "a2", 2000);
    const { entry, summary } = finishLiveWorkout(w, { history: [], age: 30, now: 3000 });
    expect(entry.exercises.flatMap((e) => e.sets)).toHaveLength(1);
    expect(summary.sets).toBe(1);
  });

  it("counts every working set not ticked, the one under way included", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    w = startSet(w, "a2", 2000);
    expect(setsNotSaved(w)).toBe(5);
    expect(setsNotSaved(w)).toBe(setsLeft(w));
    expect(finishUntickedLine(setsNotSaved(w))).toBe("5 sets aren’t ticked, so they won’t be saved.");
  });

  it("a warm-up under way is counted; a planned warm-up skipped is not", () => {
    let w = workout();
    expect(setsNotSaved(w)).toBe(6);
    w = startSet(w, "a0", 1000);
    expect(setsNotSaved(w)).toBe(7);
  });

  it("one set, and none", () => {
    expect(finishUntickedLine(1)).toBe("1 set isn’t ticked, so it won’t be saved.");
    expect(finishUntickedLine(0)).toBeNull();
    expect(finishUntickedLine(-2)).toBeNull();
  });

  it("changes nothing that counts: the saved sets, the credit and the title are as before", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    w = tickSet(w, "a2", 2000);
    w = tickSet(w, "a3", 3000);
    w = startSet(w, "b1", 4000);
    const before = finishLiveWorkout(w, { history: [], age: 30, now: 5000 });
    expect(setsNotSaved(w)).toBe(3);
    const after = finishLiveWorkout(w, { history: [], age: 30, now: 5000 });
    expect(after).toEqual(before);
    expect(before.summary.credit).toEqual(workoutCredit(6, 3));
    expect(finishAnywayTitle(setsLeft(w))).toBe("3 sets left. Finish anyway?");
  });
});
