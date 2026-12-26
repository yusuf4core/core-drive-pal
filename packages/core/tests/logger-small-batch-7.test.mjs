// Logger small batch 7.
// 1. At the largest text size the rest bar came up over Start set: a quick press after Done changed the rest instead.
//    The list now scrolls up just enough, once, as each rest's bar arrives (clearOfRestBar).
// 2. A figure the member meant was lost when a refused one followed: 52.5, then 110 typed over it, a look, then one
//    more 0 went back to 52.5. A figure typed over the old one now counts once it has stood for a second before the next
//    key (SETTLED_MS, afterKey, refusedKeeps). Fast digits on the way to a refused figure go back to the held figure,
//    exactly as before: 80000 typed over 6 in one go keeps 6.
// 3. Finishing left sets the member had started or changed, but never ticked, out without saying so. The finish
//    confirmation now names that set, or counts those sets, and says nothing new when there are none.
import { describe, expect, it } from "bun:test";
import { afterKey, noteFigure, noteHeld, refusedFigureText, refusedKeeps, refusedText, report, SETTLED_MS, typingFrom } from "../src/typed-field.ts";
import { clearOfRestBar, scrollOffsetOf } from "../src/logger-scroll.ts";
import { addSet, finishLiveWorkout, finishUntickedLine, liveEntry, removeExercise, removeSet, SET_MAX_KG, SET_MAX_REPS, setText, setsLeft, setsStartedNotTicked, startSet, swapExercise, tickSet, updateSet } from "../src/workout-session.ts";
import { exerciseById } from "../src/exercises.ts";
import { finishAlertMessage, finishAnywayTitle } from "../src/workout-credit.ts";
import { liftWeightValue } from "../src/units.ts";

const LB_MAX = liftWeightValue(SET_MAX_KG, "lb");

/**
 * The field as the logger runs it: a tap, then each text the field reports, each `gap` ms after the one before, with
 * the set saving each report. `gaps` is one number for every key, or one per key.
 */
function typeInto(shownText, heldFigure, texts, decimals, max, gaps = 250) {
  let from = typingFrom(shownText);
  let holds = heldFigure;
  let at = 10_000;
  const out = [];
  texts.forEach((raw, i) => {
    at += Array.isArray(gaps) ? gaps[i] : gaps;
    from = afterKey(from, raw, at, decimals, max);
    const next = report("s:f", raw, decimals, max, heldFigure, refusedKeeps(from, heldFigure));
    holds = next.commit;
    out.push({ raw, holds, why: next.why, note: next.why ? refusedText(next.why, decimals === 0 ? "reps" : decimals === 1 ? "lb" : "kg", noteFigure(next, heldFigure, false), noteHeld(next, heldFigure), max) : null });
  });
  return { holds, out, from };
}

