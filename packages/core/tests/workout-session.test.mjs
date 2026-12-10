import { describe, expect, it } from "bun:test";
import { exerciseById } from "../src/exercises.ts";
import {
  AUTO_FINISH_AFTER_MS, activeSetElapsedSec, addExercise, addSet, addWarmupSet, adjustRest, finishLiveWorkout, findSet, focused, formatClock,
  isIdle, lastWorkingSets, liveEntry, prefillSets, removeExercise, removeSet, repRange, restElapsedSec, restRemainingSec, restText, sessionDetail,
  setInputLabels, setNote, setText, skipRest, endRestCountdown, startSet, startWorkout, swapAlternatives, swapExercise, tickSet, timingSummary, toggleWarmup,
  updateSet, workoutPrs,
} from "../src/workout-session.ts";

const T = Date.parse("2026-12-10T18:00:00Z");
const s = (n) => T + n * 1000;

const day = {
  id: "tailored-upper-lower-0", dayLabel: "Thu", title: "Upper A", estMinutes: 58, load: "moderate",
  exercises: [
    { id: "bench-press", name: "Barbell Bench Press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] },
    { id: "neutral-pullup", name: "Neutral-Grip Pull-up", sets: 2, reps: "6-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] },
  ],
};
const programme = { id: "tailored-upper-lower", deloadEvery: 6 };
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });
const past = (date, exercises, extra = {}) => ({ id: `w-${date}`, date, week: 1, programmeId: programme.id, dayId: day.id, title: "Upper A", durationMin: 55, volumeKg: 0, prs: [], exercises, ...extra });
const ctx = (over = {}) => ({ history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "cable", "machine", "bodyweight"], week: 2, deloadEvery: 6, ...over });
const start = (over = {}) => startWorkout({ id: "live-1", programme, day, date: "2026-12-10", week: 2, now: T, ctx: ctx(over) });
const setId = (w, ex, i) => w.exercises[ex].sets[i].id;

describe("prefill and progression", () => {
  it("reads rep ranges", () => {
    expect(repRange("6-10")).toEqual([6, 10]);
    expect(repRange("8")).toEqual([8, 8]);
    expect(repRange("30")).toEqual([30, 30]);
  });

  it("starts a first-timer at a starting weight and the bottom of the range", () => {
    const p = prefillSets(day.exercises[0], ctx());
    expect(p).toMatchObject({ hasHistory: false, suggestion: null });
    expect(p.sets).toEqual([{ weightKg: 20, reps: 6 }, { weightKg: 20, reps: 6 }, { weightKg: 20, reps: 6 }]);
  });

  it("adds a rep a set until the top of the range, then adds the smallest load", () => {
    const history = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(80, 8), set(80, 7), set(80, 6)] }])];
    const reps = prefillSets(day.exercises[0], ctx({ history }));
    expect(reps.sets).toEqual([{ weightKg: 80, reps: 9 }, { weightKg: 80, reps: 8 }, { weightKg: 80, reps: 7 }]);
    expect(reps.suggestion).toBe("Same weight. One more rep a set, up to 10.");
    const top = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(80, 10), set(80, 10), set(80, 10)] }])];
    const load = prefillSets(day.exercises[0], ctx({ history: top }));
    expect(load.sets).toEqual([{ weightKg: 82.5, reps: 6 }, { weightKg: 82.5, reps: 6 }, { weightKg: 82.5, reps: 6 }]);
    expect(load.suggestion).toBe("Up 2.5 kg after 10 reps on every set.");
  });

  it("ignores warm-ups and reads the most recent workout", () => {
    const history = [
      past("2026-11-26", [{ exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(70, 8)] }]),
      past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(40, 12, { setType: "warmup" }), set(80, 8)] }]),
    ];
    expect(lastWorkingSets(history, "bench-press")).toEqual([set(80, 8)]);
  });

  it("moves with session feedback and lightens a deload week", () => {
    const history = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(80, 8), set(80, 8), set(80, 8)] }])];
    const hard = prefillSets(day.exercises[0], ctx({ history, feedback: [{ id: "f", workoutId: "w", dayId: day.id, date: "2026-12-03", feeling: "hard" }] }));
    expect(hard.sets[0]).toEqual({ weightKg: 77.5, reps: 9 });
    expect(hard.suggestion).toBe("Down 2.5 kg after last session felt hard.");
    const deload = prefillSets(day.exercises[0], ctx({ history, week: 6 }));
    expect(deload.sets[0]).toEqual({ weightKg: 60, reps: 9 });
    expect(deload.suggestion).toBe("Deload week: about 25% lighter, same reps.");
  });

  it("progresses bodyweight work in reps and gives assisted work less help", () => {
    const pullups = [past("2026-12-03", [{ exerciseId: "neutral-pullup", name: "Neutral-Grip Pull-up", isLower: false, sets: [set(0, 10), set(0, 10)] }])];
    expect(prefillSets(day.exercises[1], ctx({ history: pullups })).sets).toEqual([{ weightKg: 0, reps: 11 }, { weightKg: 0, reps: 11 }]);
    const assisted = { id: "assisted-pullup", name: "Machine Assisted Pull-up", sets: 2, reps: "6-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] };
    const help = [past("2026-12-03", [{ exerciseId: "assisted-pullup", name: "Machine Assisted Pull-up", isLower: false, sets: [set(30, 10), set(30, 10)] }])];
    const p = prefillSets(assisted, ctx({ history: help }));
    expect(p.sets[0]).toEqual({ weightKg: 27.5, reps: 6 });
    expect(p.suggestion).toBe("Less help: 2.5 kg off after 10 reps on every set.");
  });

  it("labels bodyweight, weighted and assisted sets", () => {
    expect(setInputLabels("bench-press", "Barbell Bench Press")).toEqual({ weight: "kg", reps: "Reps", bodyweight: null });
    expect(setInputLabels("neutral-pullup", "Neutral-Grip Pull-up")).toEqual({ weight: null, reps: "Reps", bodyweight: "Bodyweight" });
    expect(setInputLabels("assisted-pullup", "Machine Assisted Pull-up").weight).toBe("Assist kg");
    expect(setInputLabels("weighted-push-up", "Weighted Push-up").weight).toBe("+kg");
    expect(setText({ weightKg: 0, reps: 12 }, "neutral-pullup", "Neutral-Grip Pull-up")).toBe("12 reps · bodyweight");
    expect(setText({ weightKg: 25, reps: 8 }, "assisted-pullup", "Machine Assisted Pull-up")).toBe("8 reps · 25 kg assistance");
  });

  it("describes a session with sets, reps, rest, target RIR and time", () => {
    const d = sessionDetail(day, ctx());
    expect(d).toMatchObject({ title: "Upper A", estMinutes: 58, totalSets: 5 });
    expect(d.exercises[0]).toMatchObject({ name: "Barbell Bench Press", sets: 3, reps: "6-10", restSec: 150, targetRir: 2 });
    expect(restText(150)).toBe("150 s rest");
    expect(restText(120)).toBe("2 min rest");
  });
});

