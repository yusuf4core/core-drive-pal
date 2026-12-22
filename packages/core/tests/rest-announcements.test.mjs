import { describe, expect, it } from "bun:test";
import { ADJUST_SETTLE_MS, focusAfterCue, keepPending, restAnnouncement, restClockLabel, restCue, restDurationWords, restSnapshot, scheduleCue, settleCue } from "../src/rest-announcements.ts";
import { addWarmupSet, adjustRest, endRestCountdown, focusExercise, focusSet, skipRest, startSet, startWorkout, tickSet } from "../src/workout-session.ts";

const T = Date.parse("2026-12-10T18:00:00Z");
const s = (n) => T + n * 1000;

const day = {
  id: "tailored-upper-lower-0", dayLabel: "Thu", title: "Upper A", estMinutes: 58, load: "moderate",
  exercises: [
    { id: "bench-press", name: "Barbell bench press", sets: 2, reps: "6-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] },
    { id: "neutral-pullup", name: "Neutral-grip pull-up", sets: 1, reps: "6-10", targetRpe: 8, restSec: 20, isLower: false, alternatives: [] },
  ],
};
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "cable", "machine", "bodyweight"], week: 2, deloadEvery: 6 };
const start = () => startWorkout({ id: "live-1", programme: { id: "tailored-upper-lower", deloadEvery: 6 }, day, date: "2026-12-10", week: 2, now: T, ctx });
const setId = (w, ex, i) => w.exercises[ex].sets[i].id;

/** Every line spoken over a run of (workout, time) steps, as the logger would take them once a second. */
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

/** One step a second from `from` to `to` seconds, with the same workout. */
const seconds = (w, from, to) => Array.from({ length: to - from + 1 }, (_, i) => [w, s(from + i)]);

describe("rest durations in words", () => {
  it("reads seconds and minutes in words, with plurals, never as a clock", () => {
    expect(restDurationWords(0)).toBe("0 seconds");
    expect(restDurationWords(1)).toBe("1 second");
    expect(restDurationWords(59)).toBe("59 seconds");
    expect(restDurationWords(60)).toBe("1 minute");
    expect(restDurationWords(61)).toBe("1 minute 1 second");
    expect(restDurationWords(90)).toBe("1 minute 30 seconds");
    expect(restDurationWords(600)).toBe("10 minutes");
  });

  it("labels the clock for when the member moves to it", () => {
    expect(restClockLabel(65)).toBe("Rest, 1 minute 5 seconds left");
    expect(restClockLabel(1)).toBe("Rest, 1 second left");
  });
});

