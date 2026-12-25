// Logger small batch 8.
// 1. Tapping one number field and then another quickly (iOS) put the next digits in the first: the first tap's request
//    for focus, handled late while the keyboard came up, pulled the keyboard back from the field tapped last. A late
//    request now waits for what the phone has already reported and is dropped if another field took the keyboard since
//    the tap began (press-focus.ts).
// 2. List view at the largest text size: the open set's Start and tick sat under the rest bar. The same one move as
//    Focus view (clearOfRestBar), keyed on each rest.
// 3. Ticking an exercise's last set at the largest text size moved on with the next exercise's name above the screen.
//    The rest bar's one move now keeps the name in view too (clearOfRestBar with nameTop, movedOnScroll).
// 4. Up next showed “0/3” for an exercise with a set running there. The row now says a set is in progress
//    (upNextRunning, upNextRunningSpoken).
// 5. The set row and the logger's note both write figures with thousands separators: “8,000 reps”, “1,102.3 lb”.
import { describe, expect, it } from "bun:test";
import { PRESS_FOCUS_WAIT_MS, pressFocusLater, pressFocusWhen, RETAP_MIN_MS, selectOnFocus } from "../src/press-focus.ts";
import { clearOfRestBar, clearOfRestBarShowingName, movedOnScroll } from "../src/logger-scroll.ts";
import { SET_MAX_KG, SET_MAX_REPS, setText, startSet, tickSet, upNextCounts, upNextRunning, upNextRunningSpoken } from "../src/workout-session.ts";
import { keptText, refusedFigureText, refusedText } from "../src/typed-field.ts";
import { liftFigure, liftWeightValue } from "../src/units.ts";
import { formatTrackedWeight } from "../src/tracking.ts";

describe("1. a late request for focus never pulls the keyboard back from the field tapped last", () => {
  it("a tap handled at once sends its request at once, as before (it selects the figure)", () => {
    expect(pressFocusWhen({ releasedAt: 1000, now: 1000 })).toBe("now");
    expect(pressFocusWhen({ releasedAt: 1000, now: 1000 + RETAP_MIN_MS - 1 })).toBe("now");
  });

  it("a tap handled late (the keyboard coming up) waits; so does a time that cannot be compared", () => {
    expect(pressFocusWhen({ releasedAt: 1000, now: 1000 + RETAP_MIN_MS })).toBe("later");
    expect(pressFocusWhen({ releasedAt: 1000, now: 1279 })).toBe("later");
    expect(pressFocusWhen({ releasedAt: 2000, now: 1000 })).toBe("later");
    expect(pressFocusWhen({ releasedAt: Number.NaN, now: 1000 })).toBe("later");
    expect(pressFocusWhen({ releasedAt: undefined, now: 1000 })).toBe("later");
  });

  it("the wait is short: under a frame or two", () => {
    expect(PRESS_FOCUS_WAIT_MS).toBeGreaterThan(0);
    expect(PRESS_FOCUS_WAIT_MS).toBeLessThanOrEqual(50);
  });

  it("nothing changed since the tap began: the request is sent", () => {
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 4, last: null })).toBe("focus");
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 4, last: { owner: "s1:weight", seq: 3, focused: false } })).toBe("focus");
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 4, last: { owner: "s1:weight", seq: 4, focused: true } })).toBe("focus");
  });

  it("the tester's case: Reps tapped, then kg tapped and typed into before Reps' request was handled: dropped", () => {
    // Reps' tap began (seq 1); kg's tap never reached the app, but kg took the keyboard (seq 4) after Reps had (seq 2, 3).
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 1, last: { owner: "s1:weight", seq: 4, focused: true } })).toBe("skip");
  });

  it("the field was closed since the tap began (Done): dropped, so the keyboard does not come back", () => {
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 1, last: { owner: "s1:reps", seq: 2, focused: false } })).toBe("skip");
  });

  it("the field took the keyboard on its own since the tap began: nothing to send, the app selects its figure", () => {
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 1, last: { owner: "s1:reps", seq: 2, focused: true } })).toBe("keep");
    // Selected by the app only when no request of its own selected it.
    expect(selectOnFocus(false)).toBe(true);
    expect(selectOnFocus(true)).toBe(false);
  });

  it("a field on another set counts as another field", () => {
    expect(pressFocusLater({ owner: "s1:reps", pressedSeq: 1, last: { owner: "s2:reps", seq: 2, focused: true } })).toBe("skip");
  });
});

