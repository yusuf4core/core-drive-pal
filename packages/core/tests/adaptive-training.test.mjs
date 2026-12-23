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
    expect(p.suggestion).toBe("Same weight: last time some sets were under 8 reps. Aim for 8 on every set.");
  });

  test("missed twice running: a step lighter, and it says why", () => {
    const p = prefillSets(template, ctx([bench(back(3), 60, 6), bench(back(7), 60, 7)]));
    expect(p.sets.every((s) => s.weightKg < 60)).toBe(true);
    expect(p.suggestion).toBe("A little lighter: in your last 2 sessions some sets were under 8 reps. Build back up from here.");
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
    expect(l.reason).toBe("Lighter today: your Recovery score is low, so take it easier.");
    expect(lighterSession({ today: TODAY, feedback: [], recovery: [{ date: TODAY, pct: 70 }], history: [] })).toBeNull();
  });

  test("the first session after a break is lighter", () => {
    expect(lighterSession({ today: TODAY, feedback: [], recovery: [], history: [bench(back(12), 60, 10)] })).toMatchObject({ kind: "today", reason: "Welcome back. It’s been 12 days, so today’s weights are a little lighter." });
    expect(lighterSession({ today: TODAY, feedback: [], recovery: [], history: [bench(back(4), 60, 10)] })).toBeNull();
  });

  test("a lighter session takes weights down, and a planned deload wins", () => {
    const lighter = { kind: "today", share: 0.9, reason: "Lighter today: your Recovery score is low, so take it easier." };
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
  // The plan was made well before the 3 weeks looked at (Monday 30 November to Sunday 20 December).
  const since = back(60);

  test("3 short weeks suggest fewer days, with the reason", () => {
    const c = bigChange({ today: TODAY, planDays: 5, history: weeks(3), since });
    expect(c).toEqual({ kind: "fewer-days", from: 5, to: 3, reason: "Your plan has 5 days a week. Over the last 3 weeks you’ve trained about 3 days a week. A 3-day plan may fit your weeks better." });
  });

  test("no suggestion when the weeks were full, under 3 days, or after Not now this week", () => {
    expect(bigChange({ today: TODAY, planDays: 3, history: weeks(3), since })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 2, history: [], since })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(3), since, dismissed: [TODAY] })).toBeNull();
  });

  test("a member who joined today is never told they under-trained", () => {
    expect(bigChange({ today: TODAY, planDays: 3, history: [], since: TODAY })).toBeNull();
    // Still nothing after their first workout, on the same day or later that week.
    expect(bigChange({ today: TODAY, planDays: 3, history: [bench(TODAY, 20, 15, 1)], since: TODAY })).toBeNull();
    expect(bigChange({ today: back(-3), planDays: 3, history: [bench(TODAY, 20, 15, 1)], since: TODAY })).toBeNull();
    // Even with workouts brought in from a health app for the weeks before they joined.
    expect(bigChange({ today: TODAY, planDays: 3, history: weeks(1), since: TODAY })).toBeNull();
  });

  test("no suggestion when the plan began part way through the 3 weeks", () => {
    // Made on the Tuesday of the oldest week, or in the middle week: those weeks were not all theirs to train.
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(1), since: back(20) })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(1), since: back(10) })).toBeNull();
  });

  test("exactly 3 full weeks on the plan is enough", () => {
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(3), since: back(21) })?.to).toBe(3);
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(3), since: back(22) })?.to).toBe(3);
  });

  test("no suggestion when the plan’s start is not known or cannot be read", () => {
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(1), since: null })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(1), since: "" })).toBeNull();
    expect(bigChange({ today: TODAY, planDays: 5, history: weeks(1), since: "not a date" })).toBeNull();
  });

  test("no suggestion when nothing was logged at all", () => {
    expect(bigChange({ today: TODAY, planDays: 3, history: [], since })).toBeNull();
  });

  test("the words never state a number the member did not do", () => {
    // 0, 1 and 0 sessions: lifted to a 2-day plan, but not called “about 2 days”.
    const sparse = [bench(back(10), 60, 10)];
    const c = bigChange({ today: TODAY, planDays: 3, history: sparse, since });
    expect(c?.to).toBe(2);
    expect(c?.reason).not.toMatch(/about 2/);
    expect(c?.reason).toBe("Over the last 3 weeks, 3 days a week has been hard to fit in. A 2-day plan may be easier to keep to.");
    // 2, 2 and 2: “about 2” is true.
    expect(bigChange({ today: TODAY, planDays: 4, history: weeks(2), since })?.reason).toBe("Your plan has 4 days a week. Over the last 3 weeks you’ve trained about 2 days a week. A 2-day plan may fit your weeks better.");
    // 1, 1 and 1 on a 4-day plan: a 2-day suggestion in the “fewer than” words.
    expect(bigChange({ today: TODAY, planDays: 4, history: weeks(1), since })?.reason).toMatch(/4 days a week has been hard to fit in\. A 2-day plan/);
  });
});