describe("Start set and rest timing", () => {
  it("starts with every set open, focused on the first", () => {
    const w = start();
    expect(w.exercises.map((e) => e.sets.length)).toEqual([3, 2]);
    expect(focused(w).set?.id).toBe(setId(w, 0, 0));
    expect(w.exercises[0]).toMatchObject({ restSec: 150, targetRir: 2, targetReps: "6-10" });
  });

  it("ticking ends the set and starts the rest timer with the exercise's rest", () => {
    let w = start();
    w = startSet(w, setId(w, 0, 0), s(10));
    expect(activeSetElapsedSec(w, s(40))).toBe(30);
    w = tickSet(w, setId(w, 0, 0), s(50));
    const first = w.exercises[0].sets[0];
    expect(first).toMatchObject({ done: true, startedAt: s(10), completedAt: s(50) });
    expect(first.restSeconds).toBeUndefined();
    expect(restRemainingSec(w, s(50))).toBe(150);
    expect(focused(w).set?.id).toBe(setId(w, 0, 1));
  });

  it("Start set ends the rest and records it from the tick", () => {
    let w = start();
    w = tickSet(startSet(w, setId(w, 0, 0), s(0)), setId(w, 0, 0), s(40));
    w = startSet(w, setId(w, 0, 1), s(160));
    expect(w.rest).toBeNull();
    expect(w.exercises[0].sets[1]).toMatchObject({ startedAt: s(160), restSeconds: 120 });
    w = tickSet(w, setId(w, 0, 1), s(200));
    expect(w.exercises[0].sets[1]).toMatchObject({ startedAt: s(160), completedAt: s(200), restSeconds: 120 });
  });

  it("a set ticked without Start set has no duration and no counted rest", () => {
    let w = start();
    w = tickSet(w, setId(w, 0, 0), s(40));
    w = tickSet(w, setId(w, 0, 1), s(200));
    const second = w.exercises[0].sets[1];
    expect(second.completedAt).toBe(s(200));
    expect(second.startedAt).toBeUndefined();
    expect(second.restSeconds).toBeUndefined();
    // The rest timer restarts from the latest tick.
    expect(w.rest).toMatchObject({ afterSetId: setId(w, 0, 1), startedAt: s(200) });
  });

  it("Skip records the rest up to the moment it is tapped", () => {
    let w = start();
    w = tickSet(w, setId(w, 0, 0), s(0));
    w = skipRest(w, s(40));
    expect(restRemainingSec(w, s(41))).toBe(0);
    expect(restElapsedSec(w, s(95))).toBe(40);
    // A second Skip does not move the end.
    w = skipRest(w, s(60));
    w = startSet(w, setId(w, 0, 1), s(95));
    expect(w.exercises[0].sets[1].restSeconds).toBe(40);
  });

  it("rest still counts to Start set after the countdown ends on its own", () => {
    let w = start();
    w = tickSet(w, setId(w, 0, 0), s(0));
    w = endRestCountdown(w);
    expect(w.rest).toBeNull();
    expect(restElapsedSec(w, s(200))).toBe(200);
    w = startSet(w, setId(w, 0, 1), s(200));
    expect(w.exercises[0].sets[1].restSeconds).toBe(200);
  });

  it("a new tick after Skip measures rest afresh", () => {
    let w = start();
    w = skipRest(tickSet(w, setId(w, 0, 0), s(0)), s(10));
    w = tickSet(w, setId(w, 0, 1), s(100));
    expect(w.restFrom).toEqual({ setId: setId(w, 0, 1), at: s(100) });
  });

  it("-15 s / +15 s changes the timer and the exercise's rest", () => {
    let w = tickSet(start(), "s2", s(0));
    w = adjustRest(w, 15, s(10));
    expect(restRemainingSec(w, s(10))).toBe(155);
    expect(w.exercises[0].restSec).toBe(165);
    w = adjustRest(adjustRest(w, -15, s(10)), -15, s(10));
    expect(w.exercises[0].restSec).toBe(135);
    expect(adjustRest(w, -600, s(10)).rest).toBeNull();
  });

  it("unticking clears the set's timing and its rest", () => {
    let w = start();
    w = tickSet(startSet(w, setId(w, 0, 0), s(0)), setId(w, 0, 0), s(30));
    w = tickSet(w, setId(w, 0, 0), s(35));
    expect(w.exercises[0].sets[0]).toMatchObject({ done: false });
    expect(w.exercises[0].sets[0].startedAt).toBeUndefined();
    expect(w.rest).toBeNull();
    expect(w.restFrom).toBeNull();
  });

  it("starting another set moves the timing to it", () => {
    let w = start();
    w = startSet(w, setId(w, 0, 0), s(0));
    w = startSet(w, setId(w, 1, 0), s(20));
    expect(w.exercises[0].sets[0].startedAt).toBeUndefined();
    expect(w.activeSetId).toBe(setId(w, 1, 0));
  });

  it("formats clocks", () => {
    expect(formatClock(95)).toBe("01:35");
    expect(formatClock(3725)).toBe("1:02:05");
  });
});

