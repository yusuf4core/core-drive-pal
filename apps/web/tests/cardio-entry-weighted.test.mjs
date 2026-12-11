import { expect, test } from "bun:test";
import { canonicalExerciseId, EXERCISES, exerciseById, exerciseLoadLabel } from "@4core/core/exercises";
import { computeWeeklyRecap } from "../src/lib/fc/recap.ts";
import { seedJakeGameState } from "@4core/core/game";
import { CARDIO_ACTIVITIES, cardioEntryId, demoCardioForAccount, quickCardioPlan, workoutRouteForDay } from "@4core/core/cardio-entry";
import { formatTrackedWeight, isAssistedExercise, showsRepsInput, showsWeightInput, trackingTypeForExercise, simulateLiveCardio } from "@4core/core/tracking";

test("all six cardio choices resolve indoors and outdoors with simulated health metrics", () => {
  expect(CARDIO_ACTIVITIES).toEqual(["Run", "Walk", "Cycle", "Row", "Intervals", "Other"]);
  for (const activity of CARDIO_ACTIVITIES) {
    for (const outdoor of [true, false]) {
      const plan = quickCardioPlan(cardioEntryId(activity, outdoor));
      expect(plan?.title).toBe(activity);
      expect(plan?.outdoor).toBe(outdoor);
      expect(plan?.trackingType).toBe(activity === "Intervals" ? "intervals" : "cardio");
    }
  }
  expect(simulateLiveCardio(300, 1, true).heartRate).toBeGreaterThan(0);
  expect(quickCardioPlan("invalid")).toBeNull();
});

test("only Jake gets the Wednesday 5 km demo run and it opens cardio", () => {
  const day = demoCardioForAccount("jake.morgan@icloud.com");
  expect(day?.dayLabel).toBe("Wed");
  expect(day?.title).toBe("Easy run 5 km");
  if (!day) throw new Error("Missing demo run");
  expect(workoutRouteForDay(day)).toBe("/cardio/$dayId");
  expect(quickCardioPlan(day.id)?.targetDistanceKm).toBe(5);
  expect(demoCardioForAccount("new@example.com")).toBeNull();
});

test("weighted pull-ups, dips, push-ups and chin-ups accept added kg", () => {
  for (const name of ["Weighted Pull-up", "Weighted Dip", "Weighted Push-up", "Weighted Chin-up"]) {
    const type = trackingTypeForExercise({ id: name, name, type: "strength", equipment: "bodyweight", movementPattern: "push" });
    expect(type).toBe("weighted-bodyweight");
    expect(showsWeightInput(type)).toBe(true);
    expect(showsRepsInput(type)).toBe(true);
    expect(formatTrackedWeight(10, type)).toBe("+10 kg");
  }
  expect(exerciseById("weighted-pull-up")?.trackingType).toBe("weighted-bodyweight");
  expect(exerciseById("weighted-push-up")?.trackingType).toBe("weighted-bodyweight");
});

test("lat pulldowns use a plain cable load, not added bodyweight kg", () => {
  const exercise = exerciseById("lat-pulldown");
  expect(exercise?.name).toBe("Lat Pulldown");
  expect(exercise?.equipment).toBe("cable");
  expect(exercise?.trackingType).toBe("strength");
  if (!exercise) throw new Error("Missing lat pulldown");
  expect(formatTrackedWeight(60, exercise.trackingType)).toBe("60 kg");
  expect(exerciseLoadLabel(60, "lat-pulldown", "Lat Pulldown")).toBe("60 kg");
});

test("assisted pull-ups show assistance kg without an added-load prefix", () => {
  const exercise = exerciseById("assisted-pullup");
  expect(exercise?.equipment).toBe("machine");
  expect(exercise?.trackingType).toBe("strength");
  expect(isAssistedExercise(exercise)).toBe(true);
  if (!exercise) throw new Error("Missing assisted pull-up");
  expect(formatTrackedWeight(30, exercise.trackingType, isAssistedExercise(exercise))).toBe("30 kg assistance");
  expect(exerciseLoadLabel(30, "assisted-pullup", "Machine Assisted Pull-up")).toBe("30 kg assistance");
});

test("no machine, cable or assisted library exercise is classified as bodyweight", () => {
  const machines = EXERCISES.filter((exercise) => !exercise.event).filter((exercise) => /machine|cable|assisted/i.test(`${exercise.id} ${exercise.name}`) || ["machine", "cable"].includes(exercise.equipment));
  expect(machines.length).toBeGreaterThan(30);
  for (const exercise of machines) {
    expect(["machine", "cable", "band"]).toContain(exercise.equipment);
    expect(["bodyweight", "weighted-bodyweight"]).not.toContain(exercise.trackingType);
    if (exercise.type === "strength") expect(exercise.trackingType).toBe("strength");
  }
});

test("legacy weighted pull-up logs stay separate from true lat pulldowns", () => {
  expect(canonicalExerciseId("lat-pulldown", "Weighted Pull-up")).toBe("weighted-pull-up");
  expect(canonicalExerciseId("lat-pulldown", "Lat Pulldown")).toBe("lat-pulldown");
  expect(exerciseLoadLabel(10, "lat-pulldown", "Weighted Pull-up")).toBe("+10 kg");
});

test("assistance is not presented as the week's strongest lift", () => {
  const recap = computeWeeklyRecap({
    nowMs: new Date("2026-12-02T12:00:00Z").getTime(),
    weekHistory: [], kcalTarget: 2200, proteinTarget: 150, trainingDaysGoal: 3, game: seedJakeGameState(), points: 0,
    workoutLog: [{ id: "assistance-test", date: "2026-12-02", week: 1, programmeId: "test", dayId: "test", title: "Pull", durationMin: 20, volumeKg: 0, prs: [],
      exercises: [{ exerciseId: "assisted-pullup", name: "Machine Assisted Pull-up", isLower: false, sets: [{ weightKg: 60, reps: 8, rpe: 7, done: true }] }],
    }],
  });
  expect(recap.bestLift).toBeNull();
});

test("every library exercise has sensible inputs for its equipment and activity", () => {
  expect(EXERCISES.length).toBeGreaterThanOrEqual(154);
  // Event exercises count distance, minutes, rounds or calories: packages/core/tests/own-sessions.test.mjs.
  for (const exercise of EXERCISES.filter((e) => !e.event)) {
    const type = exercise.trackingType;
    if (exercise.type !== "strength") {
      expect(showsWeightInput(type)).toBe(false);
      expect(showsRepsInput(type)).toBe(false);
    } else if (exercise.movementPattern === "carry") {
      expect(type).toBe("loaded-time");
      expect(showsWeightInput(type)).toBe(true);
      expect(showsRepsInput(type)).toBe(false);
    } else if (exercise.equipment === "band") {
      expect(type).toBe("band");
      expect(showsWeightInput(type)).toBe(false);
      expect(showsRepsInput(type)).toBe(true);
    } else if (exercise.equipment === "bodyweight") {
      expect(showsWeightInput(type)).toBe(/weighted|loaded/i.test(exercise.name));
      expect(showsRepsInput(type)).toBe(!/plank|hold/i.test(exercise.name));
    } else {
      expect(type).toBe("strength");
    }
  }
  expect(exerciseById("dead-bug")?.trackingType).toBe("bodyweight");
  expect(exerciseById("ab-wheel-rollout")?.trackingType).toBe("bodyweight");
});