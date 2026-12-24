// Follow-ups 12: no set words on a block of minutes (labels, captions, rest cues and alert, the header of a walk-only
// workout), the finish screen's Sets figure as History counts it, celebrations never over the finish screen, toasts
// that do not follow the member, Metrics on an iPhone, and the toast after a new goal.
import { describe, expect, it } from "bun:test";
import { addSetButton, allDoneHeading, completeWithoutTimingLabel, setTimeCaption, setTimerLabel } from "../src/set-row-labels.ts";
import { liveExerciseMenu } from "../src/exercise-library.ts";
import { restAlertBody, restAnnouncement, restSnapshot } from "../src/rest-announcements.ts";
import { addExercise, finishLiveWorkout, isMinutesOnly, startWorkout, tickSet } from "../src/workout-session.ts";
import { entryCredit, workingSetsDone, workoutCredit } from "../src/workout-credit.ts";
import { countedSets, finishSetsValue, planRebuiltToast } from "../src/train.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { isMinutesCardio } from "../src/cardio-entry.ts";
import { TOAST_SETTLE_MS, toastEndsOnRouteChange } from "../src/display.ts";

const T = Date.parse("2026-12-24T18:00:00Z");
const s = (n) => T + n * 1000;
const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "machine", "cable", "bodyweight", "band", "kettlebell", "other"], week: 1, deloadEvery: 4, defaults };
const squat = { id: "back-squat", name: "Barbell back squat", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: true, alternatives: [] };
const rounds = { id: "walk-minutes", name: "Brisk walk", sets: 3, reps: "5", targetRpe: 6, restSec: 90, isLower: true, alternatives: [] };
const start = (exercises) => startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day: { id: "d1", title: "Session", exercises }, date: "2026-12-24", week: 1, now: T, ctx });
const setId = (w, ex, i) => w.exercises[ex].sets[i].id;
const SET_WORD = /\bsets?\b/i;

function spoken(steps) {
  const lines = [];
  let prev = null;
  for (const [w, now] of steps) {
    const cur = restSnapshot(w, now);
    const line = restAnnouncement(prev, cur);
    if (line) lines.push(line);
    prev = cur;
  }
  return lines;
}

describe("a block of minutes is never a set, in the logger’s last few words", () => {
  it("the tick, the running clock and the caption under a timed block", () => {
    expect(completeWithoutTimingLabel("walk-minutes")).toBe("Complete without timing");
    expect(setTimerLabel("walk-minutes", "15 seconds")).toBe("Time, 15 seconds");
    expect(setTimeCaption("walk-minutes", "00:15", "00:31")).toBe("00:15 time · 00:31 rest");
    expect(setTimeCaption("walk-minutes", "00:15")).toBe("00:15 time");
    for (const ex of EXERCISES.filter((e) => isMinutesCardio(e.id))) {
      for (const line of [completeWithoutTimingLabel(ex.id), setTimerLabel(ex.id, "1 minute"), setTimeCaption(ex.id, "01:00", "00:30"), setTimeCaption(ex.id, "01:00")]) expect(line).not.toMatch(SET_WORD);
    }
  });

  it("leaves every other exercise’s words as on main", () => {
    for (const ex of EXERCISES.filter((e) => !isMinutesCardio(e.id))) {
      expect(completeWithoutTimingLabel(ex.id)).toBe("Complete set without timing");
      expect(setTimerLabel(ex.id, "15 seconds")).toBe("Set time, 15 seconds");
      expect(setTimeCaption(ex.id, "00:15", "00:31")).toBe("00:15 set · 00:31 rest");
      expect(setTimeCaption(ex.id, "00:15")).toBe("00:15 set");
    }
  });

  it("rounds of a walk rest between rounds, and the rest says rounds", () => {
    const w0 = start([rounds]);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(w1.rest?.totalSec).toBe(90);
    const lines = spoken([[w0, s(0)], [w1, s(0)], [w1, s(89)], [w1, s(91)]].map(([w, n]) => [n === s(91) ? { ...w, rest: null } : w, n]));
    expect(lines[0]).toBe("Round 1 done. Rest 1 minute 30 seconds.");
    expect(lines.at(-1)).toBe("Rest over. Next: round 2.");
    for (const l of lines) expect(l).not.toMatch(SET_WORD);
  });

  it("a single block with no rest starts no rest at all", () => {
    const w0 = addExercise(start([squat]), exerciseById("walk-minutes"), ctx);
    const walk = w0.exercises.length - 1;
    const w1 = tickSet(w0, setId(w0, walk, 0), s(0));
    expect(w1.rest).toBeNull();
    expect(spoken([[w0, s(0)], [w1, s(0)]])).toEqual([]);
  });

  it("a rest that ends on a block names it without a set", () => {
    const w0 = start([squat, { ...rounds, sets: 1, restSec: 0 }]);
    let w = w0;
    for (const i of [0, 1, 2]) w = tickSet(w, setId(w, 0, i), s(i));
    const steps = [[w, s(2)], [{ ...w, rest: null }, s(200)]];
    expect(spoken(steps)).toEqual(["Rest over. Next: Brisk walk."]);
  });

  it("the rest alert says Start for a block and Start set for a lift", () => {
    expect(restAlertBody({ name: "Brisk walk", exerciseId: "walk-minutes" })).toBe("Next: Brisk walk. Tap Start when you go.");
    expect(restAlertBody({ name: "Barbell back squat", exerciseId: "back-squat" })).toBe("Next: Barbell back squat. Tap Start set when you go.");
    expect(restAlertBody(null)).toBe("Time for your next set.");
  });

  it("a workout of only minutes shows no set count; anything else counts as before", () => {
    expect(isMinutesOnly({ exercises: [{ exerciseId: "walk-minutes" }] })).toBe(true);
    expect(isMinutesOnly({ exercises: [{ exerciseId: "walk-minutes" }, { exerciseId: "back-squat" }] })).toBe(false);
    expect(isMinutesOnly({ exercises: [] })).toBe(false);
  });
});

