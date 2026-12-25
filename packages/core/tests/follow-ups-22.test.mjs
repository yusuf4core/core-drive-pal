// Follow-ups 22: one water total for the day, one weight-range sentence, one name for the estimated one-rep max, the
// Body trend and the check-in saying what each measures, waist in inches with feet and inches, and the best lifts
// form's 0. The app's side is in apps/mobile/tests/follow-ups-22.test.ts.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildCores, CAN_FLUID_ML, canFluidMl, dayHydrationMl } from "../src/cores.ts";
import { formatWater, formatWaterProgress } from "../src/water-units.ts";
import { checkEntry, checkTarget, METRIC_RANGES } from "../src/body-metrics.ts";
import { bodyTrendLine, entryErrorsIn, formatWaist, targetCheckIn, waistRangeLine, waistToCm, waistUnitFor, waistValue, weightRangeLine } from "../src/body-units.ts";
import { WEIGHT_RANGE_KG } from "../src/onboarding-flow.ts";
import { formatE1rm, formatWeight, kgToLb } from "../src/units.ts";
import { e1rmLine } from "../src/advanced-training.ts";
import { weeklyCheckIn } from "../src/nutrition-checkin.ts";
import { customKindHint } from "../src/custom-exercises.ts";
import { knownLiftsFromForm, liftErrorIn } from "../src/muscle-map.ts";
import { formatNumber, t } from "../src/i18n.ts";

describe("1. one water total for the day", () => {
  const glasses = (...ml) => ml.map((amount_ml) => ({ amount_ml }));
  const cans = (qty) => [{ kind: "4core", qty }, { kind: "food", qty: 2 }];

  it("is every glass plus the water in that day's 4Core cans", () => {
    expect(dayHydrationMl(glasses(250, 500), cans(1))).toBe(750 + CAN_FLUID_ML);
    expect(dayHydrationMl(glasses(250, 500), cans(2))).toBe(750 + canFluidMl(cans(2)));
    expect(dayHydrationMl([], [])).toBe(0);
    expect(dayHydrationMl(glasses(250, Number.NaN), [])).toBe(250);
  });

  it("is the Hydration core's own figure", () => {
    const water = glasses(2070, 250, 500);
    const base = { kcal: 0, protein: 0, kcalTarget: 2500, proteinTarget: 150, waterTargetMl: 3500, sleepHours: 0, readinessScore: 0, trainingDay: false, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, liquidUnit: "fl-oz" };
    const hydration = buildCores({ ...base, waterMl: 2820, canCount: 1 }).find((c) => c.id === "hydration");
    expect(hydration.detail).toBe(formatWaterProgress(dayHydrationMl(water, cans(1)), 3500, "fl-oz"));
  });

  it("+ Log now shows what Fuel shows (the review's day: 85 against 96 fl oz)", () => {
    // About 85 fl oz of glasses and one can: + Log used to leave the can out.
    const water = glasses(2070, 250, 200);
    expect(formatWater(water.reduce((n, w) => n + w.amount_ml, 0), "fl-oz")).toBe("85 fl oz");
    expect(formatWater(dayHydrationMl(water, cans(1)), "fl-oz")).toBe("96 fl oz");
    // Metric, the same day: 2.52 L before, 2.85 L now, as Fuel has always said.
    expect(formatWater(dayHydrationMl(water, cans(1)), "ml")).toBe("2.85 L");
  });

  it("a day with no cans reads exactly as before, in both units", () => {
    for (const ml of [[], [250], [250, 500], [2070, 237, 503], [1000, 1000, 330]]) {
      for (const unit of ["ml", "fl-oz"]) expect(formatWater(dayHydrationMl(glasses(...ml), []), unit)).toBe(formatWater(ml.reduce((a, b) => a + b, 0), unit));
    }
  });
});

describe("2. the total is the stored total, converted once", () => {
  it("each glass reads from its own amount, the total from the sum", () => {
    // Two 250 ml glasses read 8 fl oz each; together they are 500 ml, which is 17 fl oz, not 16.
    expect(formatWater(250, "fl-oz")).toBe("8 fl oz");
    expect(formatWater(dayHydrationMl([{ amount_ml: 250 }, { amount_ml: 250 }], []), "fl-oz")).toBe("17 fl oz");
    // Typed in fl oz, each entry is kept to the nearest ml, so typed figures add up: 70 + 8 + 17 is 95.
    const typed = [70, 8, 17].map((oz) => ({ amount_ml: Math.round(oz * 29.5735295625) }));
    expect(formatWater(dayHydrationMl(typed, []), "fl-oz")).toBe("95 fl oz");
  });
});