describe("2. a refused figure keeps a figure typed over the old one only when it stood", () => {
  it("the pause is a second: longer than the keys of one figure, shorter than a look at the screen", () => {
    expect(SETTLED_MS).toBe(1000);
  });

  it("the tester's case: 52.5 kg, 110 typed over it, a pause, then one more 0: keeps 110 with the existing note", () => {
    const run = typeInto("52.5", 52.5, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 250, 250, 1200]);
    expect(run.from.replaced).toBe(true);
    expect(run.holds).toBe(110);
    expect(run.out.at(-1).why).toBe("max");
    expect(run.out.at(-1).note).toBe("Kept 110 kg. A set holds up to 500 kg.");
  });

  it("at the boundary: 999 ms is still typing, 1000 ms has stood", () => {
    expect(typeInto("52.5", 52.5, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 250, 250, SETTLED_MS - 1]).holds).toBe(52.5);
    expect(typeInto("52.5", 52.5, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 250, 250, SETTLED_MS]).holds).toBe(110);
  });

  it("refused text never keeps a figure only passed through: fast digits go back to the held figure, as before", () => {
    // The code review's cases: each typed over the old figure in one go.
    expect(typeInto("6", 6, ["8", "80", "800", "8000", "80000"], 0, SET_MAX_REPS).holds).toBe(6);
    expect(typeInto("12", 12, ["1", "12", "120", "1200", "12000"], 0, SET_MAX_REPS).holds).toBe(12);
    expect(typeInto("60", 60, ["5", "50", "500", "5000"], 2, SET_MAX_KG).holds).toBe(60);
    expect(typeInto("47.5", 47.5, ["2", "22", "225", "2250"], 2, SET_MAX_KG).holds).toBe(47.5);
    expect(typeInto("60", 60, ["2", "2.", "2..", "2..5"], 2, SET_MAX_KG).holds).toBe(60);
    const reps = typeInto("6", 6, ["8", "80", "800", "8000", "80000"], 0, SET_MAX_REPS);
    expect(reps.out.at(-1).note).toBe("Kept 6 reps. A set holds up to 10,000 reps.");
    // Every key under a second apart, however uneven.
    expect(typeInto("6", 6, ["8", "80", "800", "8000", "80000"], 0, SET_MAX_REPS, [0, 999, 10, 999, 500]).holds).toBe(6);
  });

  it("a pause on an earlier figure counts only for that figure: 110, a look, then 1100 and 11000 fast keeps 110", () => {
    const run = typeInto("52.5", 52.5, ["1", "11", "110", "1100", "11000"], 2, SET_MAX_KG, [0, 250, 250, 1500, 200]);
    expect(run.out.map((o) => o.holds)).toEqual([1, 11, 110, 110, 110]);
  });

  it("a pause partway through a figure keeps nothing: 11, a look, then 110, 1100 fast goes back to the held figure", () => {
    const run = typeInto("52.5", 52.5, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 250, 1500, 250]);
    expect(run.holds).toBe(52.5);
  });

  it("round 3, the code review's sequences: a settled figure counts only when the very next key is the refused one", () => {
    // A look partway through a figure, then more keys fast: back to the held figure, as on main.
    expect(typeInto("105", 105, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 1500, 200, 200]).holds).toBe(105);
    expect(typeInto("105", 105, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 200, 1500, 200]).holds).toBe(105);
    expect(typeInto("8", 8, ["1", "12", "120", "1200", "12000"], 0, SET_MAX_REPS, [0, 1500, 200, 200, 200]).holds).toBe(8);
    expect(typeInto("6", 6, ["8", "80", "800", "8000", "80000"], 0, SET_MAX_REPS, [0, 1500, 200, 200, 200]).holds).toBe(6);
    // 110, a look, then corrected to 115 and a slip: the member had moved on, so the held figure.
    expect(typeInto("105", 105, ["1", "11", "110", "11", "115", "1150"], 2, SET_MAX_KG, [0, 200, 200, 1600, 200, 200]).holds).toBe(105);
    // Still kept: the tester's case, and the UX review's slow typing (7, a look, 0, a look, then a slip 0).
    expect(typeInto("52.5", 52.5, ["1", "11", "110", "1100"], 2, SET_MAX_KG, [0, 200, 200, 1500]).holds).toBe(110);
    expect(typeInto("105", 105, ["7", "70", "700"], 2, SET_MAX_KG, [0, 1500, 1500]).holds).toBe(70);
    // 8000, a look, then 0: kept, as that figure stood right before the refused key.
    expect(typeInto("6", 6, ["8", "80", "800", "8000", "80000"], 0, SET_MAX_REPS, [0, 200, 200, 200, 1500]).holds).toBe(8000);
    // A refused key keeps what had settled before it, for the keys that follow while the text stays refused.
    expect(typeInto("52.5", 52.5, ["1", "11", "110", "1100", "11000"], 2, SET_MAX_KG, [0, 200, 200, 1500, 2000]).holds).toBe(110);
  });

  it("a pause on a refused figure counts for nothing", () => {
    const run = typeInto("6", 6, ["8", "80", "800", "8000", "80000", "800000"], 0, SET_MAX_REPS, [0, 200, 200, 200, 200, 3000]);
    expect(run.holds).toBe(6);
  });

  it("an emptied field goes back to the figure held at the tap, quietly, and forgets any figure that stood", () => {
    const run = typeInto("105", 105, ["1", "11", "110", "", "9", "9999"], 2, SET_MAX_KG, [0, 250, 250, 1500, 250, 250]);
    expect(run.out[3]).toMatchObject({ holds: 105, why: null });
    expect(run.holds).toBe(105);
  });

  it("a figure the field was left with is the held figure at the next tap, so it is kept at once", () => {
    // The member typed 110 and left the field; tapping it again holds 110 (the app's hold on focus).
    const run = typeInto("110", 110, ["1", "11", "110", "1100"], 2, SET_MAX_KG, 50);
    expect(run.holds).toBe(110);
    expect(run.out.at(-1).note).toBe("Kept 110 kg. A set holds up to 500 kg.");
  });

  it("keys added beside the old figure (no select-all) still go back to the held figure, however slowly typed", () => {
    // On-screen try 12: 225 added to 110 lb passes 1102 (a set can hold it) and must end at 110.
    const lb = typeInto("110", 110, ["1102", "11022", "110225"], 1, LB_MAX, 2000);
    expect(lb.from.replaced).toBe(false);
    expect(lb.out.map((o) => o.holds)).toEqual([1102, 110, 110]);
    expect(lb.out.at(-1).note).toBe("Kept 110 lb. A set holds up to 1,102.3 lb.");
    // Android, the cursor placed before an old 1: 11, 131, 1351. Over a pound set's ceiling it keeps 1, and as reps it
    // is valid and saved, both as on main.
    expect(typeInto("1", 1, ["11", "131", "1351"], 1, LB_MAX, 2000).holds).toBe(1);
    expect(typeInto("1", 1, ["11", "131", "1351"], 0, SET_MAX_REPS, 2000).holds).toBe(1351);
  });

  it("the first key decides over or beside, and a later one does not change it", () => {
    let from = afterKey(typingFrom("110"), "1102", 0, 1, LB_MAX);
    expect(from.replaced).toBe(false);
    from = afterKey(from, "5", 100, 1, LB_MAX);
    expect(from.replaced).toBe(false);
    const over = afterKey(typingFrom("110"), "5", 0, 1, LB_MAX);
    expect(afterKey(over, "5110", 100, 1, LB_MAX).replaced).toBe(true);
  });

  it("report: accepted and decimal figures are unchanged by `kept`, and without it refused text keeps the held figure", () => {
    expect(report("s", "110.256", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 110.25, restored: false, why: "decimals" });
    expect(report("s", "110", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 110, restored: false, why: null });
    expect(report("s", "abc", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 120, restored: false, why: "number" });
    expect(report("s", "", 2, SET_MAX_KG, 105, 120)).toMatchObject({ commit: 105, restored: true, why: null });
    expect(report("s", "9999", 2, SET_MAX_KG, 105)).toMatchObject({ commit: 105, restored: true, why: "max" });
  });

  it("noteHeld: refused text reads Kept, a decimals note weighs against the held figure", () => {
    expect(noteHeld({ commit: 110, why: "max" }, 105)).toBe(110);
    expect(noteHeld({ commit: 110, why: "number" }, 105)).toBe(110);
    expect(noteHeld({ commit: 110.25, why: "decimals" }, 105)).toBe(105);
    expect(refusedText("decimals", "kg", 110.25, noteHeld({ commit: 110.25, why: "decimals" }, 105), SET_MAX_KG)).toBe("Saved 110.25 kg. Kilos go to two decimal places.");
  });

  it("the note writes the figure as the set row does: “8,000 reps” in both", () => {
    const row = setText({ weightKg: 0, reps: 8000 }, "bench-press", "Bench press");
    expect(row.startsWith("8,000 reps")).toBe(true);
    expect(refusedFigureText("reps", 8000, 6)).toBe("Saved 8,000 reps.");
    expect(refusedText("max", "reps", 8000, 8000, SET_MAX_REPS)).toBe("Kept 8,000 reps. A set holds up to 10,000 reps.");
    expect(refusedFigureText("kg", 1250.5, 1250.5)).toBe("Kept 1,250.5 kg.");
    expect(refusedFigureText("seconds", 3600, 3600)).toBe("Kept 3,600 sec.");
  });
});

