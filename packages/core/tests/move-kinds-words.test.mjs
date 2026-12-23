// Moves that are not lifted for reps read truthfully: a stretch never says "Hard", a carry is weight and time, and
// its first-time line is about carrying, not "lift about 14 times". All from historyKind, no second list.
import { describe, expect, it } from "bun:test";
import { t } from "../src/i18n.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { exerciseKindLabel, historyKind, isCarried } from "../src/exercise-library.ts";
import { addExercise, defaultRestSec, firstWeights, liveTargetHint, pickWeightPrompt, setsVolume, startWorkout, targetHint, targetSummary } from "../src/workout-session.ts";
import { activityBadges } from "../src/game-replay.ts";

// Main's page label, kept word for word, to show only carries changed.
const mainLabel = (ex) => (ex.unit ? t(`screens:library.id.kinds.${ex.unit}`) : ex.assisted ? t("screens:library.id.kinds.assisted") : ex.trackingType === "bodyweight" ? t("screens:library.id.kinds.bodyweight") : ex.trackingType === "time" ? t("screens:library.id.kinds.time") : ex.type === "cardio" ? t("screens:library.id.kinds.cardio") : t("screens:library.id.weightAndReps"));

const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
const day = { id: "d1", title: "Full body", exercises: [{ id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] }] };
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell"], week: 1, deloadEvery: 4, defaults };
const start = () => startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day, date: "2026-12-14", week: 1, now: 0, ctx });
const added = (id) => addExercise(start(), exerciseById(id), ctx).exercises.at(-1);

describe("a carry", () => {
  it("is exactly the moves whose load is carried for time or distance", () => {
    const carried = EXERCISES.filter(isCarried).map((e) => e.id).sort();
    expect(carried).toEqual(EXERCISES.filter((e) => e.trackingType === "loaded-time").map((e) => e.id).sort());
    for (const id of carried) expect(["time", "distance"]).toContain(historyKind(exerciseById(id)));
    expect(carried).toContain("farmers-carry");
    expect(isCarried(exerciseById("bench-press"))).toBe(false);
  });

  it("its page says Weight and time; every other page reads as on main", () => {
    expect(exerciseKindLabel(exerciseById("farmers-carry"))).toBe("Weight and time");
    expect(exerciseKindLabel(exerciseById("suitcase-carry"))).toBe("Weight and time");
    expect(exerciseKindLabel(exerciseById("farmers-carry-distance"))).toBe("Distance");
    expect(exerciseKindLabel(exerciseById("bench-press"))).toBe("Weight and reps");
    expect(exerciseKindLabel(exerciseById("couch-stretch"))).toBe("Time");
    for (const ex of EXERCISES) {
      if (isCarried(ex) && !ex.unit) continue;
      expect([ex.id, exerciseKindLabel(ex)]).toEqual([ex.id, mainLabel(ex)]);
    }
  });

  it("the first time, asks for a weight to carry, never “lift about 14 times”", () => {
    expect(firstWeights("farmers-carry", "Dumbbell farmer’s carry", [], { sets: 3, reps: 12, rir: 2 }).suggestion).toBe("First time? Pick a weight you can carry for the full time.");
    expect(firstWeights("farmers-carry-distance", "Farmer’s Carry for Distance", [], { sets: 3, reps: 50, rir: 2 }).suggestion).toBe("First time? Pick a weight you can carry for the full distance.");
    expect(firstWeights("db-bench-press", "Dumbbell bench press", [], { sets: 3, reps: 10, rir: 2 }).suggestion).toBe("First time? Pick a weight you could lift about 12 times.");
    for (const ex of EXERCISES.filter(isCarried)) {
      const words = firstWeights(ex.id, ex.name, [], { sets: 3, reps: 12, rir: 2 }).suggestion ?? "";
      expect([ex.id, /lift about|times/.test(words)]).toEqual([ex.id, false]);
    }
  });

  it("the logger’s pick-a-weight prompt is about carrying too", () => {
    const w = addExercise(start(), exerciseById("farmers-carry"), ctx);
    const carry = w.exercises.at(-1);
    expect(pickWeightPrompt(w, carry.sets[0].id)).toBe("Choose a weight you can carry for the full time, then tick the set.");
    const bench = addExercise(start(), exerciseById("db-bench-press"), ctx);
    expect(pickWeightPrompt(bench, bench.exercises.at(-1).sets[0].id)).toMatch(/^Choose a weight you could lift about \d+ times, then tick the set\.$/);
  });

  it("volume is unchanged here: the saved figure feeds the 25,000 kg badge, so it needs a scoring version", () => {
    // Left as on main on purpose. See the PR: changing it would move the strength-volume badge.
    expect(setsVolume([{ exerciseId: "farmers-carry", name: "Dumbbell farmer’s carry", sets: [{ weightKg: 7.5, reps: 17, done: true, setType: "working" }] }])).toBe(127.5);
    expect(activityBadges({ workouts: 1, prs: 0, volumeKg: 25_000, proteinDays: 0, waterDays: 0 })).toContain("strength-volume");
  });
});

describe("a stretch", () => {
  const stretches = EXERCISES.filter((e) => historyKind(e) === "stretch");

  it("never gets an effort word, at any effort the plan sets", () => {
    expect(stretches.length).toBeGreaterThan(5);
    for (const ex of stretches) {
      for (const targetRpe of [4, 6, 8, 10]) expect([ex.id, targetHint({ id: ex.id, name: ex.name, targetRpe })]).toEqual([ex.id, null]);
    }
    expect(targetSummary({ id: "couch-stretch", name: "Kneeling couch stretch", targetRpe: 8, reps: "30", sets: 3, restSec: 75 })).not.toMatch(/Hard|Steady|Easy/);
  });

  it("added in a workout, it takes the shorter rest and no effort", () => {
    const s = added("couch-stretch");
    expect(s.restSec).toBe(75);
    expect(liveTargetHint(s)).toBeNull();
    expect(defaultRestSec(exerciseById("couch-stretch"), defaults)).toBe(defaults.restIsolationSec);
  });
});

describe("a normal lift and a timed hold are as before", () => {
  it("a lift keeps its reps in reserve and compound rest", () => {
    const b = added("bench-press");
    expect(b.restSec).toBe(150);
    expect(liveTargetHint(b)).toBe("Stop with 2 reps left");
  });

  it("a plank still gets an effort", () => {
    expect(targetHint({ id: "front-plank", name: "Forearm plank", targetRpe: 8 })).toBe("Hard");
  });
});