describe("what is said about the rest timer", () => {
  it("says the set and the rest when a set is ticked", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(spoken([[w0, s(0)], [w1, s(0)]])).toEqual(["Set 1 done. Rest 1 minute 30 seconds."]);
  });

  it("counts working sets only, and names a warm-up as one", () => {
    const w0 = addWarmupSet(start(), start().exercises[0].key);
    const warm = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(spoken([[w0, s(0)], [warm, s(0)]])).toEqual(["Warm-up set done. Rest 1 minute 30 seconds."]);
    const working = tickSet(warm, setId(warm, 0, 1), s(5));
    expect(spoken([[warm, s(4)], [working, s(5)]])).toEqual(["Set 1 done. Rest 1 minute 30 seconds."]);
  });

  it("says nothing while the rest counts down, except once at 10 seconds", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const lines = spoken([[w0, s(0)], ...seconds(w1, 0, 90)]);
    expect(lines).toEqual(["Set 1 done. Rest 1 minute 30 seconds.", "10 seconds left."]);
  });

  it("still says 10 seconds when a slow second skips past it, but not at zero", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(spoken([[w0, s(0)], [w1, s(0)], [w1, s(78)], [w1, s(81)]])).toEqual(["Set 1 done. Rest 1 minute 30 seconds.", "10 seconds left."]);
    expect(spoken([[w1, s(78)], [w1, s(90)]])).toEqual([]);
  });

  it("has no 10 second cue in a rest under 30 seconds", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 1, 0), s(0));
    expect(spoken([[w0, s(0)], ...seconds(w1, 0, 20)])).toEqual(["Set 1 done. Rest 20 seconds."]);
  });

  it("says the new time after -15 s and +15 s", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const less = adjustRest(w1, -15, s(10));
    const more = adjustRest(less, 15, s(20));
    expect(spoken([[w1, s(9)], [less, s(10)], [less, s(19)], [more, s(20)]])).toEqual(["Rest 1 minute 5 seconds left.", "Rest 1 minute 10 seconds left."]);
  });

  it("says the new time, not 10 seconds, when -15 s lands under 10 seconds", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const less = adjustRest(w1, -15, s(68));
    expect(spoken([[w1, s(67)], [less, s(68)]])).toEqual(["Rest 7 seconds left."]);
  });

  it("says rest skipped on Skip", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const skipped = skipRest(w1, s(30));
    expect(spoken([[w1, s(29)], [skipped, s(30)], [skipped, s(31)]])).toEqual(["Rest skipped."]);
  });

  it("says the next set when the rest is over, without the exercise when it is the same one", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const over = endRestCountdown(w1);
    expect(spoken([[w1, s(89)], [over, s(90)], [over, s(91)]])).toEqual(["Rest over. Next: set 2."]);
  });

  it("moves to the next exercise after its last set", () => {
    const w0 = start();
    const w1 = tickSet(tickSet(w0, setId(w0, 0, 0), s(0)), setId(w0, 0, 1), s(100));
    const over = endRestCountdown(w1);
    expect(spoken([[w1, s(189)], [over, s(190)]])).toEqual([`Rest over. Next: ${w0.exercises[1].name}, set 1.`]);
  });

  it("says all sets done only when every set is done", () => {
    const w0 = start();
    let w = w0;
    for (const [ex, i] of [[0, 0], [0, 1]]) w = endRestCountdown(tickSet(w, setId(w0, ex, i), s(0)));
    const last = tickSet(w, setId(w0, 1, 0), s(200));
    const over = endRestCountdown(last);
    expect(spoken([[last, s(219)], [over, s(220)]])).toEqual(["Rest over. All sets done."]);
  });

  it("says rest over when -15 s takes the rest to zero", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const gone = adjustRest(w1, -15, s(80));
    expect(spoken([[w1, s(79)], [gone, s(80)]])).toEqual(["Rest over. Next: set 2."]);
  });

  it("says nothing on Start set or an untick: the member pressed the button", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const started = startSet(w1, setId(w1, 0, 1), s(30));
    expect(spoken([[w1, s(29)], [started, s(30)]])).toEqual([]);
    const unticked = tickSet(w1, setId(w1, 0, 0), s(30));
    expect(spoken([[w1, s(29)], [unticked, s(30)]])).toEqual([]);
  });

  it("says nothing when the logger opens on a rest already running", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(restAnnouncement(null, restSnapshot(w1, s(40)))).toBeNull();
  });

  it("says nothing with no rest timer at all (auto rest off)", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0), { autoRest: false });
    expect(spoken([[w0, s(0)], ...seconds(w1, 0, 120)])).toEqual([]);
  });

  it("never speaks every second or every minute over a long rest", () => {
    const w0 = start();
    const long = adjustRest(adjustRest(tickSet(w0, setId(w0, 0, 0), s(0)), 15, s(0)), 15, s(0));
    const lines = spoken([[long, s(0)], ...seconds(long, 1, 120)]);
    expect(lines).toEqual(["10 seconds left."]);
  });
});

/** A workout whose first exercise has the given rest, ticked at 0: the rest under test. */
function restOf(sec) {
  const w0 = start();
  const w = { ...w0, exercises: w0.exercises.map((e, i) => (i === 0 ? { ...e, restSec: sec } : e)) };
  return [w, tickSet(w, setId(w, 0, 0), s(0))];
}

