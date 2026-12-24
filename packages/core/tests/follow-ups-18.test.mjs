// Follow-ups 18: a search result says its kind once, writes in one millisecond keep their order, feedback goes only
// into a loaded read, and a message after a wait stays on the screen where the wait began.
import { describe, expect, it } from "bun:test";
import { toastAfterWaitShows } from "../src/display.ts";
import { logResultKind, logResultLine, logResultSpoken, logSheetSearch } from "../src/fuel.ts";
import { nextStamp, rowAfterFailure } from "../src/optimistic.ts";
import { feedbackWithAnswer } from "../src/session-feedback.ts";

describe("a Log search result says its kind once", () => {
  const exercise = logSheetSearch("push-up", { log: [], savedMeals: [], savedFoods: [] }).find((r) => r.kind === "exercise");

  it("an exercise: “Exercise · bodyweight”, not “Exercise · Exercise · bodyweight”", () => {
    expect(exercise).toBeDefined();
    expect(logResultLine(exercise)).toBe("Exercise · bodyweight");
    expect(logResultSpoken(exercise)).toBe("Push-up. Exercise · bodyweight");
    expect(logResultSpoken(exercise).match(/Exercise/g)).toHaveLength(1);
  });

  it("the sibling kinds: a saved meal says so first, a recent food and a food show their detail alone", () => {
    const detail = "2 items · 400 kcal";
    expect(logResultLine({ kind: "saved-meal", detail })).toBe("Saved meal · 2 items · 400 kcal");
    expect(logResultSpoken({ kind: "saved-meal", title: "Lunch", detail })).toBe("Lunch. Saved meal. 2 items · 400 kcal");
    expect(logResultLine({ kind: "recent", detail: "1 bowl · 300 kcal" })).toBe("1 bowl · 300 kcal");
    expect(logResultSpoken({ kind: "recent", title: "Oats", detail: "1 bowl · 300 kcal" })).toBe("Oats. Recent. 1 bowl · 300 kcal");
    expect(logResultLine({ kind: "food", detail: "Quaker · 300 kcal" })).toBe("Quaker · 300 kcal");
    expect(logResultSpoken({ kind: "food", title: "Oats", detail: "Quaker · 300 kcal" })).toBe("Oats. Food. Quaker · 300 kcal");
    // Every kind's word appears once in what is said.
    for (const kind of ["recent", "saved-meal", "food"]) {
      const said = logResultSpoken({ kind, title: "X", detail: "y" });
      expect(said.split(logResultKind(kind)).length - 1).toBe(1);
    }
  });
});

describe("a write's stamp", () => {
  it("is the clock, but always after the one before: two writes in one millisecond still have an order", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const a = nextStamp(0, now);
    const b = nextStamp(a, now);
    const c = nextStamp(b, now);
    expect(a).toBe(now);
    expect([b, c]).toEqual([now + 1, now + 2]);
    // When the clock moves past them, stamps follow the clock again.
    expect(nextStamp(c, now + 50)).toBe(now + 50);
    // A write queued by an older build was stamped with its start time alone: a new stamp is still later.
    const queuedBefore = now - 5;
    expect(nextStamp(0, now)).toBeGreaterThan(queuedBefore);
  });

  it("with stamps, the take-back picks the right write when two start in the same millisecond", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const remove = nextStamp(0, now);
    const undo = nextStamp(remove, now);
    const glass = { id: "w2" };
    // Remove the glass, then Undo (add it back), both failing, the Undo first: the server still has the glass.
    const steps = [
      { at: remove, status: "error", before: glass, after: null, overlap: [] },
      { at: undo, status: "error", before: null, after: glass, overlap: [remove] },
    ];
    expect(rowAfterFailure(steps, undo)).toEqual(glass);
  });
});

describe("a feedback answer goes only into a read that has loaded", () => {
  const answer = { id: "feedback-w1", workoutId: "w1", dayId: "d1", date: "2026-12-24", feeling: "hard" };

  it("a read that never loaded stays unloaded, so it fetches the whole list", () => {
    expect(feedbackWithAnswer(undefined, answer)).toBeUndefined();
  });

  it("a loaded read gets the answer, replacing any earlier one for the same workout", () => {
    const old = [{ ...answer, feeling: "easy" }, { ...answer, id: "feedback-w0", workoutId: "w0" }];
    expect(feedbackWithAnswer(old, answer)).toEqual([old[1], answer]);
    expect(feedbackWithAnswer([], answer)).toEqual([answer]);
  });
});

describe("a message after a wait", () => {
  it("shows on the screen where the wait began, and not once the member has moved on", () => {
    expect(toastAfterWaitShows("/train", "/train")).toBe(true);
    expect(toastAfterWaitShows("/train", "/logger/add")).toBe(false);
    expect(toastAfterWaitShows(undefined, undefined)).toBe(true);
  });
});
