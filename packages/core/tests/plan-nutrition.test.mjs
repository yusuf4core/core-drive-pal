import { describe, expect, it } from "bun:test";
import { JAKE_PROFILE } from "../src/goals.ts";
import { profileDayTargets, trainingAndRestTargets } from "../src/plan-nutrition.ts";

describe("training and rest day targets", () => {
  it("gives a training day more energy and carbs than a rest day", () => {
    const { training, rest } = trainingAndRestTargets(JAKE_PROFILE, 30);
    expect(training).toEqual(profileDayTargets(JAKE_PROFILE, 30, true));
    expect(rest).toEqual(profileDayTargets(JAKE_PROFILE, 30, false));
    expect(training.kcal).toBeGreaterThan(rest.kcal);
    expect(training.carbs).toBeGreaterThan(rest.carbs);
    expect(training.waterMl).toBeGreaterThan(rest.waterMl);
  });

  it("keeps protein the same on both days", () => {
    const { training, rest } = trainingAndRestTargets(JAKE_PROFILE, 30);
    expect(training.protein).toBe(rest.protein);
  });

  it("holds for every goal", () => {
    for (const goal of ["lose", "build", "maintain", "perform"]) {
      const { training, rest } = trainingAndRestTargets({ ...JAKE_PROFILE, goal }, 30);
      expect(training.kcal).toBeGreaterThanOrEqual(rest.kcal);
    }
  });
});
