// Follow-ups 22: one water total for the day, one weight-range sentence, one name for the estimated one-rep max, the
// Body trend and the check-in saying what each measures, waist in inches with feet and inches, and the best lifts
// form's 0. The app's side is in apps/mobile/tests/follow-ups-22.test.ts.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildCores, CAN_FLUID_ML, canCountOf, canFluidMl, dayHydrationMl, hydrationTotalMl, waterTotalMl } from "../src/cores.ts";
import { trendChange, trendLine } from "../src/body-metrics.ts";
import { liveCores } from "../src/fuel.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { todayBrief } from "../src/today-brief.ts";
import { CANS, foodWith, GLASSES, hydrationGridHash } from "./fixtures/hydration-grid.mjs";
import { formatWater, formatWaterProgress } from "../src/water-units.ts";
import { checkEntry, checkTarget, METRIC_RANGES } from "../src/body-metrics.ts";
import { bodyTrendLine, trendSpan, trendSpanDays, entryErrorsIn, formatWaist, targetCheckIn, waistRangeLine, waistToCm, waistUnitFor, waistValue, weightRangeLine } from "../src/body-units.ts";
import { WEIGHT_RANGE_KG } from "../src/onboarding-flow.ts";
import { formatE1rm, formatWeight, kgToLb } from "../src/units.ts";
import { e1rmLine } from "../src/advanced-training.ts";
import { CHECKIN_WEEKS, weeklyCheckIn } from "../src/nutrition-checkin.ts";
import { customKindHint } from "../src/custom-exercises.ts";
import { knownLiftsFromForm, LIFT_SWAPS, liftErrorIn, liftSwapHint, revisedSwapWords } from "../src/muscle-map.ts";
import { formatNumber, t } from "../src/i18n.ts";