describe("2 and 3. the rest bar's one move, and moving on to the next exercise", () => {
  const base = { buttonsTop: 1300, buttonsBottom: 1380, restTop: 1180, visibleTop: 410, offset: 500, gap: 16 };

  it("without a name, clearOfRestBar is as before", () => {
    expect(clearOfRestBar(base)).toBe(500 + (1380 + 16 - 1180));
    expect(clearOfRestBar({ ...base, buttonsTop: 900, buttonsBottom: 980 })).toBeNull();
    expect(clearOfRestBar({ ...base, nameTop: undefined })).toBe(clearOfRestBar(base));
  });

  it("with the name in view and room above it, the same lift as before", () => {
    expect(clearOfRestBar({ ...base, nameTop: 1000 })).toBe(clearOfRestBar(base));
    expect(clearOfRestBarShowingName({ ...base, nameTop: 1000 })).toBe(clearOfRestBar(base));
  });

  it("the buttons rise only as far as keeps the name in view", () => {
    // Name 100 below the top of what can be seen (plus the gap): the list moves up 100, not the full 216.
    expect(clearOfRestBarShowingName({ ...base, nameTop: 410 + 16 + 100 })).toBe(600);
  });

  it("the name above the top: the list moves back down just far enough to show it, in the same one move", () => {
    expect(clearOfRestBarShowingName({ ...base, nameTop: 210 })).toBe(500 - (410 + 16 - 210));
    // Buttons already clear: the name still comes into view.
    expect(clearOfRestBarShowingName({ ...base, buttonsTop: 600, buttonsBottom: 680, nameTop: 210 })).toBe(284);
  });

  it("never above the list's start; stays put when nothing needs to change", () => {
    expect(clearOfRestBarShowingName({ ...base, offset: 50, nameTop: -500 })).toBe(0);
    expect(clearOfRestBarShowingName({ ...base, offset: 0, nameTop: -500 })).toBeNull();
    expect(clearOfRestBarShowingName({ ...base, buttonsTop: 600, buttonsBottom: 680, nameTop: 600 })).toBeNull();
    expect(clearOfRestBarShowingName({ ...base, nameTop: Number.NaN })).toBeNull();
  });

  it("one move, never two: which move shows the new exercise's name", () => {
    expect(movedOnScroll({ before: null, now: "a", fromUpNext: false, newRest: false })).toBe("none");
    expect(movedOnScroll({ before: "a", now: "a", fromUpNext: false, newRest: true })).toBe("none");
    expect(movedOnScroll({ before: "a", now: null, fromUpNext: false, newRest: true })).toBe("none");
    // Opened from Up next: that move does it (openedExerciseScroll).
    expect(movedOnScroll({ before: "a", now: "b", fromUpNext: true, newRest: false })).toBe("none");
    // The last set ticked: a rest comes with the change, so the rest bar's move shows the name.
    expect(movedOnScroll({ before: "a", now: "b", fromUpNext: false, newRest: true })).toBe("withRest");
    // Moved on with no rest (no rest set for the exercise, or a skip): the Up next move on its own.
    expect(movedOnScroll({ before: "a", now: "b", fromUpNext: false, newRest: false })).toBe("alone");
  });
});

