// Follow-ups 13: a failed log write takes back what it showed, no rest clock after a walk with no rest, the heading of
// two or more rounds of a walk, no "No rest" under a block of minutes, and the finish screen's Sets figure the same
// with or without a walk.
import { describe, expect, it } from "bun:test";
import { alreadyTakenBack, savingBefore, takeBack } from "../src/optimistic.ts";
import { addExercise, addSet, finishLiveWorkout, liveExerciseLine, liveExerciseTitle, restElapsedSec, startWorkout, tickSet } from "../src/workout-session.ts";
import { entryCredit, workingSetsDone, workoutCredit } from "../src/workout-credit.ts";
import { countedSets, finishSetsValue } from "../src/train.ts";
import { exerciseById } from "../src/exercises.ts";

const T = Date.parse("2026-12-24T18:00:00Z");
const s = (n) => T + n * 1000;
const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "machine", "cable", "bodyweight", "band", "kettlebell", "other"], week: 1, deloadEvery: 4, defaults };
const squat = { id: "back-squat", name: "Barbell back squat", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: true, alternatives: [] };
const bench = { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] };
const walk = (sets, restSec) => ({ id: "walk-minutes", name: "Brisk walk", sets, reps: "20", targetRpe: 6, restSec, isLower: true, alternatives: [] });
const start = (exercises) => startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day: { id: "d1", title: "Session", exercises }, date: "2026-12-24", week: 1, now: T, ctx });
const setId = (w, ex, i) => w.exercises[ex].sets[i].id;

describe("a failed log write takes back exactly what it showed", () => {
  const row = (id, ml = 250) => ({ id, amount_ml: ml });

  it("an added glass comes out; glasses added since stay", () => {
    const before = [row("a")];
    const shown = [...before, row("b")];
    expect(takeBack(shown, { added: [row("b")] })).toEqual(before);
    expect(takeBack([...shown, row("c")], { added: [row("b")] })).toEqual([row("a"), row("c")]);
  });

  it("an added food or a quick add of several entries comes out together", () => {
    expect(takeBack([row("a"), row("b"), row("c")], { added: [row("b"), row("c")] })).toEqual([row("a")]);
  });

  it("a removed row comes back once, and an edit goes back to how it was", () => {
    expect(takeBack([row("a")], { removed: [row("b")] })).toEqual([row("a"), row("b")]);
    expect(takeBack([row("a"), row("b")], { removed: [row("b")] })).toEqual([row("a"), row("b")]);
    expect(takeBack([row("a", 500)], { replaced: [row("a", 250)] })).toEqual([row("a", 250)]);
  });

  it("an empty or missing list stays empty", () => {
    expect(takeBack(undefined, { added: [row("a")] })).toEqual([]);
    expect(takeBack([], {})).toEqual([]);
  });

  it("rows to leave alone are left as they are, the others taken back", () => {
    const leave = new Set(["b"]);
    expect(takeBack([row("a"), row("b"), row("c")], { added: [row("b"), row("c")] }, leave)).toEqual([row("a"), row("b")]);
    expect(takeBack([row("a")], { removed: [row("b"), row("c")] }, leave)).toEqual([row("a"), row("c")]);
    expect(takeBack([row("b", 500)], { replaced: [row("b", 250)] }, leave)).toEqual([row("b", 500)]);
  });
});

