import { describe, expect, it } from "bun:test";
import { buildCores, ENERGY_FILLS, energyOverNote, energyParts } from "../src/cores.ts";

const day = { kcal: 0, kcalTarget: 3000, protein: 0, proteinTarget: 160 };
const ring = (input) => energyParts({ ...day, ...input }).ring;
const coreValue = (input) =>
  buildCores({ ...day, waterMl: 0, waterTargetMl: 3000, canCount: 0, trainingDay: false, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, sleepHours: 0, readinessScore: 0, ...input }).find((c) => c.id === "energy");

describe("Energy ring", () => {
  it("averages calories and protein", () => {
    expect(ring({ kcal: 1500, protein: 80 })).toBe(50);
    expect(ring({ kcal: 3000, protein: 0 })).toBe(50);
  });

  it("caps each part at 100% before averaging, so neither makes up for the other", () => {
    expect(ring({ kcal: 6000, protein: 0 })).toBe(50);
    expect(ring({ kcal: 0, protein: 480 })).toBe(50);
    expect(ring({ kcal: 9000, protein: 80 })).toBe(75);
    expect(energyParts({ ...day, kcal: 6000 }).calories.pct).toBe(100);
  });

  it("closes only when both parts reach their targets, and stays closed when over", () => {
    expect(ring({ kcal: 6000, protein: 159 })).toBe(99);
    expect(ring({ kcal: 3000, protein: 160 })).toBe(100);
    expect(ring({ kcal: 4500, protein: 200 })).toBe(100);
    expect(energyParts({ ...day, kcal: 4500, protein: 200 }).closed).toBe(true);
  });

  it("is what the 4 Cores show", () => {
    expect(coreValue({ kcal: 6000, protein: 0 }).value).toBe(50);
    expect(coreValue({ kcal: 3300, protein: 170 }).closed).toBe(true);
  });
});

describe("Over target", () => {
  it("says nothing until calories are more than 10% over", () => {
    expect(energyParts({ ...day, kcal: 3300 }).overKcal).toBe(0);
    expect(energyParts({ ...day, kcal: 3301 }).overKcal).toBe(301);
    expect(energyParts({ ...day, kcal: 3450 }).overKcal).toBe(450);
    expect(energyParts({ ...day, kcalTarget: 0, kcal: 500 }).overKcal).toBe(0);
  });

  it("is a plain note in the member's unit", () => {
    expect(energyOverNote(450, "kcal")).toBe("Over by 450 kcal");
    expect(energyOverNote(450, "kj")).toBe("Over by 1,883 kJ");
    expect(energyOverNote(1200, "kcal")).toBe("Over by 1,200 kcal");
    expect(energyOverNote(0, "kcal")).toBeNull();
  });
});

describe("Energy wording", () => {
  it("names both parts and the core", () => {
    expect(ENERGY_FILLS).toBe("Calories and protein fill your Energy core.");
  });
});

describe("How Energy is worked out", () => {
  it("opens with the same line as the Fuel card and the Energy sheet", async () => {
    const { howWorkedOut } = await import("../src/how-worked-out.ts");
    expect(howWorkedOut("energy").lines[0]).toBe(ENERGY_FILLS);
  });
});