describe("the 10 seconds cue, pinned", () => {
  it("is said in a rest of exactly 30 seconds", () => {
    const [w0, w1] = restOf(30);
    expect(spoken([[w0, s(0)], ...seconds(w1, 0, 30)])).toEqual(["Set 1 done. Rest 30 seconds.", "10 seconds left."]);
  });

  it("is not said in a rest of 29 seconds", () => {
    const [w0, w1] = restOf(29);
    expect(spoken([[w0, s(0)], ...seconds(w1, 0, 29)])).toEqual(["Set 1 done. Rest 29 seconds."]);
  });

  it("lands at 10 seconds left, not 11", () => {
    const [, w1] = restOf(90);
    expect(restAnnouncement(restSnapshot(w1, s(78)), restSnapshot(w1, s(79)))).toBeNull(); // 12 to 11 left
    expect(restAnnouncement(restSnapshot(w1, s(79)), restSnapshot(w1, s(80)))).toBe("10 seconds left."); // 11 to 10
    expect(restAnnouncement(restSnapshot(w1, s(80)), restSnapshot(w1, s(81)))).toBeNull(); // 10 to 9
  });
});

describe("what comes next when the rest is over", () => {
  it("is the next set to do, not “all sets done”, when focus sits on a done set", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    // The member opens the set just done to check it.
    const checking = focusSet(w1, setId(w1, 0, 0));
    const over = endRestCountdown(checking);
    expect(spoken([[checking, s(89)], [over, s(90)]])).toEqual(["Rest over. Next: set 2."]);
  });

  it("is the next exercise when focus sits on a fully done exercise", () => {
    const w0 = start();
    const w1 = tickSet(tickSet(w0, setId(w0, 0, 0), s(0)), setId(w0, 0, 1), s(100));
    // Tapping the done exercise falls back to its set 1, which is done.
    const checking = focusExercise(w1, w1.exercises[0].key);
    expect(checking.focus).toEqual({ exIdx: 0, setIdx: 0 });
    const over = endRestCountdown(checking);
    expect(spoken([[checking, s(189)], [over, s(190)]])).toEqual([`Rest over. Next: ${w0.exercises[1].name}, set 1.`]);
  });

  it("names a warm-up next, without the exercise when it is the same one", () => {
    const base = start();
    const w0 = addWarmupSet(base, base.exercises[1].key);
    // Finish exercise 1, then rest before exercise 2’s warm-up.
    const w1 = tickSet(tickSet(w0, setId(w0, 0, 0), s(0)), setId(w0, 0, 1), s(100));
    expect(spoken([[w1, s(189)], [endRestCountdown(w1), s(190)]])).toEqual([`Rest over. Next: ${w0.exercises[1].name}, warm-up set.`]);
    const w2 = addWarmupSet(base, base.exercises[0].key);
    const w3 = tickSet(w2, setId(w2, 0, 0), s(0)); // the first warm-up
    const w4 = addWarmupSet(w3, w3.exercises[0].key); // a second warm-up, now next
    expect(spoken([[w4, s(89)], [endRestCountdown(w4), s(90)]])).toEqual(["Rest over. Next: warm-up set."]);
  });

  it("says nothing when another set is ticked with auto rest off during a rest", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    // Auto rest off: the new tick clears the running rest and moves the rest clock to set 2. Not “Rest over”.
    const w2 = tickSet(w1, setId(w1, 0, 1), s(30), { autoRest: false });
    expect(w2.rest).toBeNull();
    expect(spoken([[w1, s(29)], [w2, s(30)]])).toEqual([]);
  });
});

