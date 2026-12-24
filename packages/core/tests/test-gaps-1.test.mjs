// Test gaps 1: breaks the code review of #152 (Follow-ups 9) made on purpose that no test caught.
import { describe, expect, it } from "bun:test";
import { exerciseById } from "../src/exercises.ts";
import { exerciseKindLabel, exercisePageFor, isCarried } from "../src/exercise-library.ts";
import { startWorkout, swapExercise } from "../src/workout-session.ts";

const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
const day = { id: "d1", title: "Full body", exercises: [{ id: "bench-press", name: "Barbell bench press", sets: 3, reps: "8-12", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] }] };
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell"], week: 1, deloadEvery: 4, defaults };
const start = () => startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day, date: "2026-12-14", week: 1, now: 0, ctx });

describe("a carry swapped in mid-workout", () => {
  it("asks for a weight to carry, never the old “lift about 8 times” words", () => {
    const w = start();
    const swapped = swapExercise(w, w.exercises[0].key, exerciseById("farmers-carry"), []).exercises[0];
    expect(swapped.exerciseId).toBe("farmers-carry");
    expect(swapped.suggestion).toBe("First time? Pick a weight you can carry for the full time.");
    expect(swapped.suggestion).not.toMatch(/lift about/);
  });

  it("a lift swapped in still gets the lift words, so the test above is not true by default", () => {
    const w = start();
    const swapped = swapExercise(w, w.exercises[0].key, exerciseById("db-bench-press"), []).exercises[0];
    expect(swapped.suggestion).toMatch(/lift about \d+ times/);
  });
});

describe("what counts as a carry", () => {
  const carry = exerciseById("farmers-carry");

  it("a loaded-time move is a carry only when it is kept as time or distance", () => {
    expect(isCarried(carry)).toBe(true);
    // Not in the library today: these pin the rule, not today's list.
    expect(isCarried({ ...carry, type: "mobility" })).toBe(false);
    expect(isCarried({ ...carry, unit: "rounds" })).toBe(false);
  });

  it("a carry's page says Weight and time even if it were filed as cardio", () => {
    expect(exerciseKindLabel({ ...carry, type: "cardio" })).toBe("Weight and time");
  });
});

describe("the exercise page for a planned move", () => {
  it("falls back to the name when the id is not in the library", () => {
    expect(exercisePageFor("not-in-the-library", "Barbell bench press")?.id).toBe("bench-press");
  });
});
