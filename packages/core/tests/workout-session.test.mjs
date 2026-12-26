import { describe, expect, it } from "bun:test";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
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
    { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] },
    { id: "neutral-pullup", name: "Neutral-grip pull-up", sets: 2, reps: "6-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] },
  ],
};
const programme = { id: "tailored-upper-lower", deloadEvery: 6 };
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });
const past = (date, exercises, extra = {}) => ({ id: `w-${date}`, date, week: 1, programmeId: programme.id, dayId: day.id, title: "Upper A", durationMin: 55, volumeKg: 0, prs: [], exercises, ...extra });
const ctx = (over = {}) => ({ history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "cable", "machine", "bodyweight"], week: 2, deloadEvery: 6, ...over });
const start = (over = {}) => startWorkout({ id: "live-1", programme, day, date: "2026-12-10", week: 2, now: T, ctx: ctx(over) });
const setId = (w, ex, i) => w.exercises[ex].sets[i].id;

describe("the first-time tip matches the target", () => {
  it("is the target reps plus reps in reserve", async () => {
    const { firstTimeReps, firstTimeText } = await import("../src/lift-estimates.ts");
    expect(firstTimeText(6, 2)).toBe("First time? Pick a weight you could lift about 8 times.");
    expect(firstTimeReps(10, 1)).toBe(11);
    expect(firstTimeReps(5, 0)).toBe(5);
    expect(firstTimeReps(8, null)).toBe(10);
  });
  it("a planned 6 reps at 2 RIR says about 8 times, and 12 reps at 1 RIR says about 13", () => {
    const six = { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] };
    expect(prefillSets(six, ctx()).suggestion).toBe("First time? Pick a weight you could lift about 8 times.");
    const twelve = { id: "leg-extension", name: "Leg Extension", sets: 3, reps: "12-15", targetRpe: 9, restSec: 60, isLower: false, alternatives: [] };
    const p = prefillSets(twelve, ctx());
    expect(p.pickWeight).toBe(true);
    expect(p.suggestion).toBe("First time? Pick a weight you could lift about 13 times.");
  });
});

