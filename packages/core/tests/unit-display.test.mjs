// One unit and one rounding for every weight a member sees: the set rows, the logger's weight field, the summary's
// Volume and its "You lifted" line, personal bests and the share cards. Display only: nothing here changes what is saved.
import { describe, expect, test } from "bun:test";
import { formatTonnage, liftDecimals, liftWeightValue, METRIC, plateLeftoverText, platesPerSide, weightToKg, weightValue } from "../src/units.ts";
import { setText } from "../src/workout-session.ts";
import { formatTrackedWeight } from "../src/tracking.ts";
import { describeComparison, workoutComparison } from "../src/share.ts";
import { bestSetText, prInUnit, shareCards } from "../src/share-cards.ts";
import { postStats } from "../src/squad.ts";

const LB = { ...METRIC, weight: "lb" };
const MILES = { ...METRIC, distance: "mi" };

describe("a lift's weight", () => {
  test("pounds to 0.1 and kilos to 0.01, everywhere", () => {
    expect(liftDecimals("lb")).toBe(1);
    expect(liftDecimals("kg")).toBe(2);
    // 55 kg is exactly 121.25 lb; 80 kg is 176.37 lb. The field shows what the rows show.
    expect(liftWeightValue(55, "lb")).toBe(121.3);
    expect(liftWeightValue(80, "lb")).toBe(176.4);
    expect(liftWeightValue(61.25, "kg")).toBe(61.25);
    expect(setText({ weightKg: 55, reps: 8 }, "back-squat", "Back squat", "lb")).toBe(`8 reps · ${liftWeightValue(55, "lb")} lb`);
    expect(formatTrackedWeight(80, "strength", false, "lb")).toBe(`${liftWeightValue(80, "lb")} lb`);
    expect(bestSetText({ exerciseId: "back-squat", name: "Back squat", sets: [{ weightKg: 80, reps: 5, done: true, setType: "working" }] }, "lb")).toBe("176.4 lb × 5");
  });

  test("display only: the stored kg round-trips through what was typed", () => {
    // A member who types the pounds they see gets those pounds back.
    expect(liftWeightValue(weightToKg(121.3, "lb"), "lb")).toBe(121.3);
    // The exact value is still there for stepping and plate maths.
    expect(weightValue(55, "lb", 2)).toBe(121.25);
  });

  test("a saved personal best is shown in the member's unit, at the same rounding", () => {
    expect(prInUnit("Back squat 55 kg × 8", "lb")).toBe("Back squat 121.3 lb × 8");
    expect(prInUnit("Back squat 55 kg × 8", "kg")).toBe("Back squat 55 kg × 8");
  });
});

describe("what the plates leave short", () => {
  test("pounds at the field's rounding, and nothing under a tenth", () => {
    expect(plateLeftoverText(3.53, "lb")).toBe("3.5");
    expect(plateLeftoverText(0.23, "lb")).toBe("0.2");
    expect(plateLeftoverText(0.04, "lb")).toBeNull();
    expect(plateLeftoverText(0, "lb")).toBeNull();
    // From a real set: 55 kg on a 45 lb bar.
    const { leftover } = platesPerSide(weightValue(55, "lb", 2), 45, "lb");
    expect(plateLeftoverText(leftover, "lb")).toBe(String(Math.round(leftover * 10) / 10));
  });

  test("kilos read exactly as before (the raw number)", () => {
    for (let kg = 20; kg <= 300; kg += 0.25) {
      const { leftover } = platesPerSide(kg, 20, "kg");
      expect(plateLeftoverText(leftover, "kg")).toBe(leftover > 0 ? String(leftover) : null);
    }
    expect(plateLeftoverText(1.25, "kg")).toBe("1.25");
  });
});

describe("the summary's lifted line agrees with Volume", () => {
  test("pounds: one unit on the screen", () => {
    const w = { volumeKg: 4913 };
    expect(formatTonnage(4913, "lb")).toBe("10,831 lb");
    expect(workoutComparison(w, LB)).toBe("You lifted 10,831 lb. That’s like lifting 4 small cars.");
    expect(workoutComparison(w, LB)).toContain(formatTonnage(4913, "lb"));
    expect(workoutComparison(w, LB)).not.toContain("kg");
  });

  test("kilos are unchanged", () => {
    expect(workoutComparison({ volumeKg: 4913 })).toBe("You lifted 4,913 kg. That’s like lifting 4 small cars.");
  });

  test("the object is picked from the stored kg, whatever the unit", () => {
    for (const kg of [150, 400, 2500, 6000, 13264]) {
      const metric = describeComparison({ volumeKg: kg });
      const pounds = describeComparison({ volumeKg: kg }, LB);
      expect({ object: pounds.object, count: pounds.count }).toEqual({ object: metric.object, count: metric.count });
    }
  });

  test("distance follows the member's unit too", () => {
    expect(workoutComparison({ volumeKg: 0, cardio: { distanceKm: 8 } })).toBe("You went 8 km. That’s 80 football pitches.");
    expect(workoutComparison({ volumeKg: 0, cardio: { distanceKm: 8 } }, MILES)).toBe("You went 4.97 mi. That’s 80 football pitches.");
  });
});

describe("share cards and Squad posts", () => {
  const workout = {
    id: "w1",
    date: "2026-12-20",
    title: "Lower",
    durationMin: 50,
    volumeKg: 4913,
    prs: ["Back squat 55 kg × 8"],
    exercises: [{ exerciseId: "back-squat", name: "Back squat", sets: [{ weightKg: 55, reps: 8, done: true, setType: "working" }] }],
  };

  test("a pounds card never says kg", () => {
    const card = shareCards({ workout, firstName: "Sam", age: 30, cores: null, today: "2026-12-20", streakDays: 0, units: LB });
    const words = JSON.stringify({ stats: card.stats, prs: card.prs, exercises: card.exercises, comparison: card.comparison.text });
    expect(words).not.toMatch(/\bkg\b/);
    expect(card.comparison.text).toContain(card.stats.find((s) => s.id === "volume")?.value ?? "missing");
  });

  test("a post's Volume is in the viewer's unit", () => {
    expect(postStats({ durationMin: 45, volumeKg: 8420, distanceKm: null, prs: [] }, LB)).toEqual([{ label: "Time", value: "45 min" }, { label: "Volume", value: formatTonnage(8420, "lb") }]);
    expect(postStats({ durationMin: 45, volumeKg: 8420, distanceKm: null, prs: [] })).toEqual([{ label: "Time", value: "45 min" }, { label: "Volume", value: "8,420 kg" }]);
    expect(postStats({ durationMin: 26, volumeKg: 0, distanceKm: 5, prs: [] }, MILES)[1]).toEqual({ label: "Distance", value: "3.11 mi" });
  });
});