describe("editing a live workout", () => {
  it("adds, removes and marks sets, and keeps notes", () => {
    let w = start();
    w = addSet(w, w.exercises[0].key);
    expect(w.exercises[0].sets.length).toBe(4);
    w = addWarmupSet(w, w.exercises[0].key);
    expect(w.exercises[0].sets[0]).toMatchObject({ setType: "warmup", weightKg: 10, reps: 8 });
    w = toggleWarmup(w, setId(w, 0, 1));
    expect(w.exercises[0].sets[1].setType).toBe("warmup");
    w = removeSet(w, setId(w, 0, 4));
    expect(w.exercises[0].sets.length).toBe(4);
    w = setNote(w, w.exercises[0].key, "Elbows in");
    expect(w.exercises[0].note).toBe("Elbows in");
    expect(setNote(w, w.exercises[0].key, "  ").exercises[0].note).toBeUndefined();
    w = updateSet(w, setId(w, 0, 2), { weightKg: 62.5, reps: -3 });
    expect(w.exercises[0].sets[2]).toMatchObject({ weightKg: 62.5, reps: 0 });
  });

  it("removing what the timer points at clears the timer", () => {
    let w = tickSet(start(), "s2", s(0));
    w = removeSet(w, "s2");
    expect(w.rest).toBeNull();
    w = removeExercise(w, w.exercises[0].key);
    expect(w.exercises.length).toBe(1);
    expect(focused(w).exercise?.name).toBe("Neutral-Grip Pull-up");
  });

  it("swaps for the same muscles and equipment, keeping logged sets", () => {
    const alts = swapAlternatives("bench-press", ["dumbbell"]);
    expect(alts.length).toBeGreaterThan(1);
    expect(alts.every((e) => e.primaryMuscles.includes("chest"))).toBe(true);
    expect(alts.every((e) => ["barbell", "dumbbell"].includes(e.equipment))).toBe(true);
    expect(alts[0].equipment).toBe("barbell");
    let w = start();
    const db = exerciseById("db-bench-press");
    const swapped = swapExercise(w, w.exercises[0].key, db, []);
    expect(swapped.exercises[0]).toMatchObject({ exerciseId: "db-bench-press", restSec: 150, hasHistory: false });
    expect(swapped.exercises[0].sets.every((x) => x.weightKg === 6)).toBe(true);
    w = tickSet(w, setId(w, 0, 0), s(10));
    const split = swapExercise(w, w.exercises[0].key, db, []);
    expect(split.exercises.map((e) => [e.name, e.sets.length])).toEqual([["Barbell Bench Press", 1], ["Dumbbell Bench Press", 2], ["Neutral-Grip Pull-up", 2]]);
  });

  it("adds an exercise from the library with history", () => {
    const history = [past("2026-12-03", [{ exerciseId: "lat-pulldown", name: "Lat Pulldown", isLower: false, sets: [set(55, 9)] }])];
    const w = addExercise(start(), exerciseById("lat-pulldown"), ctx({ history }));
    expect(w.exercises.at(-1)).toMatchObject({ name: "Lat Pulldown", hasHistory: true, restSec: 90 });
    expect(w.exercises.at(-1).sets[0]).toMatchObject({ weightKg: 55, reps: 10 });
    expect(focused(w).exercise?.name).toBe("Lat Pulldown");
  });
});