describe("a write and its Undo both failing", () => {
  const add = (at, status = "pending") => ({ at, rowIds: ["g"], status });
  const remove = (at, status = "pending") => ({ at, rowIds: ["g"], status });

  it("an Undo started while the write is saving keeps that write's start time; a settled or other row's write is not kept", () => {
    expect(savingBefore([add(1)], ["g"])).toEqual([1]);
    expect(savingBefore([add(1, "success"), add(2, "error"), { at: 3, rowIds: ["x"], status: "pending" }], ["g"])).toEqual([]);
    expect(savingBefore([{ at: 4, rowIds: ["x", "g"], status: "pending" }], ["g", "h"])).toEqual([4]);
  });

  it("write fails first, then its Undo: the Undo leaves the row alone (the write's take-back already put it right)", () => {
    // Add then Undo: the add's take-back took the glass out, so the Undo must not put it back.
    expect([...alreadyTakenBack([add(1, "error"), remove(2)], [1], ["g"])]).toEqual(["g"]);
    // Remove then Undo: the same rule, the other way round.
    expect([...alreadyTakenBack([remove(1, "error"), add(2)], [1], ["g"])]).toEqual(["g"]);
  });

  it("the Undo fails first: it is taken back, and so is the write after it", () => {
    // The Undo's overlap names the add, still saving: nothing to leave.
    expect(alreadyTakenBack([add(1), remove(2)], [1], ["g"]).size).toBe(0);
    // The add started with nothing before it, so it takes itself back too.
    expect(alreadyTakenBack([add(1), remove(2, "error")], [], ["g"]).size).toBe(0);
  });

  it("a write that failed before this one started does not count", () => {
    expect(alreadyTakenBack([remove(1, "error"), remove(2)], [], ["g"]).size).toBe(0);
  });

  it("only the shared rows are left alone", () => {
    expect([...alreadyTakenBack([{ at: 1, rowIds: ["g", "h"], status: "error" }], [1], ["g", "k"])]).toEqual(["g"]);
  });
});

describe("no rest clock after a walk with no rest", () => {
  it("ticking a walk with no rest starts no clock, so the next lift shows no Resting", () => {
    const w0 = start([walk(1, 0), squat]);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(1200));
    expect(w1.restFrom).toBeNull();
    expect(w1.rest).toBeNull();
    expect(restElapsedSec(w1, s(1260))).toBe(0);
  });

  it("a lift still starts its clock, and a walk with a planned rest keeps its rest", () => {
    const lift = start([squat]);
    expect(tickSet(lift, setId(lift, 0, 0), s(0)).restFrom).toEqual({ setId: setId(lift, 0, 0), at: s(0) });
    const rested = start([walk(2, 60)]);
    const after = tickSet(rested, setId(rested, 0, 0), s(1200));
    expect(after.restFrom?.at).toBe(s(1200));
    expect(after.rest?.totalSec).toBe(60);
  });

  it("a lift with no planned rest is as on main: its clock starts, so the next set keeps its measured rest", () => {
    // Only a block of minutes skips the clock. Between lifts the time taken is still a rest worth saving.
    const noRest = { ...squat, restSec: 0 };
    const w0 = start([noRest, bench]);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(w1.restFrom).toEqual({ setId: setId(w0, 0, 0), at: s(0) });
    expect(restElapsedSec(w1, s(45))).toBe(45);
  });

  it("unticking the walk is as before", () => {
    const w0 = start([walk(1, 0), squat]);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(1200));
    const w2 = tickSet(w1, setId(w1, 0, 0), s(1210));
    expect(w2.exercises[0].sets[0].done).toBe(false);
    expect(w2.restFrom).toBeNull();
  });
});

describe("the heading and the line under two or more rounds of a walk", () => {
  it("one block reads as before; two or more say how many rounds", () => {
    const one = start([walk(1, 0)]);
    expect(liveExerciseTitle(one.exercises[0])).toBe("Brisk walk · 20 min");
    const two = addSet(one, one.exercises[0].key);
    expect(liveExerciseTitle(two.exercises[0])).toBe("Brisk walk · 2 rounds of 20 min");
    expect(liveExerciseTitle(start([walk(3, 0)]).exercises[0])).toBe("Brisk walk · 3 rounds of 20 min");
  });

  it("a lift's heading is its name, as before", () => {
    expect(liveExerciseTitle(start([squat]).exercises[0])).toBe("Barbell back squat");
  });

  it("no No rest under a block of minutes; a planned rest still shows, and lifts are as before", () => {
    expect(liveExerciseLine(start([walk(2, 0)]).exercises[0])).not.toContain("No rest");
    expect(liveExerciseLine(start([walk(1, 0)]).exercises[0])).not.toContain("No rest");
    expect(liveExerciseLine(start([walk(2, 60)]).exercises[0])).toContain("1 min rest");
    expect(liveExerciseLine(start([{ ...squat, restSec: 0 }]).exercises[0])).toContain("No rest");
  });
});

