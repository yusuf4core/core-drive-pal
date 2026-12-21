import { describe, expect, it } from "bun:test";
import { addFix, pauseRun, startRun } from "../src/gps-run.ts";
import { clock, nextSetLine, OUTSIDE_LINKS, restOutside, runOutside, runOutsideChanged } from "../src/outside-app.ts";

const set = (id, setType = "working", done = false) => ({ id, setType, done, reps: 8, weightKg: 60 });
const workout = (focus, rest = { afterSetId: "a1", startedAt: 1000, endsAt: 91_000, totalSec: 90 }) => ({
  title: "Upper A",
  rest,
  focus,
  exercises: [
    { name: "Bench press", sets: [set("w", "warmup", true), set("a1", "working", true), set("a2"), set("a3")] },
    { name: "Row", sets: [set("b1"), set("b2")] },
  ],
});

describe("rest outside the app", () => {
  it("shows the countdown's end and the next working set, counted without warm-ups", () => {
    const r = restOutside(workout({ exIdx: 0, setIdx: 2 }));
    expect(r).toEqual({ title: "Upper A", label: "Rest", next: "Next: Bench press, set 2 of 3", startedAt: 1000, endsAt: 91_000, url: OUTSIDE_LINKS.rest });
  });

  it("names a warm-up set as one", () => {
    const w = workout({ exIdx: 0, setIdx: 0 });
    w.exercises[0].sets[0].done = false;
    expect(nextSetLine(w)).toBe("Next: Bench press, warm-up set");
  });

  it("moves on to the next exercise", () => {
    expect(nextSetLine(workout({ exIdx: 1, setIdx: 0 }))).toBe("Next: Row, set 1 of 2");
  });

  it("has no next line when the focused set is already done", () => {
    expect(nextSetLine(workout({ exIdx: 0, setIdx: 1 }))).toBeNull();
  });

  it("is nothing without a rest running", () => {
    expect(restOutside(workout({ exIdx: 0, setIdx: 2 }, null))).toBeNull();
  });

  it("never carries weights or reps", () => {
    const text = JSON.stringify(restOutside(workout({ exIdx: 0, setIdx: 2 })));
    expect(text).not.toContain("60");
    expect(text).not.toMatch(/kg|lb|reps/);
  });
});

const fix = (t, metresNorth) => ({ lat: 51.5 + metresNorth / 111_195, lng: -0.12, t, accuracy: 5, altitude: null });

describe("a run outside the app", () => {
  it("starts with the distance alone, before there is a pace", () => {
    const o = runOutside(startRun({ id: "r", kind: "run", unit: "km", now: 0 }), 0);
    expect(o).toMatchObject({ title: "Run", running: true, movingMs: 0, time: "0:00", line: "0.00 km", status: null, url: OUTSIDE_LINKS.run });
  });

  it("shows time, distance and average pace", () => {
    let r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    for (let i = 1; i <= 100; i++) r = addFix(r, fix(i * 3000, i * 10));
    const o = runOutside(r, 300_000);
    expect(o.running).toBe(true);
    expect(o.time).toBe("5:00");
    expect(o.distance).toBe("0.99");
    expect(o.line).toBe(`0.99 km · ${o.pace} /km`);
    expect(o.pace).toMatch(/^\d+:\d\d$/);
  });

  it("stands the clock still and says so when paused", () => {
    const r = pauseRun(startRun({ id: "r", kind: "walk", unit: "mi", now: 0 }), 65_000);
    const o = runOutside(r, 200_000);
    expect(o).toMatchObject({ title: "Walk", running: false, movingMs: 65_000, time: "1:05", status: "Paused", line: "0.00 mi" });
  });

  it("posts again only when what it shows changes", () => {
    const r = startRun({ id: "r", kind: "run", unit: "km", now: 0 });
    const a = runOutside(r, 1000);
    expect(runOutsideChanged(null, a)).toBe(true);
    expect(runOutsideChanged(a, runOutside(r, 50_000))).toBe(false);
    expect(runOutsideChanged(a, runOutside(pauseRun(r, 2000), 3000))).toBe(true);
  });
});

describe("clock", () => {
  it("reads minutes, or hours past an hour", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(245)).toBe("4:05");
    expect(clock(3729)).toBe("1:02:09");
    expect(clock(-5)).toBe("0:00");
  });
});
