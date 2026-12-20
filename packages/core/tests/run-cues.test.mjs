import { describe, expect, it } from "bun:test";
import { addFix, startRun } from "../src/gps-run.ts";
import { cuesForKind, cuesToSpeak, newSplits, RUN_CUES_DEFAULT, splitCue, spokenDuration } from "../src/run-cues.ts";

const withSplits = (unit, kind, times) => ({
  ...startRun({ id: "r", kind, unit, now: 0 }),
  splits: times.map((timeSec, i) => ({ n: i + 1, timeSec, paceSec: timeSec })),
});

describe("spoken durations", () => {
  it("reads minutes and seconds in words, with plurals", () => {
    expect(spokenDuration(312)).toBe("5 minutes 12 seconds");
    expect(spokenDuration(61)).toBe("1 minute 1 second");
    expect(spokenDuration(45)).toBe("45 seconds");
    expect(spokenDuration(300)).toBe("5 minutes");
  });

  it("drops seconds past an hour", () => {
    expect(spokenDuration(3725)).toBe("1 hour 2 minutes");
    expect(spokenDuration(7200)).toBe("2 hours");
  });

  it("never says nothing", () => {
    expect(spokenDuration(0)).toBe("0 seconds");
  });
});

describe("split cues", () => {
  it("speaks kilometres for km and miles for miles", () => {
    expect(splitCue({ n: 3, timeSec: 312 }, "km", 940)).toBe("Kilometre 3. Split 5 minutes 12 seconds. Total 15 minutes 40 seconds.");
    expect(splitCue({ n: 1, timeSec: 540 }, "mi", 540)).toBe("Mile 1. Split 9 minutes. Total 9 minutes.");
  });

  it("speaks only the splits that are new, with the running total", () => {
    const before = withSplits("km", "run", [300]);
    const after = withSplits("km", "run", [300, 310, 305]);
    expect(newSplits(before, after).map((s) => s.n)).toEqual([2, 3]);
    expect(cuesToSpeak(before, after, true)).toEqual([
      "Kilometre 2. Split 5 minutes 10 seconds. Total 10 minutes 10 seconds.",
      "Kilometre 3. Split 5 minutes 5 seconds. Total 15 minutes 15 seconds.",
    ]);
  });

  it("says nothing when nothing new was passed", () => {
    const run = withSplits("km", "run", [300]);
    expect(cuesToSpeak(run, run, true)).toEqual([]);
  });

  it("says nothing when the member turned them off", () => {
    expect(RUN_CUES_DEFAULT).toBe(true);
    expect(cuesToSpeak(withSplits("km", "run", []), withSplits("km", "run", [300]), false)).toEqual([]);
  });

  it("covers runs, walks, hikes and rides, not open-water swims", () => {
    for (const kind of ["run", "walk", "hike", "ride"]) expect(cuesForKind(kind)).toBe(true);
    expect(cuesForKind("swim-open")).toBe(false);
    expect(cuesToSpeak(withSplits("km", "swim-open", []), withSplits("km", "swim-open", [900]), true)).toEqual([]);
  });

  it("follows real fixes past a whole kilometre", () => {
    // Due north at 3 m/s: 1 km of latitude is about 0.008993 degrees.
    let run = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    const before = run;
    for (let i = 0; i <= 120; i++) run = addFix(run, { lat: 51.5 + (i * 30) / 111_195, lng: -0.12, t: i * 10_000, accuracy: 5, altitude: null });
    const said = cuesToSpeak(before, run, true);
    expect(said.length).toBe(run.splits.length);
    expect(said.length).toBeGreaterThanOrEqual(3);
    expect(said[0]).toStartWith("Kilometre 1. Split ");
  });
});