describe("the finish screen's Sets figure reads the same with or without a walk, and changes no score", () => {
  const plan = [squat, bench];

  it("lifts only: 1 of 6, as before", () => {
    const w0 = start(plan);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const { entry, summary } = finishLiveWorkout(w1, { history: [], age: 30, now: s(900) });
    expect(finishSetsValue(entry, { done: summary.sets, planned: summary.credit.planned, plannedBlocks: summary.plannedBlocks })).toBe("1 of 6");
  });

  it("with a walk added: still 1 of 6, and the score still counts the walk", () => {
    const w0 = addExercise(start(plan), exerciseById("walk-minutes"), ctx);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const w2 = tickSet(w1, setId(w1, 2, 0), s(600));
    const { entry, summary } = finishLiveWorkout(w2, { history: [], age: 30, now: s(1200) });
    expect(finishSetsValue(entry, { done: summary.sets, planned: summary.credit.planned, plannedBlocks: summary.plannedBlocks })).toBe("1 of 6");
    expect(countedSets(entry)).toBe(1);
    expect(summary.credit).toEqual(workoutCredit(6, 2));
    expect(entryCredit(entry)).toEqual(summary.credit);
    expect(workingSetsDone(entry.exercises)).toBe(2);
  });

  it("a walk in the plan is left out of the figure on both sides, not out of the credit", () => {
    const w0 = start([squat, walk(2, 0)]);
    expect(w0.plannedSets).toBe(5);
    expect(w0.plannedBlocks).toBe(2);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const w2 = tickSet(w1, setId(w1, 1, 0), s(600));
    const { entry, summary } = finishLiveWorkout(w2, { history: [], age: 30, now: s(1200) });
    expect(finishSetsValue(entry, { done: summary.sets, planned: summary.credit.planned, plannedBlocks: summary.plannedBlocks })).toBe("1 of 3");
    expect(summary.credit).toEqual(workoutCredit(5, 2));
    // The planned walk skipped: the same figure, from main's branch.
    const skipped = finishLiveWorkout(w1, { history: [], age: 30, now: s(900) });
    expect(finishSetsValue(skipped.entry, { done: skipped.summary.sets, planned: skipped.summary.credit.planned, plannedBlocks: skipped.summary.plannedBlocks })).toBe("1 of 3");
  });

  it("no plan: just the count; minutes only: no figure; an older summary keeps the plain count", () => {
    const w0 = addExercise(start(plan), exerciseById("walk-minutes"), ctx);
    const w1 = tickSet(tickSet(w0, setId(w0, 0, 0), s(0)), setId(w0, 2, 0), s(600));
    const { entry, summary } = finishLiveWorkout(w1, { history: [], age: 30, now: s(1200) });
    expect(finishSetsValue(entry, { done: summary.sets, planned: null, plannedBlocks: 0 })).toBe("1");
    expect(finishSetsValue(entry, { done: summary.sets, planned: summary.credit.planned })).toBe("1");
    const only = start([walk(1, 0)]);
    const f = finishLiveWorkout(tickSet(only, setId(only, 0, 0), s(0)), { history: [], age: 30, now: s(1200) });
    expect(finishSetsValue(f.entry, { done: f.summary.sets, planned: f.summary.credit.planned, plannedBlocks: f.summary.plannedBlocks })).toBeNull();
  });
});
