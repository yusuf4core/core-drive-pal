import { describe, expect, it } from "bun:test";
import { buildCores, canFluidMl } from "../src/lib/fc/cores.ts";

const base = {
  kcal: 1500,
  kcalTarget: 3000,
  protein: 75,
  proteinTarget: 150,
  waterMl: 940,
  waterTargetMl: 3000,
  canCount: 2,
  trainingDay: true,
  workoutLoggedToday: false,
  restDayLogged: false,
  sessionTime: "18:00",
  sleepHours: 8,
  readinessScore: 70,
};

describe("4 Cores", () => {
  it("averages capped calorie and protein progress for Energy", () => {
    const cores = buildCores(base);
    expect(cores[0]?.value).toBe(50);
  });

  it("counts every 4Core can as 330 ml of fluid, never caffeine", () => {
    expect(canFluidMl([{ kind: "4core", qty: 1 }, { kind: "4core", qty: 0.5 }, { kind: "food", qty: 1 }])).toBe(495);
    const cores = buildCores(base);
    expect(cores[2]?.value).toBe(53);
  });

  it("closes Performance for a logged rest day", () => {
    const cores = buildCores({ ...base, trainingDay: false, restDayLogged: true });
    expect(cores[1]?.value).toBe(100);
  });

  it("requires both the sleep goal and readiness of 60 for Recovery", () => {
    expect(buildCores(base)[3]?.value).toBe(100);
    expect(buildCores({ ...base, readinessScore: 59 })[3]?.closed).toBe(false);
  });

  it("closes all four cores for the perfect-day demo control", () => {
    expect(buildCores({ ...base, forceClosed: true }).every((core) => core.value === 100)).toBe(true);
  });
});