describe("1. the rest bar never sits over Start set", () => {
  // The largest text on the iPhone 17 as seen on main: Start set 1185 to 1307, the bar's top 1180.
  const largest = { buttonsTop: 1185, buttonsBottom: 1307, restTop: 1180, visibleTop: 410, offset: 0, gap: 16 };

  it("scrolls up just far enough for the buttons to sit the gap above the bar", () => {
    const y = clearOfRestBar(largest);
    expect(y).toBe(1307 + 16 - 1180);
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

  it("a tick during a rest starts a new rest, with its own start, so its bar gets its own move", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    const first = w.rest;
    w = tickSet(w, "a2", 5000);
    expect(w.rest).not.toBeNull();
    expect(`${w.rest.afterSetId}:${w.rest.startedAt}`).not.toBe(`${first.afterSetId}:${first.startedAt}`);
  });
});

/** A live workout of two exercises, three working sets each, the first with a warm-up. */
function workout() {
  const set = (id, setType = "working") => ({ id, weightKg: 100, reps: 6, rpe: 8, done: false, setType });
  return {
    id: "w1", programmeId: "p", planId: null, planSessionId: null, dayId: "d", title: "Lower B", date: "2026-12-25", week: 1, startedAt: 0,
    plannedSets: 6, view: "focus", focus: { exIdx: 0, setIdx: 0 }, activeSetId: null, rest: null, restFrom: null, seq: 10,
    exercises: [
      { key: "a", exerciseId: "hack-squat", name: "Machine hack squat", isLower: true, restSec: 150, targetReps: "6-10", targetRir: 2, hasHistory: true, sets: [set("a0", "warmup"), set("a1"), set("a2"), set("a3")] },
      { key: "b", exerciseId: "deadlift", name: "Conventional deadlift", isLower: true, restSec: 150, targetReps: "5-8", targetRir: 2, hasHistory: true, sets: [set("b1"), set("b2"), set("b3")] },
    ],
  };
}
const names = (w) => setsStartedNotTicked(w).map((s) => `${s.set} of ${s.exercise}`);

describe("3. the finish confirmation names only sets the member started or changed and did not tick", () => {
  it("a set only filled in (from the plan or last time) is not one: no new line", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    expect(setsStartedNotTicked(w)).toEqual([]);
    expect(finishUntickedLine(setsStartedNotTicked(w))).toBeNull();
  });

  it("the set under way is named, as the set rows name it", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    w = startSet(w, "a2", 2000);
    expect(names(w)).toEqual(["Set 2 of Machine hack squat"]);
    expect(finishUntickedLine(setsStartedNotTicked(w))).toBe("Set 2 of Machine hack squat isn’t ticked, so it won’t be saved.");
  });

  it("a set whose weight or reps were typed or stepped away from what was filled in", () => {
    let w = workout();
    w = updateSet(w, "a3", { weightKg: 110 });
    expect(names(w)).toEqual(["Set 3 of Machine hack squat"]);
    w = updateSet(w, "b2", { reps: 8 });
    expect(names(w)).toEqual(["Set 3 of Machine hack squat", "Set 2 of Conventional deadlift"]);
    expect(finishUntickedLine(setsStartedNotTicked(w))).toBe("2 sets you worked on aren’t ticked, so they won’t be saved.");
  });

  it("a set changed and changed back is not one", () => {
    let w = workout();
    w = updateSet(w, "a2", { weightKg: 120 });
    w = updateSet(w, "a2", { weightKg: 110 });
    w = updateSet(w, "a2", { weightKg: 100 });
    expect(setsStartedNotTicked(w)).toEqual([]);
  });

  it("a set changed then ticked is saved, so it is not one", () => {
    let w = workout();
    w = updateSet(w, "a1", { weightKg: 120 });
    w = tickSet(w, "a1", 1000);
    expect(setsStartedNotTicked(w)).toEqual([]);
  });

  it("a warm-up under way is named as the warm-up", () => {
    let w = workout();
    w = startSet(w, "a0", 1000);
    expect(names(w)).toEqual(["Warm-up set of Machine hack squat"]);
  });

  it("an added set (a drop set) counts like any other: only when started or changed", () => {
    let w = workout();
    w = addSet(w, "a");
    const added = w.exercises[0].sets.at(-1);
    expect(setsStartedNotTicked(w)).toEqual([]);
    w = updateSet(w, added.id, { weightKg: 70 });
    expect(names(w)).toEqual(["Set 4 of Machine hack squat"]);
  });

  it("a superset: a set changed on one exercise and the other under way are both counted", () => {
    let w = workout();
    w = updateSet(w, "a1", { reps: 10 });
    w = startSet(w, "b1", 1000);
    expect(names(w)).toEqual(["Set 1 of Machine hack squat", "Set 1 of Conventional deadlift"]);
  });

  it("a swapped exercise starts afresh: its sets are just filled in, though a set of the old one was changed", () => {
    let w = workout();
    w = updateSet(w, "b1", { weightKg: 140 });
    expect(names(w)).toEqual(["Set 1 of Conventional deadlift"]);
    w = swapExercise(w, "b", exerciseById("bench-press"), []);
    expect(w.exercises[1].name).toBe("Barbell bench press");
    expect(setsStartedNotTicked(w)).toEqual([]);
    // Changed after the swap: named under the new exercise.
    w = updateSet(w, "b2", { reps: 9 });
    expect(names(w)).toEqual(["Set 2 of Barbell bench press"]);
  });

  it("a swap after some sets were ticked: the open sets move to the new exercise and start afresh", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    w = updateSet(w, "a2", { weightKg: 120 });
    w = swapExercise(w, "a", exerciseById("bench-press"), []);
    expect(w.exercises.map((e) => e.name)).toEqual(["Machine hack squat", "Barbell bench press", "Conventional deadlift"]);
    expect(setsStartedNotTicked(w)).toEqual([]);
  });

  it("a set or exercise taken away takes its record with it; an added set is just filled in", () => {
    let w = workout();
    w = updateSet(w, "a2", { weightKg: 120 });
    w = updateSet(w, "b1", { reps: 8 });
    w = removeSet(w, "a2");
    expect(w.filled.a2).toBeUndefined();
    w = removeExercise(w, "b");
    expect(w.filled.b1).toBeUndefined();
    expect(setsStartedNotTicked(w)).toEqual([]);
    w = addSet(w, "a");
    expect(setsStartedNotTicked(w)).toEqual([]);
  });

  it("a weight the app fills in after the first tick is not the member's change", () => {
    let w = workout();
    w = { ...w, exercises: w.exercises.map((e) => (e.key === "a" ? { ...e, sets: e.sets.map((s) => (s.setType === "working" ? { ...s, weightKg: 0 } : s)) } : e)) };
    // Set 3's reps changed and changed back, then set 1 ticked at 80 kg fills sets 2 and 3.
    w = updateSet(w, "a3", { reps: 7 });
    w = updateSet(w, "a3", { reps: 6 });
    w = updateSet(w, "a1", { weightKg: 80 });
    w = tickSet(w, "a1", 1000);
    expect(w.exercises[0].sets.map((s) => s.weightKg)).toEqual([100, 80, 80, 80]);
    expect(setsStartedNotTicked(w)).toEqual([]);
  });

  it("the changes are kept on the phone only: the saved workout never carries them", () => {
    let w = workout();
    w = updateSet(w, "a1", { weightKg: 120 });
    w = tickSet(w, "a1", 1000);
    const entry = liveEntry(w);
    expect(JSON.stringify(entry)).not.toContain("filled");
    expect(entry.exercises[0].sets[0]).toEqual({ weightKg: 120, reps: 6, rpe: 8, done: true, setType: "working", completedAt: 1000 });
  });

  it("the message: main's line, then the new one; a screen reader hears a pause between them", () => {
    expect(finishAlertMessage(["Sets not done are left out.", null])).toBe("Sets not done are left out.");
    expect(finishAlertMessage(["That takes half the working sets planned.", "Set 2 of Machine hack squat isn’t ticked, so it won’t be saved."]))
      .toBe("That takes half the working sets planned. \n\nSet 2 of Machine hack squat isn’t ticked, so it won’t be saved.");
    // With the line breaks taken out, as the accessibility text does, the sentences stay apart.
    expect(finishAlertMessage(["planned.", "Set 2"]).replace(/\n/g, "")).toBe("planned. Set 2");
  });

  it("finishing saves the same entry, XP figures and credit as the pinned values for a fixed session", () => {
    let w = workout();
    w = tickSet(w, "a1", 1000);
    w = tickSet(w, "a2", 2000);
    w = tickSet(w, "a3", 3000);
    w = updateSet(w, "b1", { weightKg: 140 });
    w = startSet(w, "b1", 4000);
    expect(names(w)).toEqual(["Set 1 of Conventional deadlift"]);
    const { entry, summary } = finishLiveWorkout(w, { history: [], age: 30, now: 5000 });
    expect(entry.exercises).toEqual([
      { exerciseId: "hack-squat", name: "Machine hack squat", isLower: true, restSec: 150, sets: [1, 2, 3].map((n) => ({ weightKg: 100, reps: 6, rpe: 8, done: true, setType: "working", completedAt: n * 1000 })) },
    ]);
    expect(entry.volumeKg).toBe(1800);
    expect(summary.sets).toBe(3);
    expect(summary.credit).toEqual({ closes: true, done: 3, planned: 6, share: 0.5, shortOfPlan: false, xp: 25 });
    expect(finishAnywayTitle(setsLeft(w))).toBe("3 sets left. Finish anyway?");
  });
});