describe("cues for the app", () => {
  it("carry the next set for focus, only when the rest bar goes", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const start1 = restCue(restSnapshot(w0, s(0)), restSnapshot(w1, s(0)));
    expect(start1.kind).toBe("start");
    const over = restCue(restSnapshot(w1, s(89)), restSnapshot(endRestCountdown(w1), s(90)));
    expect(over).toEqual({ kind: "over", text: "Rest over. Next: set 2.", focusSetId: setId(w0, 0, 1) });
    const skipped = restCue(restSnapshot(w1, s(29)), restSnapshot(skipRest(w1, s(30)), s(30)));
    expect(skipped.focusSetId).toBe(setId(w0, 0, 1));
    const on = { screenReader: true, typing: false };
    expect(focusAfterCue(over, on)).toBe(setId(w0, 0, 1));
    expect(focusAfterCue(skipped, on)).toBe(setId(w0, 0, 1));
    expect(focusAfterCue(start1, on)).toBeNull();
    expect(focusAfterCue(over, { screenReader: false, typing: false })).toBeNull();
    expect(focusAfterCue(over, { screenReader: true, typing: true })).toBeNull();
  });

  it("say only the final time after quick -15 s / +15 s taps", () => {
    const left = (text) => ({ kind: "left", text, focusSetId: null });
    let step = scheduleCue(null, left("Rest 1 minute 45 seconds left."), 0);
    expect(step.say).toBeNull();
    step = scheduleCue(step.pending, left("Rest 2 minutes left."), 300);
    expect(settleCue(step.pending, 600).say).toBeNull();
    step = scheduleCue(step.pending, left("Rest 2 minutes 15 seconds left."), 600);
    expect(settleCue(step.pending, 600 + ADJUST_SETTLE_MS - 1).say).toBeNull();
    const done = settleCue(step.pending, 600 + ADJUST_SETTLE_MS);
    expect(done.say.text).toBe("Rest 2 minutes 15 seconds left.");
    expect(done.pending).toBeNull();
    expect(ADJUST_SETTLE_MS).toBe(700);
  });

  it("say other lines at once, dropping a waiting time that is out of date", () => {
    const waiting = scheduleCue(null, { kind: "left", text: "Rest 5 seconds left.", focusSetId: null }, 0).pending;
    const over = { kind: "over", text: "Rest over. Next: set 2.", focusSetId: "s2" };
    expect(scheduleCue(waiting, over, 100)).toEqual({ say: over, pending: null });
    expect(settleCue(null, 1000)).toEqual({ say: null, pending: null });
  });
  // PR #101 confirmation: +15 s, then Start set or an untick within ADJUST_SETTLE_MS. Neither change has a cue of its
  // own, so the waiting line must go with the rest, never be said after it.
  it("drop a waiting time when the rest goes with no cue of its own (Start set, untick)", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const w2 = adjustRest(w1, 15, s(10));
    const cue = restCue(restSnapshot(w1, s(10)), restSnapshot(w2, s(10)));
    expect(cue.kind).toBe("left");
    const waiting = scheduleCue(null, cue, s(10)).pending;
    expect(keepPending(waiting, restSnapshot(w2, s(10)))).toBe(waiting);

    const started = startSet(w2, setId(w2, 0, 1), s(10.3));
    expect(restCue(restSnapshot(w2, s(10.3)), restSnapshot(started, s(10.3)))).toBeNull();
    expect(keepPending(waiting, restSnapshot(started, s(10.3)))).toBeNull();

    const unticked = tickSet(w2, setId(w2, 0, 0), s(10.3));
    expect(restCue(restSnapshot(w2, s(10.3)), restSnapshot(unticked, s(10.3)))).toBeNull();
    expect(keepPending(waiting, restSnapshot(unticked, s(10.3)))).toBeNull();

    // Nothing waiting stays nothing; a waiting line with the rest still running is kept for settleCue.
    expect(keepPending(null, restSnapshot(w2, s(10.3)))).toBeNull();
    expect(settleCue(keepPending(waiting, restSnapshot(started, s(11))), s(11))).toEqual({ say: null, pending: null });
  });
});