describe("4. Up next says when a set is under way there", () => {
  function workout() {
    const set = (id, setType = "working") => ({ id, weightKg: 100, reps: 6, rpe: 8, done: false, setType });
    return {
      id: "w1", programmeId: "p", planId: null, planSessionId: null, dayId: "d", title: "Lower B", date: "2026-12-25", week: 1, startedAt: 0,
      plannedSets: 6, view: "focus", focus: { exIdx: 0, setIdx: 0 }, activeSetId: null, rest: null, restFrom: null, seq: 10,
      exercises: [
        { key: "a", exerciseId: "hack-squat", name: "Machine hack squat", isLower: true, restSec: 150, targetReps: "6-10", targetRir: 2, hasHistory: true, sets: [set("a0", "warmup"), set("a1"), set("a2")] },
        { key: "b", exerciseId: "deadlift", name: "Conventional deadlift", isLower: true, restSec: 150, targetReps: "5-8", targetRir: 2, hasHistory: true, sets: [set("b1"), set("b2")] },
      ],
    };
  }

  it("no set running: nothing new, and the count is as before", () => {
    const w = workout();
    expect(upNextRunning(w.exercises[1], w.activeSetId)).toBe(false);
    expect(upNextCounts(w.exercises[1])).toEqual({ done: 0, total: 2 });
  });

  it("a set started there and left: the row says so; the count still counts only ticked sets", () => {
    let w = startSet(workout(), "b1", 1000);
    expect(upNextRunning(w.exercises[1], w.activeSetId)).toBe(true);
    expect(upNextRunning(w.exercises[0], w.activeSetId)).toBe(false);
    expect(upNextCounts(w.exercises[1])).toEqual({ done: 0, total: 2 });
    // Ticked: no longer running.
    w = tickSet(w, "b1", 2000);
    expect(upNextRunning(w.exercises[1], w.activeSetId)).toBe(false);
  });

  it("a warm-up running counts too, though it is not one of the sets counted", () => {
    const w = startSet(workout(), "a0", 1000);
    expect(upNextRunning(w.exercises[0], w.activeSetId)).toBe(true);
    expect(upNextCounts(w.exercises[0])).toEqual({ done: 0, total: 2 });
  });

  it("a screen reader hears it after the row, in words", () => {
    expect(upNextRunningSpoken("1 minute 13 seconds")).toBe("A set is in progress: 1 minute 13 seconds");
  });
});

describe("5. the set row and the note write figures alike, with thousands separators", () => {
  it("the tester's case: 8,000 reps in the row and the note, 10,000 as the ceiling", () => {
    expect(setText({ weightKg: 120, reps: 8000 }, "hack-squat", "Machine hack squat").startsWith("8,000 reps")).toBe(true);
    expect(refusedFigureText("reps", 8000, 8000)).toBe("Kept 8,000 reps.");
    expect(refusedText("max", "reps", 8, 8, SET_MAX_REPS)).toBe("Kept 8 reps. A set holds up to 10,000 reps.");
    expect(setText({ weightKg: 120, reps: SET_MAX_REPS }, "hack-squat", "Machine hack squat").startsWith("10,000 reps")).toBe(true);
  });

  it("the figure in the row is exactly the figure in the note, for kg, lb, reps, seconds and metres", () => {
    const fig = (note) => note.replace(/^(Kept|Saved) /, "").replace(/\.$/, "");
    for (const kg of [1250.5, 500, 132.5, 0.25]) {
      expect(setText({ weightKg: kg, reps: 5 }, "hack-squat", "Machine hack squat")).toBe(`5 reps · ${fig(keptText(kg, "kg"))}`);
    }
    for (const kg of [SET_MAX_KG, 225, 60]) {
      const lb = liftWeightValue(kg, "lb");
      expect(setText({ weightKg: kg, reps: 5 }, "hack-squat", "Machine hack squat", "lb")).toBe(`5 reps · ${fig(keptText(lb, "lb"))}`);
    }
    for (const reps of [2, 999, 1000, 8000, 10000]) {
      expect(setText({ weightKg: 100, reps }, "hack-squat", "Machine hack squat").split(" · ")[0]).toBe(fig(keptText(reps, "reps")));
    }
    for (const sec of [45, 3600]) {
      expect(setText({ weightKg: 0, reps: sec }, "handstand-hold", "Handstand hold")).toBe(fig(keptText(sec, "seconds")));
    }
    for (const m of [800, 1000, 10000]) {
      expect(setText({ weightKg: 0, reps: m }, "row-distance", "")).toBe(fig(keptText(m, "metres")));
    }
  });

  it("weights at the unit's precision, grouped", () => {
    expect(liftFigure(SET_MAX_KG, "lb")).toBe("1,102.3");
    expect(liftFigure(1250.5, "kg")).toBe("1,250.5");
    expect(liftFigure(132.5, "kg")).toBe("132.5");
    expect(liftFigure(52.51, "kg")).toBe("52.51");
  });

  it("other places that write a weight are unchanged unless they ask for it grouped", () => {
    expect(formatTrackedWeight(1250.5, "strength")).toBe("1250.5 kg");
    expect(formatTrackedWeight(1250.5, "strength", false, "kg", true)).toBe("1,250.5 kg");
    expect(formatTrackedWeight(20, "weighted-bodyweight", false, "kg", true)).toBe("+20 kg");
  });
});