describe("prefill and progression", () => {
  it("reads rep ranges", () => {
    expect(repRange("6-10")).toEqual([6, 10]);
    expect(repRange("8")).toEqual([8, 8]);
    expect(repRange("30")).toEqual([30, 30]);
  });

  it("never invents a first weight: a first-timer with no related lift picks one", () => {
    const p = prefillSets(day.exercises[0], ctx());
    expect(p).toMatchObject({ hasHistory: false, pickWeight: true, suggestion: expect.stringMatching(/^First time\? Pick a weight you could lift about \d+ times\.$/) });
    expect(p.sets).toEqual([{ weightKg: 0, reps: 6 }, { weightKg: 0, reps: 6 }, { weightKg: 0, reps: 6 }]);
    const deadlift = { id: "conv-deadlift", name: "Conventional deadlift", sets: 3, reps: "5-8", targetRpe: 8, restSec: 150, isLower: true, alternatives: [] };
    expect(prefillSets(deadlift, ctx()).sets.every((x) => x.weightKg === 0)).toBe(true);
  });

  it("estimates a first weight from a related lift, and says so", () => {
    const deadlift = { id: "conv-deadlift", name: "Conventional deadlift", sets: 3, reps: "5-8", targetRpe: 8, restSec: 150, isLower: true, alternatives: [] };
    const history = [past("2026-12-03", [{ exerciseId: "back-squat", name: "Back squat", isLower: true, sets: [set(100, 5), set(100, 5)] }])];
    const p = prefillSets(deadlift, ctx({ history }));
    // Squat e1RM 117, deadlift about 134, for 5 reps at 2 RIR: 134 / (1 + 7/30) = 109, down to the 5 kg step.
    expect(p).toMatchObject({ hasHistory: false, pickWeight: false, suggestion: "Estimated from your squat" });
    expect(p.sets).toEqual([{ weightKg: 105, reps: 5 }, { weightKg: 105, reps: 5 }, { weightKg: 105, reps: 5 }]);
  });

  it("leaves bodyweight work without a weight or a prompt", () => {
    const pullup = day.exercises[1];
    expect(prefillSets(pullup, ctx())).toMatchObject({ pickWeight: false, suggestion: null });
  });

  it("adds a rep a set until the top of the range, then adds the smallest load", () => {
    const history = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(80, 8), set(80, 7), set(80, 6)] }])];
    const reps = prefillSets(day.exercises[0], ctx({ history }));
    expect(reps.sets).toEqual([{ weightKg: 80, reps: 9 }, { weightKg: 80, reps: 8 }, { weightKg: 80, reps: 7 }]);
    expect(reps.suggestion).toBe("Same weight. One more rep a set, up to 10.");
    const top = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(80, 10), set(80, 10), set(80, 10)] }])];
    const load = prefillSets(day.exercises[0], ctx({ history: top }));
    expect(load.sets).toEqual([{ weightKg: 82.5, reps: 6 }, { weightKg: 82.5, reps: 6 }, { weightKg: 82.5, reps: 6 }]);
    expect(load.suggestion).toBe("Up 2.5 kg after 10 reps on every set.");
  });

  it("ignores warm-ups and reads the most recent workout", () => {
    const history = [
      past("2026-11-26", [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(70, 8)] }]),
      past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(40, 12, { setType: "warmup" }), set(80, 8)] }]),
    ];
    expect(lastWorkingSets(history, "bench-press")).toEqual([set(80, 8)]);
  });

  it("moves with session feedback and lightens a deload week", () => {
    const history = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(80, 8), set(80, 8), set(80, 8)] }])];
    const hard = prefillSets(day.exercises[0], ctx({ history, feedback: [{ id: "f", workoutId: "w", dayId: day.id, date: "2026-12-03", feeling: "hard" }] }));
    expect(hard.sets[0]).toEqual({ weightKg: 77.5, reps: 9 });
    expect(hard.suggestion).toBe("Down 2.5 kg after last session felt hard.");
    const deload = prefillSets(day.exercises[0], ctx({ history, week: 6 }));
    expect(deload.sets[0]).toEqual({ weightKg: 60, reps: 9 });
    expect(deload.suggestion).toBe("Deload week: about 25% lighter, same reps.");
  });

  it("progresses bodyweight work in reps and gives assisted work less help", () => {
    const pullups = [past("2026-12-03", [{ exerciseId: "neutral-pullup", name: "Neutral-grip pull-up", isLower: false, sets: [set(0, 10), set(0, 10)] }])];
    expect(prefillSets(day.exercises[1], ctx({ history: pullups })).sets).toEqual([{ weightKg: 0, reps: 11 }, { weightKg: 0, reps: 11 }]);
    const assisted = { id: "assisted-pullup", name: "Machine assisted pull-up", sets: 2, reps: "6-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] };
    const help = [past("2026-12-03", [{ exerciseId: "assisted-pullup", name: "Machine assisted pull-up", isLower: false, sets: [set(30, 10), set(30, 10)] }])];
    const p = prefillSets(assisted, ctx({ history: help }));
    expect(p.sets[0]).toEqual({ weightKg: 27.5, reps: 6 });
    expect(p.suggestion).toBe("Less help: 2.5 kg off after 10 reps on every set.");
  });

  it("labels bodyweight, weighted and assisted sets", () => {
    expect(setInputLabels("bench-press", "Barbell bench press")).toEqual({ weight: "kg", reps: "Reps", bodyweight: null });
    expect(setInputLabels("neutral-pullup", "Neutral-grip pull-up")).toEqual({ weight: null, reps: "Reps", bodyweight: "Bodyweight" });
    expect(setInputLabels("assisted-pullup", "Machine assisted pull-up").weight).toBe("Assist kg");
    expect(setInputLabels("weighted-push-up", "Weighted push-up").weight).toBe("+kg");
    expect(setText({ weightKg: 0, reps: 12 }, "neutral-pullup", "Neutral-grip pull-up")).toBe("12 reps · bodyweight");
    expect(setText({ weightKg: 25, reps: 8 }, "assisted-pullup", "Machine assisted pull-up")).toBe("8 reps · 25 kg assistance");
  });

  it("describes a session with sets, reps, rest, target RIR and time", () => {
    const d = sessionDetail(day, ctx());
    expect(d).toMatchObject({ title: "Upper A", estMinutes: 58, totalSets: 5 });
    expect(d.exercises[0]).toMatchObject({ name: "Barbell bench press", sets: 3, reps: "6-10", restSec: 150, targetRir: 2 });
    expect(restText(150)).toBe("Rest\u00a02\u00a0min\u00a030\u00a0s");
    expect(restText(45)).toBe("Rest\u00a045\u00a0s");
    expect(restText(120)).toBe("Rest 2 min");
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

  it("-15 s / +15 s change only the current rest, never the planned rest", () => {
    let w = tickSet(start(), "s2", s(0));
    w = adjustRest(w, 15, s(10));
    expect(restRemainingSec(w, s(10))).toBe(155);
    expect(w.exercises[0].restSec).toBe(150);
    w = adjustRest(adjustRest(w, -15, s(10)), -15, s(10));
    expect(restRemainingSec(w, s(10))).toBe(125);
    expect(w.exercises[0].restSec).toBe(150);
    // The next tick starts the planned rest again.
    const next = tickSet(w, setId(w, 0, 1), s(200));
    expect(next.rest?.totalSec).toBe(150);
    expect(adjustRest(w, -600, s(10)).rest).toBeNull();
  });

  it("starting a workout starts no set: the first set also waits for Start set", () => {
    const w = start();
    expect(w.activeSetId).toBeNull();
    expect(w.rest).toBeNull();
    expect(w.restFrom).toBeNull();
    expect(w.exercises.every((e) => e.sets.every((x) => x.startedAt === undefined && !x.done))).toBe(true);
    expect(activeSetElapsedSec(w, s(60))).toBe(0);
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
    expect(w.exercises[0].sets[0]).toMatchObject({ setType: "warmup", weightKg: 0, reps: 8 });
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
    expect(focused(w).exercise?.name).toBe("Neutral-grip pull-up");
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
    expect(swapped.exercises[0]).toMatchObject({ exerciseId: "db-bench-press", restSec: 150, hasHistory: false, pickWeight: true });
    expect(swapped.exercises[0].sets.every((x) => x.weightKg === 0)).toBe(true);
    const benchHistory = [past("2026-12-03", [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(100, 5)] }])];
    const estimated = swapExercise(start(), start().exercises[0].key, db, benchHistory).exercises[0];
    expect(estimated).toMatchObject({ suggestion: "Estimated from your bench press" });
    expect(estimated.pickWeight).toBeUndefined();
    expect(estimated.sets.every((x) => x.weightKg > 0 && x.weightKg < 40)).toBe(true);
    w = tickSet(w, setId(w, 0, 0), s(10));
    const split = swapExercise(w, w.exercises[0].key, db, []);
    expect(split.exercises.map((e) => [e.name, e.sets.length])).toEqual([["Barbell bench press", 1], ["Dumbbell bench press", 2], ["Neutral-grip pull-up", 2]]);
  });

  it("never swaps an everyday exercise for one counted in metres, calories or rounds", () => {
    // Seen on a device: the machine hack squat offered "Benchmark: ten-minute row" and "Benchmark: five-minute bike".
    const all = ["machine", "barbell", "dumbbell", "cable", "bodyweight", "kettlebell", "band"];
    const hack = swapAlternatives("hack-squat", all, 50);
    expect(hack.length).toBeGreaterThan(1);
    expect(hack.some((e) => e.id === "bench-row-10" || e.id === "bench-bike-5")).toBe(false);
    for (const ex of EXERCISES.filter((e) => !e.unit)) {
      expect(swapAlternatives(ex.id, all, 50).filter((e) => e.unit).map((e) => e.id)).toEqual([]);
    }
    // A distance or calorie test still has its other ways to do it.
    expect(swapAlternatives("row-distance", all, 50).length).toBeGreaterThan(0);
  });

  it("adds an exercise from the library with history", () => {
    const history = [past("2026-12-03", [{ exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [set(55, 9)] }])];
    const w = addExercise(start(), exerciseById("lat-pulldown"), ctx({ history }));
    expect(w.exercises.at(-1)).toMatchObject({ name: "Lat pulldown", hasHistory: true, restSec: 90 });
    expect(w.exercises.at(-1).sets[0]).toMatchObject({ weightKg: 55, reps: 10 });
    expect(focused(w).exercise?.name).toBe("Lat pulldown");
  });
});