describe("finishing", () => {
  const history = [past("2026-12-03", [
    { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(80, 8), set(100, 1, { setType: "warmup" })] },
    { exerciseId: "neutral-pullup", name: "Neutral-Grip Pull-up", isLower: false, sets: [set(0, 9)] },
  ])];

  it("counts PRs against the member's own history, never warm-ups or first attempts", () => {
    const today = [
      { exerciseId: "bench-press", name: "Barbell Bench Press", isLower: false, sets: [set(82.5, 8), set(120, 1, { setType: "warmup" })] },
      { exerciseId: "neutral-pullup", name: "Neutral-Grip Pull-up", isLower: false, sets: [set(0, 10)] },
      { exerciseId: "lat-pulldown", name: "Lat Pulldown", isLower: false, sets: [set(60, 10)] },
    ];
    expect(workoutPrs(today, history, 30)).toEqual(["Barbell Bench Press 82.5 kg × 8", "Neutral-Grip Pull-up 10 reps"]);
    expect(workoutPrs(today, history, 16)).toEqual(["Neutral-Grip Pull-up 10 reps"]);
    expect(workoutPrs(today, [], 30)).toEqual([]);
  });

  it("summarises duration, sets, volume and PRs, leaving warm-ups out", () => {
    let w = start({ history });
    w = addWarmupSet(w, w.exercises[0].key);
    w = updateSet(w, setId(w, 0, 0), { weightKg: 40, reps: 10 });
    w = tickSet(w, setId(w, 0, 0), s(60));
    w = updateSet(w, setId(w, 0, 1), { weightKg: 82.5, reps: 8 });
    w = tickSet(startSet(w, setId(w, 0, 1), s(150)), setId(w, 0, 1), s(190));
    w = tickSet(w, setId(w, 1, 0), s(400));
    const { entry, summary } = finishLiveWorkout(w, { history, age: 30, now: T + 41 * 60_000 });
    expect(summary).toMatchObject({ durationMin: 41, sets: 2, warmups: 1, volumeKg: 660, prs: ["Barbell Bench Press 82.5 kg × 8", "Neutral-Grip Pull-up 10 reps"], autoFinished: false });
    expect(entry.exercises.map((e) => e.sets.length)).toEqual([2, 1]);
    expect(entry).toMatchObject({ id: "live-1", startedAt: T, finishedAt: T + 41 * 60_000, volumeKg: 660 });
    expect(timingSummary(entry)).toEqual({ timedSets: 1, setSec: 40, restSec: 90 });
  });

  it("asks to finish after 30 minutes without a set, ending at the last set", () => {
    let w = tickSet(start(), "s2", s(300));
    expect(isIdle(w, s(300) + AUTO_FINISH_AFTER_MS - 1)).toBe(false);
    expect(isIdle(w, s(300) + AUTO_FINISH_AFTER_MS)).toBe(true);
    const { entry, summary } = finishLiveWorkout(w, { history: [], age: 30, now: s(300) + 2 * AUTO_FINISH_AFTER_MS, auto: true });
    expect(summary).toMatchObject({ endedAt: s(300), autoFinished: true, durationMin: 5 });
    expect(entry).toMatchObject({ autoFinished: true, finishedAt: s(300) });
  });

  it("saves only done sets while live", () => {
    const w = tickSet(start(), "s2", s(30));
    const entry = liveEntry(w);
    expect(entry.exercises.length).toBe(1);
    expect(entry.exercises[0].sets).toEqual([{ weightKg: 20, reps: 6, rpe: 8, done: true, setType: "working", completedAt: s(30) }]);
    expect(findSet(w, "s2")?.set.done).toBe(true);
  });
});