describe("4. one sentence for the weight range", () => {
  it("names the unit, in kilos and pounds", () => {
    expect(weightRangeLine("kg")).toBe("Enter a weight from 30 kg to 300 kg.");
    expect(weightRangeLine("lb")).toBe("Enter a weight from 67 lb to 661 lb.");
    // Log weight checks the same range.
    expect([...WEIGHT_RANGE_KG]).toEqual([...METRIC_RANGES.weight]);
  });

  it("Add reading and Target use it; the decisions are checkEntry's and checkTarget's", () => {
    const low = { date: "2026-12-21", weightKg: 20 };
    expect(checkEntry(low, 30).errors.weight).toBe("Between 30 and 300.");
    expect(entryErrorsIn(low, checkEntry(low, 30), "kg")).toEqual({ weight: "Enter a weight from 30 kg to 300 kg." });
    const target = checkTarget({ goal: "maintain", targetKg: 400, targetDate: null, currentKg: 80, heightCm: 180, age: 30, today: "2026-12-21" });
    expect(targetCheckIn(target, "kg")).toMatchObject({ ok: false, reason: "out-of-range", message: "Enter a weight from 30 kg to 300 kg." });
    // The safety refusals are untouched, in both units.
    for (const t2 of [{ goal: "lose", targetKg: 45, currentKg: 80, heightCm: 180, age: 30 }, { goal: "lose", targetKg: 70, currentKg: 80, heightCm: 170, age: 16 }]) {
      const check = checkTarget({ targetDate: null, today: "2026-12-21", ...t2 });
      expect(check.ok).toBe(false);
      expect(targetCheckIn(check, "kg")).toBe(check);
      expect(targetCheckIn(check, "lb")).toBe(check);
    }
  });
});

describe("5. one name for the estimated one-rep max", () => {
  const dir = join(import.meta.dir, "../languages/en-GB");
  const values = (o) => (typeof o === "string" ? [o] : Array.isArray(o) ? o.flatMap(values) : Object.values(o).flatMap(values));
  const all = readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => values(JSON.parse(readFileSync(join(dir, f), "utf8"))));

  it("never says e1RM or Estimated 1RM", () => {
    expect(all.filter((v) => /e1RM|Estimated 1RM|estimated 1RM|1RM \(Estimated/.test(v))).toEqual([]);
  });

  it("is “Estimated one-rep max” where there is room and “Est. 1RM” where there is not", () => {
    expect(t("plan:advancedTraining.estimated1rmE1rm")).toBe("Estimated one-rep max (est. 1RM)");
    expect(t("plan:advancedTraining.theMostYouCouldLift")).toMatch(/^The most you could lift once/);
    expect(t("common:glossary.n1rmEstimatedMax")).toBe("Est. 1RM (estimated one-rep max)");
    expect(t("screens:library.id.estimated1rm")).toBe("Estimated one-rep max");
    expect(e1rmLine({ kg: 100, changeKg: null })).toBe("Est. 1RM 100 kg");
    expect(t("screens:session.dayId.e1rmLogASetOf")).toBe("Est. 1RM: log a set of 10 reps or fewer to see it");
  });
});

describe("6. the estimated one-rep max has a thousands separator", () => {
  it("in pounds over 1,000", () => {
    expect(formatE1rm(500, "lb")).toBe("1,102 lb");
    expect(e1rmLine({ kg: 500, changeKg: null }, "lb")).toBe("Est. 1RM 1,102 lb");
    expect(e1rmLine({ kg: 1000, changeKg: 500 }, "lb")).toBe(`Est. 1RM 2,205 lb, up ${formatNumber(2205 - Math.round(kgToLb(500)))} lb on the 4 weeks before`);
  });

  it("kilos under 1,000 read exactly as before", () => {
    for (let kg = 1; kg < 1000; kg += 7) expect(formatE1rm(kg, "kg")).toBe(`${Math.round(kg)} kg`);
  });
});

describe("7. the Body trend and the check-in say what each measures", () => {
  const units = { weight: "lb", waist: "cm" };

  it("the trend card: down or up in words, to 0.1, over the last 4 weeks", () => {
    expect(bodyTrendLine("weight", -0.372, units)).toBe("Down 0.8 lb a week over the last 4 weeks");
    expect(bodyTrendLine("weight", 0.2, { ...units, weight: "kg" })).toBe("Up 0.2 kg a week over the last 4 weeks");
    expect(bodyTrendLine("weight", 0.04, units)).toBe("Steady over the last 4 weeks");
    expect(bodyTrendLine("bodyFat", -0.31, units)).toBe("Down 0.3% a week over the last 4 weeks");
    expect(bodyTrendLine("waist", -0.5, units)).toBe("Down 0.5 cm a week over the last 4 weeks");
    expect(bodyTrendLine("waist", -0.5, { ...units, waist: "in" })).toBe("Down 0.2 in a week over the last 4 weeks");
    // Too small to show at 0.1 in inches: steady, never “Down 0 in”.
    expect(bodyTrendLine("waist", -0.1, { ...units, waist: "in" })).toBe("Steady over the last 4 weeks");
    for (const v of [-2.345, -0.06, 0.06, 1.99]) expect(bodyTrendLine("weight", v, units)).not.toMatch(/-|\+/);
  });

  it("the check-in: its own 2 weeks, the same sign style and precision", () => {
    const TODAY = "2026-12-21";
    const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
    const intake = Array.from({ length: 14 }, (_, i) => ({ date: back(i + 1), kcal: 2500 }));
    const scales = (perWeek) => [14, 12, 10, 8, 6, 4, 2, 0].map((b) => ({ date: back(b), kg: Math.round((80 - (b / 7) * perWeek) * 10) / 10 }));
    // Going down 0.7 kg a week with a goal to gain: the goal's pace reads as a gain, never “a week up”.
    const r = weeklyCheckIn({ weighIns: scales(-0.7), intake, currentKcal: 2500, adjustedSoFar: 0, goal: "gain", targetPerWeekKg: 0.25, sex: "male", age: 30, today: TODAY, weightUnit: "lb" });
    expect(r.reason).toMatch(/^Over the last 2 weeks, your weight was down 1\.5 lb a week\. Your goal needs a gain of 0\.\d lb a week\./);
    // The decision is untouched: the same change and pace as the kilo run.
    const kg = weeklyCheckIn({ weighIns: scales(-0.7), intake, currentKcal: 2500, adjustedSoFar: 0, goal: "gain", targetPerWeekKg: 0.25, sex: "male", age: 30, today: TODAY });
    expect({ ...r, reason: "" }).toEqual({ ...kg, reason: "" });
    expect(kg.reason).toContain("down 0.7 kg a week");
  });
});