describe("the finish screen’s Sets figure agrees with History, and changes no score", () => {
  // One squat set and an added walk, out of a 3-set plan: the review’s workout.
  const w0 = addExercise(start([squat]), exerciseById("walk-minutes"), ctx);
  const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
  const w2 = tickSet(w1, setId(w1, 1, 0), s(600));
  const { entry, summary } = finishLiveWorkout(w2, { history: [], age: 30, now: s(1200) });

  it("says 1, as History and the workout’s page do", () => {
    expect(countedSets(entry)).toBe(1);
    expect(finishSetsValue(entry, { done: summary.sets, planned: summary.credit.planned })).toBe("1");
  });

  it("scores exactly as before: the credit still counts the walk", () => {
    expect(summary.credit).toEqual(workoutCredit(3, 2));
    expect(entryCredit(entry)).toEqual(summary.credit);
    expect(workingSetsDone(entry.exercises)).toBe(2);
  });

  it("is main’s figure for a workout with no block of minutes", () => {
    let w = start([squat]);
    for (const i of [0, 1]) w = tickSet(w, setId(w, 0, i), s(i * 200));
    const f = finishLiveWorkout(w, { history: [], age: 30, now: s(900) });
    expect(finishSetsValue(f.entry, { done: f.summary.sets, planned: f.summary.credit.planned })).toBe("2 of 3");
    expect(finishSetsValue(f.entry, { done: f.summary.sets, planned: null })).toBe("2");
  });

  it("shows no Sets figure for minutes only", () => {
    const only = start([{ ...rounds, sets: 1, restSec: 0 }]);
    const done = tickSet(only, setId(only, 0, 0), s(0));
    const f = finishLiveWorkout(done, { history: [], age: 30, now: s(1200) });
    expect(finishSetsValue(f.entry, { done: f.summary.sets, planned: f.summary.credit.planned })).toBeNull();
    expect(f.summary.credit.done).toBe(1);
  });
});

