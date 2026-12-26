import { afterEach, describe, expect, it } from "bun:test";
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { musclesWorked } from "../src/exercise-library.ts";
import { EXERCISES, exerciseById, filterExercises, MUSCLE_LABELS, setCustomExercises } from "../src/exercises.ts";
import { builtInMuscleRows, exerciseMuscleWeights, MUSCLE_REGIONS, weightsFromPicks } from "../src/muscle-regions.ts";
import { planWarnings, addPlanExercise, blankPlan } from "../src/plan-editor.ts";

afterEach(() => setCustomExercises([]));

describe("muscle regions", () => {
  it("are exactly the muscle map's names", () => {
    expect(MUSCLE_REGIONS).toEqual(["chest", "front-deltoids", "back-deltoids", "trapezius", "upper-back", "lower-back", "biceps", "triceps", "forearm", "abs", "obliques", "gluteal", "quadriceps", "hamstring", "adductor", "abductors", "calves"]);
  });

  it("weigh primary muscles 1 and secondary 0.5", () => {
    expect(exerciseMuscleWeights(exerciseById("bench-press"))).toEqual([
      { region: "chest", weight: 1 },
      { region: "front-deltoids", weight: 0.5 },
      { region: "triceps", weight: 0.5 },
    ]);
  });

  it("fill in traps, inner thighs and outer hips where the library has no name for them", () => {
    expect(exerciseMuscleWeights(exerciseById("bb-shrug"))).toContainEqual({ region: "trapezius", weight: 1 });
    expect(exerciseMuscleWeights(exerciseById("sumo-deadlift"))).toContainEqual({ region: "adductor", weight: 1 });
    expect(exerciseMuscleWeights(exerciseById("hip-abduction"))).toContainEqual({ region: "abductors", weight: 1 });
    expect(exerciseMuscleWeights(exerciseById("back-squat"))).toContainEqual({ region: "adductor", weight: 0.5 });
  });

  it("lead a shrug with the traps, the rest of the upper back helping", () => {
    const shrug = exerciseById("bb-shrug");
    expect(exerciseMuscleWeights(shrug)).toEqual([{ region: "trapezius", weight: 1 }, { region: "upper-back", weight: 0.5 }, { region: "forearm", weight: 0.5 }]);
    expect(musclesWorked(shrug)).toEqual({ primary: ["Traps"], secondary: ["Upper back", "Forearms"] });
    expect(musclesWorked(exerciseById("sumo-deadlift")).primary).toEqual(exerciseById("sumo-deadlift").primaryMuscles.map((m) => MUSCLE_LABELS[m]));
  });

  it("leave the forearms out of the barbell curl only", () => {
    expect(exerciseMuscleWeights(exerciseById("bb-bicep-curl"))).toEqual([{ region: "biceps", weight: 1 }]);
    for (const id of ["hammer-curl", "reverse-curl"]) expect(exerciseMuscleWeights(exerciseById(id))).toContainEqual({ region: "forearm", weight: 1 });
  });

  it("follow the developer notes of 26 December 2026: one lead muscle, the rest helping", () => {
    const w = (id) => Object.fromEntries(exerciseMuscleWeights(exerciseById(id)).map((x) => [x.region, x.weight]));
    expect(w("pike-push-up")).toEqual({ "front-deltoids": 1, triceps: 0.5 });
    expect(w("face-pull")).toEqual({ "back-deltoids": 1, "upper-back": 0.5, trapezius: 0.5, biceps: 0.5 });
    expect(w("reverse-curl")).toEqual({ forearm: 1, biceps: 0.5 });
  });

  it("tell the two rear-foot-elevated split squats apart, and label the decline push-up advanced", () => {
    expect(exerciseById("split-squat").name).toBe("Weighted rear-foot-elevated split squat");
    expect(exerciseById("chair-split-squat").name).toBe("Bodyweight rear-foot-elevated split squat");
    expect(exerciseById("db-overhead-tricep").name).toBe("Two-dumbbell overhead triceps extension");
    expect(exerciseById("decline-push-up")).toMatchObject({ name: "Decline push-up (advanced)", difficulty: "advanced" });
  });

  it("keep the higher weight when two muscles share a region", () => {
    const w = exerciseMuscleWeights({ id: "x", primaryMuscles: ["lats"], secondaryMuscles: ["upper_back", "side_delts"] });
    expect(w).toEqual([{ region: "upper-back", weight: 1 }, { region: "front-deltoids", weight: 0.5 }, { region: "back-deltoids", weight: 0.5 }]);
  });

  it("give every strength exercise a primary region, with one row per region and only known names", () => {
    for (const ex of EXERCISES.filter((e) => e.type === "strength")) {
      expect(exerciseMuscleWeights(ex).some((w) => w.weight === 1)).toBe(true);
    }
    const rows = builtInMuscleRows();
    const keys = rows.map((r) => `${r.exercise_id}:${r.region}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(rows.every((r) => MUSCLE_REGIONS.includes(r.region) && (r.weight === 1 || r.weight === 0.5))).toBe(true);
    expect(new Set(rows.map((r) => r.exercise_id)).size).toBeGreaterThan(150);
  });
});

describe("custom exercises by region", () => {
  const row = { id: "r1", name: "Cable adductor squeeze", primary_muscles: ["adductor"], secondary_muscles: ["gluteal", "adductor", "not-a-muscle"], equipment: "cable", kind: "weight_reps" };

  it("weigh the picks, drop unknown names and repeats", () => {
    expect(weightsFromPicks(["trapezius", "trapezius"], ["trapezius", "forearm"])).toEqual([{ region: "trapezius", weight: 1 }, { region: "forearm", weight: 0.5 }]);
    const ex = customExerciseFromRow(row);
    expect(exerciseMuscleWeights(ex)).toEqual([{ region: "adductor", weight: 1 }, { region: "gluteal", weight: 0.5 }]);
    expect(musclesWorked(ex)).toEqual({ primary: ["Inner thighs"], secondary: ["Glutes"] });
  });

  it("still filter, count as legs and balance like library exercises", () => {
    const ex = customExerciseFromRow(row);
    expect(ex).toMatchObject({ muscleGroup: "legs", isLower: true, movementPattern: "squat" });
    setCustomExercises([ex, customExerciseFromRow({ ...row, id: "r2", name: "Rack shrug", primary_muscles: ["trapezius"], secondary_muscles: [] })]);
    expect(filterExercises({ muscleGroup: "legs", query: "adductor" }).map((e) => e.name)).toEqual(["Cable adductor squeeze"]);
    let p = blankPlan("c");
    p = addPlanExercise(p, p.days[0].id, exerciseById("bench-press"));
    p = addPlanExercise(p, p.days[1].id, exerciseById("custom-r2"));
    expect(planWarnings(p).some((w) => w.startsWith("No pulling"))).toBe(false);
  });

  it("read rows saved with the library’s older muscle names", () => {
    const old = customExerciseFromRow({ ...row, primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves"] });
    expect(exerciseMuscleWeights(old)).toEqual([{ region: "gluteal", weight: 1 }, { region: "quadriceps", weight: 1 }, { region: "calves", weight: 0.5 }]);
  });
});