describe("finishing", () => {
  const history = [past("2026-12-03", [
    { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(80, 8), set(100, 1, { setType: "warmup" })] },
    { exerciseId: "neutral-pullup", name: "Neutral-grip pull-up", isLower: false, sets: [set(0, 9)] },
  ])];

  it("counts PRs against the member's own history, never warm-ups or first attempts", () => {
    const today = [
      { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(82.5, 8), set(120, 1, { setType: "warmup" })] },
      { exerciseId: "neutral-pullup", name: "Neutral-grip pull-up", isLower: false, sets: [set(0, 10)] },
      { exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [set(60, 10)] },
    ];
    expect(workoutPrs(today, history, 30)).toEqual(["Barbell bench press 82.5 kg × 8", "Neutral-grip pull-up 10 reps"]);
    expect(workoutPrs(today, history, 16)).toEqual(["Neutral-grip pull-up 10 reps"]);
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
    expect(summary).toMatchObject({ durationMin: 41, sets: 2, warmups: 1, volumeKg: 660, prs: ["Barbell bench press 82.5 kg × 8", "Neutral-grip pull-up 10 reps"], autoFinished: false });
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
    expect(entry.exercises[0].sets).toEqual([{ weightKg: 0, reps: 6, rpe: 8, done: true, setType: "working", completedAt: s(30) }]);
    expect(entry.plannedSets).toBe(5);
    expect(findSet(w, "s2")?.set.done).toBe(true);
  });
});

