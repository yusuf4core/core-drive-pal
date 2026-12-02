import { expect, test } from "bun:test";
import { EXERCISES, exerciseById } from "../src/lib/fc/exercises.ts";
import { CARDIO_ACTIVITIES, cardioEntryId, demoCardioForAccount, quickCardioPlan, workoutRouteForDay } from "../src/lib/fc/cardio-entry.ts";
import { formatTrackedWeight, showsRepsInput, showsWeightInput, trackingTypeForExercise, simulateLiveCardio } from "../src/lib/fc/tracking.ts";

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
  expect(exerciseById("lat-pulldown")?.trackingType).toBe("weighted-bodyweight");
  expect(exerciseById("weighted-push-up")?.trackingType).toBe("weighted-bodyweight");
});

test("every library exercise has sensible inputs for its equipment and activity", () => {
  expect(EXERCISES.length).toBeGreaterThanOrEqual(154);
  for (const exercise of EXERCISES) {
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