describe("1. one water total for the day", () => {
  const glasses = (...ml) => ml.map((amount_ml) => ({ amount_ml }));
  const cans = (qty) => [{ kind: "4core", qty }, { kind: "food", qty: 2 }];

  it("is every glass plus the water in that day's 4Core cans", () => {
    expect(dayHydrationMl(glasses(250, 500), cans(1))).toBe(750 + CAN_FLUID_ML);
    expect(dayHydrationMl(glasses(250, 500), cans(2))).toBe(750 + canFluidMl(cans(2)));
    expect(dayHydrationMl([], [])).toBe(0);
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

describe("1b. one water sum: unified where it is safe, pinned where game-sync replays", () => {
  it("buildCores and liveCores give exactly what they gave on main (45e1323), over a grid of glasses and cans", () => {
    // The hash of every buildCores and liveCores result over the grid, taken on main before buildCores called
    // hydrationTotalMl.
    expect(hydrationGridHash()).toBe("3469430d2334bcf07371ec31ba0efc8bd0c5a38b33d3c28b83af0298c8a7da33");
  });

  it("dayHydrationMl is the Hydration core's own sum", () => {
    for (const ml of GLASSES) {
      const rows = ml.map((amount_ml) => ({ amount_ml }));
      for (const cans of CANS) {
        const food = foodWith(cans);
        expect(dayHydrationMl(rows, food)).toBe(hydrationTotalMl(waterTotalMl(rows), canCountOf(food)));
        // liveCores (fuel.ts, which game-sync bundles, so not edited): its Hydration line is this figure.
        for (const liquidUnit of ["ml", "fl-oz"]) {
          const live = liveCores({ profile: JAKE_PROFILE, age: 30, entries: food, waterMl: waterTotalMl(rows), trainingDay: false, workoutLoggedToday: false, liquidUnit });
          expect(live.details.hydration).toBe(formatWaterProgress(dayHydrationMl(rows, food), live.targets.waterMl, liquidUnit));
        }
      }
    }
  });

  it("today-brief and game-replay, pinned to the same number", () => {
    for (const ml of GLASSES) {
      const rows = ml.map((amount_ml) => ({ amount_ml }));
      for (const cans of CANS) {
        const food = foodWith(cans).map((e) => ({ ...e, date: "2026-12-22" }));
        const want = dayHydrationMl(rows, food);
        // today-brief: its water line names the day's hydration through formatLiquid.
        const brief = todayBrief({ now: new Date(2026, 11, 22, 13), today: "2026-12-22", age: 30, joinedOn: "2026-11-01", plan: null, live: null, log: food, waterMl: waterTotalMl(rows), targets: { kcal: 2400, protein: 140, waterMl: 99999 }, sleepLogged: true, workedOutToday: false, waterEverLogged: true, energyUnit: "kcal", hideNumbers: false, formatLiquid: (v) => `<${v}>` });
        const water = brief.items.find((i) => i.id === "water");
        if (want > 0) expect(water?.title).toContain(`<${want}>`);
        // game-replay's water step (not edited: game-sync scores with it), written out as it reads on main.
        const replay = rows.reduce((sum, x) => sum + x.amount_ml, 0) + food.filter((l) => l.kind === "4core").reduce((sum, l) => sum + l.qty * CAN_FLUID_ML, 0);
        expect(replay).toBe(want);
      }
    }
    const src = readFileSync(join(import.meta.dir, "../src/game-replay.ts"), "utf8");
    expect(src).toContain("const water = waterSoFar.filter((x) => x.date === w.date).reduce((sum, x) => sum + x.ml, 0);");
    expect(src).toContain('const canFluid = foodsSoFar.filter((l) => l.date === w.date && l.kind === "4core").reduce((sum, l) => sum + l.qty * CAN_FLUID_ML, 0);');
    expect(src).toContain("if (water + canFluid >= targets.waterMl) {");
    expect(readFileSync(join(import.meta.dir, "../src/fuel.ts"), "utf8")).toContain('const canCount = input.entries.filter((e) => e.kind === "4core").reduce((n, e) => n + e.qty, 0);');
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

// The full trend line keeps its words together with no-break spaces; these checks read it with plain spaces.
const plainTrend = (...a) => bodyTrendLine(...a).replace(/\u00a0/g, " ");

describe("7. the Body trend and the check-in say what each measures", () => {
  const units = { weight: "lb", waist: "cm" };

  it("the trend card: a trend, down or up in words, to 0.1", () => {
    expect(plainTrend("weight", -0.372, units, 28)).toBe("Trend: down 0.8 lb a week over the last 4 weeks");
    expect(plainTrend("weight", 0.2, { ...units, weight: "kg" }, 28)).toBe("Trend: up 0.2 kg a week over the last 4 weeks");
    expect(plainTrend("weight", 0.04, units, 28)).toBe("Trend: steady over the last 4 weeks");
    expect(plainTrend("bodyFat", -0.31, units, 14)).toBe("Trend: down 0.3% a week over the last 2 weeks");
    expect(plainTrend("waist", -0.5, units, 7)).toBe("Trend: down 0.5 cm a week over the last week");
    expect(plainTrend("waist", -0.5, { ...units, waist: "in" }, 21)).toBe("Trend: down 0.2 in a week over the last 3 weeks");
    // Too small to show at 0.1 in inches: steady, never “down 0 in”.
    expect(plainTrend("waist", -0.1, { ...units, waist: "in" }, 7)).toBe("Trend: steady over the last week");
    for (const v of [-2.345, -0.06, 0.06, 1.99]) expect(plainTrend("weight", v, units, 28)).not.toMatch(/-|\+/);
  });

  it("names the span trendChange really used: readings 7, 14 and 28 days apart", () => {
    const TODAY = "2026-12-25";
    const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
    const pointsOver = (days) => trendLine([days, Math.round(days / 2), 0].map((b, i) => ({ date: back(b), value: 84 - i * 0.4 })));
    const line = (days) => {
      const points = pointsOver(days);
      const change = trendChange(points, TODAY);
      return plainTrend("weight", change.perWeek, { weight: "kg", waist: "cm" }, trendSpanDays(points, TODAY));
    };
    expect(trendSpanDays(pointsOver(7), TODAY)).toBe(7);
    expect(line(7)).toMatch(/^Trend: down [\d.]+ kg a week over the last week$/);
    expect(trendSpanDays(pointsOver(14), TODAY)).toBe(14);
    expect(line(14)).toMatch(/over the last 2 weeks$/);
    expect(trendSpanDays(pointsOver(28), TODAY)).toBe(28);
    expect(line(28)).toMatch(/over the last 4 weeks$/);
    // The reviews' cases: readings over 10 and 13 days. Days, never 4 weeks.
    expect(line(10)).toMatch(/over the last 10 days$/);
    expect(trendSpanDays(pointsOver(13), TODAY)).toBe(13);
    expect(line(13)).toMatch(/^Trend: down [\d.]+ kg a week over the last 13 days$/);
    // Older readings outside trendChange's 28 days do not stretch the span.
    expect(trendSpanDays(trendLine([60, 20, 10, 0].map((b) => ({ date: back(b), value: 84 }))), TODAY)).toBe(20);
    // Whole weeks only when the span is a whole number of weeks; “4 weeks” only at 28 days.
    for (let d = 7; d <= 28; d++) {
      expect(trendSpan(d)).toEqual(d % 7 === 0 ? { in: "weeks", count: d / 7 } : { in: "days", count: d });
      const words = plainTrend("weight", -0.5, { weight: "kg", waist: "cm" }, d);
      expect(words.endsWith("over the last 4 weeks")).toBe(d === 28);
      expect(plainTrend("weight", 0, { weight: "kg", waist: "cm" }, d)).toBe(d === 7 ? "Trend: steady over the last week" : d % 7 === 0 ? `Trend: steady over the last ${d / 7} weeks` : `Trend: steady over the last ${d} days`);
    }
    // Never under trendChange's own 7 days.
    expect(trendSpan(0)).toEqual({ in: "weeks", count: 1 });
    // trendChange itself is unchanged: the same two fields.
    expect(Object.keys(trendChange(pointsOver(14), TODAY))).toEqual(["change", "perWeek"]);
  });

  it("the check-in: its own 2 weeks, the same sign style and precision", () => {
    const TODAY = "2026-12-21";
    const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
    const intake = Array.from({ length: 14 }, (_, i) => ({ date: back(i + 1), kcal: 2500 }));
    const scales = (perWeek) => [14, 12, 10, 8, 6, 4, 2, 0].map((b) => ({ date: back(b), kg: Math.round((80 - (b / 7) * perWeek) * 10) / 10 }));
    // Going down 0.7 kg a week with a goal to gain: the goal's pace reads as a gain, never “a week up”.
    const r = weeklyCheckIn({ weighIns: scales(-0.7), intake, currentKcal: 2500, adjustedSoFar: 0, goal: "gain", targetPerWeekKg: 0.25, sex: "male", age: 30, today: TODAY, weightUnit: "lb" });
    expect(r.reason).toMatch(/^Over the last 2 weeks, your weight was down about 1\.5 lb a week, but your goal is to gain 0\.\d lb a week\./);
    // The decision is untouched: the same change and pace as the kilo run.
    const kg = weeklyCheckIn({ weighIns: scales(-0.7), intake, currentKcal: 2500, adjustedSoFar: 0, goal: "gain", targetPerWeekKg: 0.25, sex: "male", age: 30, today: TODAY });
    expect({ ...r, reason: "" }).toEqual({ ...kg, reason: "" });
    expect(kg.reason).toContain("was down about 0.7 kg a week");
    // Up and steady, in the same neutral words (never “lost” or “gained”).
    expect(weeklyCheckIn({ weighIns: scales(0.5), intake, currentKcal: 2500, adjustedSoFar: 0, goal: "gain", targetPerWeekKg: 0.25, sex: "male", age: 30, today: TODAY }).reason).toMatch(/^Over the last 2 weeks, your weight was up about 0\.5 kg a week[.,]/);
    expect(weeklyCheckIn({ weighIns: scales(0), intake, currentKcal: 2500, adjustedSoFar: 0, goal: "gain", targetPerWeekKg: 0.25, sex: "male", age: 30, today: TODAY }).reason).toMatch(/^Over the last 2 weeks, your weight held steady[.,]/);
    // Fuel and body follow-ups: the trend and the goal are one sentence (checkInTrendLine), which the other lines open with.
    expect(t("plan:checkIn.onTrack", { trend: "X" })).toContain(`Over the last ${CHECKIN_WEEKS} weeks, your weight X.`);
    for (const key of ["trendOnPace", "trendOffPace"]) expect(t(`plan:checkIn.${key}`, { trend: "X", goal: "Y" })).toContain(`Over the last ${CHECKIN_WEEKS} weeks, your weight X,`);
    for (const key of ["onTrack", "trendOnPace", "trendOffPace", "raise", "lower", "keepEatUp", "keepEatLess"]) {
      expect(t(`plan:checkIn.${key}`, { trend: "X", goal: "Y", trendLine: "Z" })).not.toMatch(/you lost|you gained/);
    }
  });

  it("Body metrics says why the two rates can differ, with the check-in's own weeks", () => {
    expect(CHECKIN_WEEKS).toBe(2);
    expect(t("screens:body.checkInBasis", { count: CHECKIN_WEEKS })).toBe("Your check-in uses the last 2 weeks. The trend line smooths out daily ups and downs, so the two can differ.");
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
  it("says a 0 is not a weight, in either unit (Progress and Train settings)", () => {
    const zero = knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat;
    expect(liftErrorIn(zero, "lb", "0")).toBe("Enter a weight above 0.");
    expect(liftErrorIn(zero, "kg", "0")).toBe("Enter a weight above 0.");
  });

  it("onboarding keeps main's words for the same 0: it calls liftErrorIn without the typed weight", () => {
    const zero = knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat;
    expect(liftErrorIn(zero, "lb")).toBe("Enter a weight in lb.");
    expect(liftErrorIn(zero, "kg")).toBe("Enter a weight in kg.");
  });

  it("other weight mistakes read as before", () => {
    const big = knownLiftsFromForm({ squat: { weight: "600", reps: "5" } }).errors.squat;
    expect(liftErrorIn(big, "kg", "600")).toBe("Enter a weight in kg.");
    expect(liftErrorIn(big, "lb", "600")).toBe("Enter a weight in lb.");
    const none = knownLiftsFromForm({ squat: { weight: "", reps: "5" } }).errors.squat;
    expect(liftErrorIn(none, "lb", "")).toBe("Enter a weight in lb.");
    expect(liftErrorIn(t("train:muscleMap.enterTheAddedWeightOr"), "lb", "0")).toBe(t("train:muscleMap.enterTheAddedWeightOr"));
  });

  it("the Assisted hint says how much the machine helps (New exercise, Progress and Train settings)", () => {
    expect(customKindHint("assisted", "lb")).toBe("Log reps, and how much the machine or band helps, in lb. Your bodyweight minus that help is the load.");
    const assisted = LIFT_SWAPS["pull-up"].find((s) => s.exerciseId === "assisted-pullup");
    expect(revisedSwapWords(assisted, "lb")).toEqual({ hint: "How much the machine helps, in lb", estimate: "Your bodyweight minus that help is the load you pull." });
    expect(t("screens:progress.bestLiftsForm.aRoughGuideNotA", { line: revisedSwapWords(assisted, "lb").estimate })).toBe("Your bodyweight minus that help is the load you pull. A rough guide, not a test.");
    // Other swaps read as before.
    for (const swaps of Object.values(LIFT_SWAPS)) for (const s of swaps.filter((x) => x.exerciseId !== "assisted-pullup")) expect(revisedSwapWords(s, "lb")).toEqual({ hint: liftSwapHint(s, "lb"), estimate: s.estimate });
  });

  it("onboarding keeps main's Assisted words", () => {
    const assisted = LIFT_SWAPS["pull-up"].find((s) => s.exerciseId === "assisted-pullup");
    expect(liftSwapHint(assisted, "lb")).toBe("The help, in lb");
    expect(assisted.estimate).toBe("Your bodyweight less the help is taken as the load you pull.");
  });
});

describe("the second screen check's wording", () => {
  it("the water hint names water, as the can above it cannot be removed there", () => {
    expect(t("screens:tabs.fuel.tapAnEntryToRemove")).toBe("Tap a water entry to remove it.");
    expect(t("screens:tabs.fuel.removesThisEntry")).toBe("Removes this water entry. You can undo it.");
  });

  it("the muscle sheet writes the ratio with a times sign", () => {
    expect(t("screens:progress.muscleRegion.liftLine", { weight: "223 lb", ratio: "1.21", source: "21 Dec" })).toBe("Est. 1RM 223 lb, 1.21 × bodyweight. 21 Dec.");
  });
});

describe("fix round 2: Today's short trend, and no-break spaces in the full line", () => {
  const kg = { weight: "kg", waist: "cm" };
  const lb = { weight: "lb", waist: "in" };

  it("Today's short form: the same figure and words, with no span, in each unit", () => {
    expect(bodyTrendLine("weight", -0.372, lb, 13, { short: true })).toBe("Trend: down 0.8 lb a week");
    expect(bodyTrendLine("weight", 0.23, lb, 28, { short: true })).toBe("Trend: up 0.5 lb a week");
    expect(bodyTrendLine("weight", 0.01, lb, 7, { short: true })).toBe("Trend: steady");
    expect(bodyTrendLine("weight", -0.8, kg, 13, { short: true })).toBe("Trend: down 0.8 kg a week");
    expect(bodyTrendLine("weight", 0.5, kg, 28, { short: true })).toBe("Trend: up 0.5 kg a week");
    expect(bodyTrendLine("weight", -0.04, kg, 14, { short: true })).toBe("Trend: steady");
    // Every span gives the same short line, and the figure is the full line's own.
    for (const unit of [kg, lb]) for (const v of [-2.2, -0.6, 0, 0.3, 1.4]) for (let d = 7; d <= 28; d++) {
      const short = bodyTrendLine("weight", v, unit, d, { short: true });
      expect(short).toBe(bodyTrendLine("weight", v, unit, 7, { short: true }));
      expect(short).not.toMatch(/over the last|\u00a0/);
      expect(plainTrend("weight", v, unit, d).startsWith(short.replace(/ a week$/, ""))).toBe(true);
    }
  });

  it("the longest realistic short line is no longer than main's line was long, give or take 11 characters", () => {
    // Main's Today line: “-0.82 lb a week”. The short form at 2.2 kg (4.9 lb) a week, far past a safe pace.
    const longest = Math.max(...[kg, lb].flatMap((u) => [-2.2, 2.2].map((v) => bodyTrendLine("weight", v, u, 28, { short: true }).length)));
    expect(longest).toBeLessThanOrEqual("-0.82 lb a week".length + 11);
  });

  it("the full line keeps the figure with its unit and the count with its word", () => {
    expect(bodyTrendLine("weight", -0.372, lb, 13)).toBe("Trend: down 0.8\u00a0lb a week over the last 13\u00a0days");
    expect(bodyTrendLine("weight", 0.2, kg, 28)).toBe("Trend: up 0.2\u00a0kg a week over the last 4\u00a0weeks");
    expect(bodyTrendLine("waist", -0.5, lb, 7)).toBe("Trend: down 0.2\u00a0in a week over the last\u00a0week");
    expect(bodyTrendLine("bodyFat", -0.31, kg, 14)).toBe("Trend: down 0.3% a week over the last 2\u00a0weeks");
    expect(bodyTrendLine("weight", 0, kg, 10)).toBe("Trend: steady over the last 10\u00a0days");
  });
});

// formatWeight is the trend card's own formatter, so the trend reads as the weight above it.
it("the trend uses the weight formatter", () => {
  expect(plainTrend("weight", -1, { weight: "kg", waist: "cm" }, 28)).toContain(formatWeight(1, "kg", 1));
});