describe("finishing early", () => {
  it("counts sets left and asks to finish anyway", async () => {
    const { finishAnywayTitle } = await import("../src/workout-credit.ts");
    const { setsLeft, needsWeight } = await import("../src/workout-session.ts");
    let w = start();
    expect(setsLeft(w)).toBe(5);
    expect(needsWeight(w, setId(w, 0, 0))).toBe(true);
    expect(needsWeight(w, setId(w, 1, 0))).toBe(false);
    w = tickSet(w, setId(w, 0, 0), s(10));
    expect(setsLeft(w)).toBe(4);
    expect(finishAnywayTitle(setsLeft(w))).toBe("4 sets left. Finish anyway?");
    expect(finishAnywayTitle(1)).toBe("1 set left. Finish anyway?");
    expect(finishAnywayTitle(0)).toBeNull();
  });

  it("closes Performance from half the planned working sets, and scales XP", () => {
    let w = start();
    w = addWarmupSet(w, w.exercises[0].key);
    w = tickSet(w, setId(w, 0, 0), s(5));
    w = tickSet(w, setId(w, 0, 1), s(10));
    w = tickSet(w, setId(w, 0, 2), s(20));
    // 2 of 5 planned working sets: the warm-up does not count.
    let out = finishLiveWorkout(w, { history: [], age: 30, now: s(60) });
    expect(out.summary.credit).toEqual({ planned: 5, done: 2, share: 0.4, closes: false, xp: 20, shortOfPlan: false });
    w = tickSet(w, setId(w, 0, 3), s(30));
    out = finishLiveWorkout(w, { history: [], age: 30, now: s(60) });
    expect(out.summary.credit).toMatchObject({ done: 3, closes: true, xp: 30 });
    expect(out.entry.plannedSets).toBe(5);
  });
});

