import { describe, expect, test } from "bun:test";
import { bigChange, lighterSession, missedStreak, muscleMapTrim, recentMuscleSets, BUSY_MUSCLE_SETS } from "../src/adaptive-training.ts";
import { prefillSets } from "../src/workout-session.ts";

const TODAY = "2026-12-21"; // a Monday
const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
const bench = (date, kg, reps, n = 3) => ({
  id: `w-${date}`, date, week: 1, programmeId: "p", dayId: "d1", title: "Upper", durationMin: 50, volumeKg: 0, prs: [],
  finishedAt: Date.parse(`${date}T18:00:00Z`),
  exercises: [{ exerciseId: "bench-press", name: "Bench press", isLower: false, sets: Array.from({ length: n }, () => ({ weightKg: kg, reps, rpe: 8, done: true, setType: "working" })) }],
});
const template = { id: "bench-press", name: "Bench press", sets: 3, reps: "8-10", targetRpe: 8, isLower: false };
const ctx = (history, o = {}) => ({ history, feedback: [], age: 30, equipment: ["barbell"], week: 1, deloadEvery: 0, ...o });
const fb = (date, feeling) => ({ id: date, workoutId: date, dayId: "d1", date, feeling });

describe("loads follow logged results", () => {
  test("targets hit with reps to spare: load goes up", () => {
    const p = prefillSets(template, ctx([bench(back(3), 60, 10)]));
    expect(p.sets.map((s) => s.weightKg)).toEqual([62.5, 62.5, 62.5]);
  });

  test("missed once: same weight, aim for the bottom of the range", () => {
    const p = prefillSets(template, ctx([bench(back(3), 60, 6)]));
    expect(p.sets.map((s) => s.weightKg)).toEqual([60, 60, 60]);
    expect(p.sets.every((s) => s.reps === 8)).toBe(true);
    expect(p.suggestion).toMatch(/Same weight/);
  });

  test("missed twice running: a step lighter, and it says why", () => {
    const p = prefillSets(template, ctx([bench(back(3), 60, 6), bench(back(7), 60, 7)]));
    expect(p.sets.every((s) => s.weightKg < 60)).toBe(true);
    expect(p.suggestion).toMatch(/last 2 sessions missed 8 reps/);
  });

  test("the streak ends at the first session that was not missed", () => {
    const h = [bench(back(3), 60, 6), bench(back(7), 60, 9), bench(back(10), 60, 5)];
    expect(missedStreak(h, "bench-press", 8)).toBe(1);
  });
});

describe("lighter sessions", () => {
  test("2 hard weeks running give a lighter week", () => {
    const feedback = [back(3), back(5), back(9), back(12)].map((d) => fb(d, "hard"));
    const l = lighterSession({ today: TODAY, feedback, recovery: [], history: [] });
    expect(l).toMatchObject({ kind: "week" });
    expect(l.reason).toMatch(/last 2 weeks felt hard/);
    // One hard week is not enough.
    expect(lighterSession({ today: TODAY, feedback: feedback.slice(0, 2), recovery: [], history: [] })).toBeNull();
  });

  test("low Recovery makes today lighter", () => {
    const l = lighterSession({ today: TODAY, feedback: [], recovery: [{ date: TODAY, pct: 30 }], history: [] });
    expect(l.reason).toBe("Lighter today because your Recovery is low.");
    expect(lighterSession({ today: TODAY, feedback: [], recovery: [{ date: TODAY, pct: 70 }], history: [] })).toBeNull();
  });

  test("the first session after a break is lighter", () => {
    expect(lighterSession({ today: TODAY, feedback: [], recovery: [], history: [bench(back(12), 60, 10)] })).toMatchObject({ kind: "today" });
    expect(lighterSession({ today: TODAY, feedback: [], recovery: [], history: [bench(back(4), 60, 10)] })).toBeNull();
  });

  test("a lighter session takes weights down, and a planned deload wins", () => {
    const lighter = { kind: "today", share: 0.9, reason: "Lighter today because your Recovery is low." };
    const p = prefillSets(template, ctx([bench(back(3), 60, 9)], { lighter }));
    expect(p.sets[0].weightKg).toBe(55);
    expect(p.suggestion).toBe(lighter.reason);
    const deload = prefillSets(template, ctx([bench(back(3), 60, 9)], { lighter, week: 4, deloadEvery: 4 }));
    expect(deload.suggestion).toMatch(/Deload/);
  });
});

describe("the muscle map", () => {
  test("a busy muscle does one set fewer, never under 2", () => {
    const recent = recentMuscleSets([bench(back(1), 60, 10, 10)], TODAY);
    expect(recent.get("chest")).toBe(10);
    expect(muscleMapTrim("bench-press", 3, recent)).toMatchObject({ sets: 2 });
    expect(muscleMapTrim("bench-press", 2, recent)).toBeNull();
    expect(muscleMapTrim("back-squat", 3, recent)).toBeNull();
    const p = prefillSets(template, ctx([bench(back(1), 60, 10, BUSY_MUSCLE_SETS)], { recentMuscles: recent }));
    expect(p.sets).toHaveLength(2);
  });

  test("sets older than 2 days do not count", () => {
    expect(recentMuscleSets([bench(back(3), 60, 10, 12)], TODAY).get("chest")).toBeUndefined();
  });
});

describe("big changes need a tap", () => {
  const weeks = (perWeek) => [1, 2, 3].flatMap((w) => Array.from({ length: perWeek }, (_, i) => bench(back(7 * w - i), 60, 10)));

  test("3 short weeks suggest fewer days, with the reason", () => {
    const c = bigChange({ today: TODAY, planDays: 5, history: weeks(3) });
    expect(c).toEqual({ kind: "fewer-days", from: 5, to: 3, reason: expect.stringMatching(/3 days a week for 3 weeks, not 5/) });
  });

  test("no suggestion when the weeks were full, under 3 days, or after Not now this week", () => {
    expect(bigChange({ today: TODAY, planDays: 3, history: weeks(3) })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 2, history: [] })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(3), dismissed: [TODAY] })).toBeNull();
  });
});