describe("8. waist follows the height setting", () => {
  it("inches with feet and inches, cm otherwise", () => {
    expect(waistUnitFor("ft-in")).toBe("in");
    expect(waistUnitFor("cm")).toBe("cm");
  });

  it("converts for show and back, and stores cm to 0.1", () => {
    expect(waistValue(81.3, "in")).toBe(32);
    expect(waistToCm(32, "in")).toBe(81.3);
    expect(waistValue(81.3, "cm")).toBe(81.3);
    expect(waistToCm(81.3, "cm")).toBe(81.3);
    for (let inches = 16; inches <= 78; inches += 0.5) expect(waistValue(waistToCm(inches, "in"), "in")).toBe(inches);
  });

  it("cm reads exactly as before", () => {
    for (const v of [40, 81.3, 99.95, 200]) expect(formatWaist(v, "cm")).toBe(`${formatNumber(v, { maximumFractionDigits: 1 })} cm`);
    expect(formatWaist(81.3, "in")).toBe("32 in");
  });

  it("an out-of-range waist names the range in inches; under 18 is still refused", () => {
    expect(waistRangeLine()).toBe("Enter a waist from 16 in to 78 in.");
    const low = { date: "2026-12-21", waistCm: waistToCm(10, "in") };
    expect(entryErrorsIn(low, checkEntry(low, 30), "kg", "in")).toEqual({ waist: "Enter a waist from 16 in to 78 in." });
    expect(entryErrorsIn(low, checkEntry(low, 30), "kg", "cm")).toEqual({ waist: "Between 40 and 200." });
    const youth = { date: "2026-12-21", waistCm: waistToCm(30, "in") };
    expect(entryErrorsIn(youth, checkEntry(youth, 16), "kg", "in")).toEqual({ waist: t("plan:bodyMetrics.notUnder18") });
    // 16 in and 78 in are both accepted.
    for (const inches of [16, 78]) expect(checkEntry({ date: "2026-12-21", waistCm: waistToCm(inches, "in") }, 30).ok).toBe(true);
  });
});

describe("9. the best lifts form", () => {
  it("says a 0 is not a weight, in either unit", () => {
    const zero = knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat;
    expect(liftErrorIn(zero, "lb", "0")).toBe("Enter a weight above 0.");
    expect(liftErrorIn(zero, "kg", "0")).toBe("Enter a weight above 0.");
  });

  it("other weight mistakes read as before", () => {
    const big = knownLiftsFromForm({ squat: { weight: "600", reps: "5" } }).errors.squat;
    expect(liftErrorIn(big, "kg", "600")).toBe("Enter a weight in kg.");
    expect(liftErrorIn(big, "lb", "600")).toBe("Enter a weight in lb.");
    const none = knownLiftsFromForm({ squat: { weight: "", reps: "5" } }).errors.squat;
    expect(liftErrorIn(none, "lb", "")).toBe("Enter a weight in lb.");
    expect(liftErrorIn(t("train:muscleMap.enterTheAddedWeightOr"), "lb", "0")).toBe(t("train:muscleMap.enterTheAddedWeightOr"));
  });

  it("the Assisted hint says what the help is", () => {
    expect(customKindHint("assisted", "lb")).toBe("Log reps and the help in lb. Your bodyweight less the help is the load.");
    expect(t("train:muscleMap.yourBodyweightLessTheHelp")).toContain("Your bodyweight less the help");
  });
});

// formatWeight is the trend card's own formatter, so the trend reads as the weight above it.
it("the trend uses the weight formatter", () => {
  expect(bodyTrendLine("weight", -1, { weight: "kg", waist: "cm" })).toContain(formatWeight(1, "kg", 1));
});