describe("a weight picked the first time", () => {
  it("fills the later sets still without a weight", () => {
    let w = start();
    expect(w.exercises[0].pickWeight).toBe(true);
    w = updateSet(w, setId(w, 0, 0), { weightKg: 40 });
    w = tickSet(w, setId(w, 0, 0), s(30));
    expect(w.exercises[0].sets.map((x) => x.weightKg)).toEqual([40, 40, 40]);
    // Other exercises keep their own.
    expect(w.exercises[1].sets.every((x) => x.weightKg !== 40)).toBe(true);
  });

  it("leaves a weight already chosen for a later set", () => {
    let w = start();
    w = updateSet(w, setId(w, 0, 2), { weightKg: 45 });
    w = updateSet(w, setId(w, 0, 0), { weightKg: 40 });
    w = tickSet(w, setId(w, 0, 0), s(30));
    expect(w.exercises[0].sets.map((x) => x.weightKg)).toEqual([40, 40, 45]);
  });
});

describe("cardio amounts say their unit once", async () => {
  const { t } = await import("../src/i18n.ts");
  const { targetText, exerciseTitle, targetSummary } = await import("../src/workout-session.ts");
  // Plans write cardio amounts with the unit already in them, as the plan engine does.
  const walk = { id: "walk-minutes", name: "Brisk walk", sets: 1, reps: t("plan:planEngine.min", { min: 40 }), targetRpe: 4, restSec: 0 };
  const run = { id: "run-minutes", name: "Run", sets: 1, reps: t("plan:planEngine.min", { min: 25 }), targetRpe: 4, restSec: 0 };

  it("does not say min twice", () => {
    expect(targetText(walk.reps, walk.id, walk.name)).toBe("40 min");
    expect(targetText(run.reps, run.id, run.name)).toBe("25 min");
    expect(exerciseTitle(walk.id, walk.name, walk.reps)).toBe("Brisk walk · 40 min");
    for (const e of [walk, run]) expect(`${exerciseTitle(e.id, e.name, e.reps)} ${targetSummary(e)}`).not.toContain("min min");
  });

  it("keeps the unit on amounts written without one", () => {
    expect(targetText("40", "walk-minutes", "Brisk walk")).toBe("40 min");
    expect(targetText("20-30", "run-minutes", "Run")).toBe("20-30 min");
    expect(targetText("20-30 min", "run-minutes", "Run")).toBe("20-30 min");
    expect(targetText("800", "run-distance", "")).toBe("800 m");
    expect(targetText("1000m", "run-distance", "")).toBe("1,000 m");
    expect(targetText("8-10", "back-squat", "")).toBe("8-10 reps");
  });

  it("strips the unit only when it follows a number or a space, so a longer unit is never cut short", () => {
    // “km” ends in “m” and “kcal” in “cal”, but neither is the plan’s own unit word after a number.
    expect(targetText("5 km", "run-distance", "")).toBe("5 km");
    expect(targetText("5km", "run-distance", "")).toBe("5km");
    expect(targetText("15 kcal", "row-calories", "")).toBe("15 kcal");
    // The unit word itself, after a number or a space, is said once.
    expect(targetText("15 cal", "row-calories", "")).toBe("15 cal");
    expect(targetText("40min", "run-minutes", "Run")).toBe("40 min");
  });

  it("keeps an amount that ends in a word as written, adding no unit", () => {
    expect(targetText("AMRAP", "run-distance", "")).toBe("AMRAP");
    expect(targetText("40 minutes", "run-minutes", "Run")).toBe("40 minutes");
    expect(targetText("40 mins", "run-minutes", "Run")).toBe("40 mins");
    expect(targetText("12 each side", "bench-rounds-12", "")).toBe("12 each side");
    expect(targetText("6 rounds", "bench-rounds-12", "")).toBe("6 rounds");
    // Spaces round the amount are not part of it.
    expect(targetText(" 40 min ", "run-minutes", "Run")).toBe("40 min");
  });
});
