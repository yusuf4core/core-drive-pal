import { describe, expect, it } from "bun:test";
import { restAnnouncement, restClockLabel, restDurationWords, restSnapshot } from "../src/rest-announcements.ts";
import { addWarmupSet, adjustRest, endRestCountdown, skipRest, startSet, startWorkout, tickSet } from "../src/workout-session.ts";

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
    expect(lines).toEqual(["Set 1 done. Rest 1 minute 30 seconds.", "10 seconds."]);
  });

  it("still says 10 seconds when a slow second skips past it, but not at zero", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    expect(spoken([[w0, s(0)], [w1, s(0)], [w1, s(78)], [w1, s(81)]])).toEqual(["Set 1 done. Rest 1 minute 30 seconds.", "10 seconds."]);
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

  it("says the next exercise and set when the rest is over", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const over = endRestCountdown(w1);
    expect(spoken([[w1, s(89)], [over, s(90)], [over, s(91)]])).toEqual([`Rest over. Next: ${w0.exercises[0].name}, set 2.`]);
  });

  it("moves to the next exercise after its last set", () => {
    const w0 = start();
    const w1 = tickSet(tickSet(w0, setId(w0, 0, 0), s(0)), setId(w0, 0, 1), s(100));
    const over = endRestCountdown(w1);
    expect(spoken([[w1, s(189)], [over, s(190)]])).toEqual([`Rest over. Next: ${w0.exercises[1].name}, set 1.`]);
  });

  it("says when no sets are left", () => {
    const w0 = start();
    let w = w0;
    for (const [ex, i] of [[0, 0], [0, 1]]) w = endRestCountdown(tickSet(w, setId(w0, ex, i), s(0)));
    const last = tickSet(w, setId(w0, 1, 0), s(200));
    const over = endRestCountdown(last);
    expect(spoken([[last, s(219)], [over, s(220)]])).toEqual(["Rest over. No sets left."]);
  });

  it("says rest over when -15 s takes the rest to zero", () => {
    const w0 = start();
    const w1 = tickSet(w0, setId(w0, 0, 0), s(0));
    const gone = adjustRest(w1, -15, s(80));
    expect(spoken([[w1, s(79)], [gone, s(80)]])).toEqual([`Rest over. Next: ${w0.exercises[0].name}, set 2.`]);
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
    expect(lines).toEqual(["10 seconds."]);
  });
});