describe("a toast does not follow the member to the next screen", () => {
  it("a plain message that has been up a while goes; one shown on the way, or with Undo, stays", () => {
    expect(toastEndsOnRouteChange({ action: false, shownForMs: TOAST_SETTLE_MS })).toBe(true);
    expect(toastEndsOnRouteChange({ action: false, shownForMs: 2500 })).toBe(true);
    expect(toastEndsOnRouteChange({ action: false, shownForMs: TOAST_SETTLE_MS - 1 })).toBe(false);
    expect(toastEndsOnRouteChange({ action: false, shownForMs: 0 })).toBe(false);
    expect(toastEndsOnRouteChange({ action: true, shownForMs: 4000 })).toBe(false);
  });

  it("an error stays for its full time, like Undo, however long it has been up", () => {
    for (const shownForMs of [0, TOAST_SETTLE_MS, 2500, 6000]) {
      expect(toastEndsOnRouteChange({ action: false, error: true, shownForMs })).toBe(false);
      expect(toastEndsOnRouteChange({ action: true, error: true, shownForMs })).toBe(false);
    }
    expect(toastEndsOnRouteChange({ action: false, error: false, shownForMs: 2500 })).toBe(true);
  });
});

describe("a walk is never called a set: adding one, its menu, and the heading when all is done", () => {
  it("List view’s add button gives another block of minutes, in plain words", () => {
    expect(addSetButton("walk-minutes", "Brisk walk")).toEqual({ label: "Add another", spoken: "Add another Brisk walk" });
    for (const ex of EXERCISES.filter((e) => isMinutesCardio(e.id))) {
      const b = addSetButton(ex.id, ex.name);
      expect(b.label).not.toMatch(SET_WORD);
      expect(b.spoken).not.toMatch(SET_WORD);
    }
  });

  it("every lifting move keeps “Add set” exactly", () => {
    for (const ex of EXERCISES.filter((e) => !isMinutesCardio(e.id))) {
      expect(addSetButton(ex.id, ex.name)).toEqual({ label: "Add set", spoken: `Add a set to ${ex.name}` });
    }
    expect(addSetButton("custom-abc123", "Own lift")).toEqual({ label: "Add set", spoken: "Add a set to Own lift" });
  });

  it("a walk’s menu offers “Add another” and no warm-up; a lift’s menu is as before", () => {
    const walk = liveExerciseMenu("walk-minutes", "Brisk walk", false);
    expect(walk.map((m) => m.label)).toEqual(["How to do it", "Swap exercise", "Add another", "Add note", "Remove exercise"]);
    expect(walk.some((m) => m.action === "add-warm-up")).toBe(false);
    for (const ex of EXERCISES.filter((e) => isMinutesCardio(e.id))) {
      for (const m of liveExerciseMenu(ex.id, ex.name, true)) expect(m.label).not.toMatch(SET_WORD);
    }
    for (const ex of EXERCISES.filter((e) => !isMinutesCardio(e.id))) {
      const labels = liveExerciseMenu(ex.id, ex.name, false).map((m) => m.label);
      expect(labels).toContain("Add set");
      expect(labels).toContain("Add warm-up set");
    }
  });

  it("the heading over Finish is “All done” once a walk is in it, and as before for lifting only", () => {
    expect(allDoneHeading({ exercises: [{ exerciseId: "walk-minutes" }] })).toBe("All done");
    expect(allDoneHeading({ exercises: [{ exerciseId: "back-squat" }, { exerciseId: "walk-minutes" }] })).toBe("All done");
    expect(allDoneHeading({ exercises: [{ exerciseId: "back-squat" }, { exerciseId: "bench-press" }] })).toBe("Every set is done");
  });
});

describe("a single block of minutes with a rest is spoken by name, never as a set", () => {
  it("“Brisk walk done. Rest 1 minute.”, then the next lift", () => {
    const w0 = start([{ ...rounds, sets: 1, restSec: 60 }, squat]);
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(w1.rest?.totalSec).toBe(60);
    const lines = spoken([[w0, s(0)], [w1, s(0)]]);
    expect(lines).toEqual(["Brisk walk done. Rest 1 minute."]);
    for (const l of lines) expect(l).not.toMatch(SET_WORD);
  });
});

describe("the toast after a plan is rebuilt", () => {
  it("names food targets only when the goal changed", () => {
    expect(planRebuiltToast(true)).toBe("Your plan and food targets are rebuilt from your answers.");
    expect(planRebuiltToast(false)).toBe("Your plan is rebuilt from your answers.");
  });
});
