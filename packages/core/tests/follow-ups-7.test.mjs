// Follow-ups 7: faults first-time-member tests found on main. One describe per item.
import { describe, expect, test } from "bun:test";
import { activityBasis, activityBasisLine, activityEntry } from "../src/activities.ts";
import { buildCores } from "../src/cores.ts";
import { macroBoxColumns, TOAST_HEIGHT, TOAST_LIFT, toastClearPadding, toastName, toastStacked } from "../src/display.ts";
import { foodLoggedToast, logStartsStreak } from "../src/food-toast.ts";
import { copyMenu, dayLabel, liveCores, pastMeals, waterAddDisabled } from "../src/fuel.ts";
import { HISTORY_FIRST_READ_WAIT_MS, historyFirstRead, historyFirstReadError } from "../src/history-pages.ts";
import { t } from "../src/i18n.ts";
import { buildOnboardingResult, defaultOnboardingAnswers } from "../src/onboarding-flow.ts";
import { ownSessionEntry } from "../src/own-sessions.ts";
import { historyRows } from "../src/train.ts";
import { liquidToMl } from "../src/units.ts";
import { formatWater, formatWaterProgress, litresFigure, shownWaterTotal, spokenVolumes, spokenWater, spokenWaterProgress, spokenWaterUnit } from "../src/water-units.ts";

describe("1. one rule for water amounts and targets", () => {
  test("ml under a litre, litres from a litre with up to two decimals, never a rounded tenth", () => {
    expect(formatWater(250)).toBe("250 ml");
    expect(formatWater(999)).toBe("999 ml");
    expect(formatWater(1000)).toBe("1 L");
    expect(formatWater(1250)).toBe("1.25 L");
    expect(formatWater(2800)).toBe("2.8 L");
    expect(formatWater(3000)).toBe("3 L");
    expect(formatWater(250)).not.toBe("0.3 L");
    expect(formatWater(-5)).toBe("0 ml");
    expect(formatWater(Number.NaN)).toBe("0 ml");
  });

  test("whole fluid ounces with the fl oz setting, and never ml or L", () => {
    expect(formatWater(250, "fl-oz")).toBe("8 fl oz");
    expect(formatWater(3000, "fl-oz")).toBe("101 fl oz");
    for (let oz = 2; oz <= 67; oz++) expect(formatWater(liquidToMl(oz, "fl-oz"), "fl-oz")).toBe(`${oz} fl oz`);
  });

  test("the toast, the card, the sheet and + Log all write the same glass the same way", () => {
    const glass = formatWater(250);
    expect(t("screens:data.fuel.addedWater", { amount: glass })).toBe("Added 250 ml water");
    expect(formatWaterProgress(250, 3000)).toBe("250 ml of 3 L");
    expect(t("screens:log.index.ofToday", { total: formatWater(250), target: formatWater(3000) })).toBe("250 ml of 3 L today");
    expect(t("screens:log.water.ofTarget", { target: formatWater(3000) })).toBe("of 3 L today");
    expect(formatWaterProgress(250, 3000, "fl-oz")).toBe("8 fl oz of 101 fl oz");
  });

  test("the Hydration core line and short status follow the rule and the Units setting", () => {
    const inputs = { kcal: 0, kcalTarget: 2000, protein: 0, proteinTarget: 100, waterMl: 250, waterTargetMl: 3000, canCount: 0, trainingDay: false, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, sleepHours: 0, readinessScore: 0 };
    const hydration = (extra) => buildCores({ ...inputs, ...extra }).find((c) => c.id === "hydration");
    expect(hydration({}).detail).toBe("250 ml of 3 L");
    expect(hydration({}).shortStatus).toBe("250 ml");
    expect(hydration({ liquidUnit: "fl-oz" }).detail).toBe("8 fl oz of 101 fl oz");
    expect(hydration({ waterMl: 1250 }).detail).toBe("1.25 L of 3 L");
  });

  test("liveCores passes the unit through and leaves the target alone", () => {
    const profile = { goal: "fitness", sex: "male", heightCm: 180, weightKg: 0, activity: "moderate" };
    const base = { profile, age: 30, entries: [], waterMl: 250, trainingDay: false, workoutLoggedToday: false, sleep: null };
    const ml = liveCores(base);
    const oz = liveCores({ ...base, liquidUnit: "fl-oz" });
    expect(oz.targets.waterMl).toBe(ml.targets.waterMl);
    expect(ml.details.hydration).toBe(`250 ml of ${formatWater(ml.targets.waterMl)}`);
    expect(oz.details.hydration).toContain("fl oz");
  });

  test("onboarding writes its litres as the rule rounds them", () => {
    expect(litresFigure(2850)).toBe("2.85");
    expect(litresFigure(3000)).toBe("3");
    const plan = buildOnboardingResult({ ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "2000" }, goal: "build", experience: "intermediate", equipment: "gym", sex: "male", heightCm: "182", weightKg: "84", trainingDays: 4 }, new Date("2026-12-20T12:00:00Z"));
    const hydration = plan.cores.find((c) => c.id === "hydration");
    expect(hydration.target).toBe(t("plan:onboardingFlow.lADay", { litres: litresFigure(plan.targets.waterMl) }));
  });
});

describe("2. the food-logged toast at the largest text size", () => {
  test("a long food name is cut with “…”, a short one is whole", () => {
    expect(toastName("Porridge oats")).toBe("Porridge oats");
    const long = "Chicken, bacon and avocado club sandwich on sourdough";
    expect(toastName(long).endsWith("…")).toBe(true);
    expect([...toastName(long)].length).toBeLessThanOrEqual(24);
    expect(toastName("  Oats  ")).toBe("Oats");
  });

  test("the name is cut, never the action words", () => {
    const line = foodLoggedToast({ names: ["Chicken, bacon and avocado club sandwich on sourdough"], label: "Breakfast", startsStreak: false });
    expect(line.endsWith(" logged to Breakfast")).toBe(true);
    expect(foodLoggedToast({ names: ["a", "b", "c"], label: "Lunch", startsStreak: false })).toBe("3 items logged to Lunch");
  });

  test("Undo goes under the words from the accessibility text sizes", () => {
    expect(toastStacked(1)).toBe(false);
    expect(toastStacked(1.35)).toBe(true);
    expect(toastStacked(3.1)).toBe(true);
  });
});

// 3. (the number pad's floating key) is in its own pull request: it changes the shared keyboard code.

describe("4. macro boxes show whole numbers at every text size", () => {
  test("four to a row, then two, then one", () => {
    expect(macroBoxColumns(1)).toBe(4);
    expect(macroBoxColumns(1.12)).toBe(4);
    expect(macroBoxColumns(1.24)).toBe(2);
    expect(macroBoxColumns(1.65)).toBe(2);
    expect(macroBoxColumns(2.5)).toBe(1);
    expect(macroBoxColumns(3.1)).toBe(1);
  });
});

describe("1. a total under its target never reads as met", () => {
  test("just under the target, the total is rounded down, below the target's figure", () => {
    expect(formatWaterProgress(2995, 3000)).toBe("2.99 L of 3 L");
    expect(formatWaterProgress(2999, 3000)).toBe("2.99 L of 3 L");
    // Seen on screen: 2,645 ml against a 2.65 L target read “2.65 L” on Fuel and + Log, “2.64 L” on the core line.
    expect(formatWaterProgress(2645, 2650)).toBe("2.64 L of 2.65 L");
    expect(formatWater(shownWaterTotal(2645, 2650))).toBe("2.64 L");
    expect(spokenWater(shownWaterTotal(2645, 2650))).toBe("2.64 litres");
    expect(formatWater(shownWaterTotal(2650, 2650))).toBe("2.65 L");
    expect(formatWaterProgress(2928, 2940, "fl-oz")).toBe("98 fl oz of 99 fl oz");
    expect(formatWaterProgress(999.6, 1000)).toBe("999 ml of 1 L");
    expect(spokenWaterProgress(2995, 3000)).toBe("2.99 litres of 3 litres");
  });
  test("met, or over, reads as met; every other total is written as formatWater writes it", () => {
    expect(formatWaterProgress(3000, 3000)).toBe("3 L of 3 L");
    expect(formatWaterProgress(3004, 3000)).toBe("3 L of 3 L");
    expect(formatWaterProgress(2940, 2940, "fl-oz")).toBe("99 fl oz of 99 fl oz");
    expect(formatWaterProgress(2994, 3000)).toBe("2.99 L of 3 L");
    expect(formatWaterProgress(1255, 3000)).toBe("1.26 L of 3 L");
    expect(formatWaterProgress(250, 3000)).toBe("250 ml of 3 L");
    expect(formatWaterProgress(0, 3000)).toBe("0 ml of 3 L");
  });
  test("over every target from 1.5 to 5 L, a total under it never shows the target's figure, and a met one always does", () => {
    const figure = (text) => text.split(" of ");
    for (let target = 1500; target <= 5000; target += 7) {
      for (const unit of ["ml", "fl-oz"]) {
        for (const total of [target - 1, target - 5, target - 15, target - 30, target]) {
          const [shown, of] = figure(formatWaterProgress(total, target, unit));
          if (total < target) expect(`${total}/${target} ${unit}: ${shown === of}`).toBe(`${total}/${target} ${unit}: false`);
          else expect(shown).toBe(of);
        }
      }
    }
  });
  test("what counts as met does not change: Hydration still closes on the real amount", () => {
    const hydration = (waterMl) => buildCores({ kcal: 0, kcalTarget: 2000, protein: 0, proteinTarget: 100, waterMl, waterTargetMl: 3000, canCount: 0, trainingDay: false, workoutLoggedToday: false, restDayLogged: false, sessionTime: null, sleepHours: 0, readinessScore: 0 }).find((c) => c.id === "hydration");
    expect(hydration(2995).detail).toBe("2.99 L of 3 L");
    expect(hydration(2995).closed).toBe(false);
    expect(hydration(3000).closed).toBe(true);
  });
});

describe("5. plain words for sessions without sets and for activity estimates", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  test("a class or club run logged in minutes never reads “1 set”", () => {
    const own = ownSessionEntry({ id: "o", exerciseId: "sport-boxing", title: "Boxing class", minutes: 45, effort: "hard", date: "2026-12-19", now: now.getTime(), programme: null, day: null, week: 1 });
    const detail = historyRows([own], now)[0].detail;
    expect(detail).not.toMatch(/\bset/);
    expect(detail).toContain("45 min");
  });

  test("an activity from Log activity never reads “1 set”", () => {
    const act = activityEntry({ id: "a", activityId: "walk", minutes: 30, effort: "easy", kcal: 50, date: "2026-12-19", now: now.getTime(), programme: null, day: null, week: 1 });
    expect(historyRows([act], now)[0].detail).not.toMatch(/\bset/);
  });

  test("a strength workout still counts its working sets", () => {
    const sets = [1, 2, 3].map(() => ({ weightKg: 60, reps: 8, rpe: 8, done: true, setType: "working" }));
    const lift = { id: "l", date: "2026-12-19", week: 1, programmeId: "p", dayId: "d", title: "Upper", durationMin: 50, volumeKg: 1440, prs: [], exercises: [{ exerciseId: "barbell-bench-press", name: "Bench press", isLower: false, sets }] };
    expect(historyRows([lift], now)[0].detail).toContain("3 sets");
  });

  test("minutes items inside a mixed workout (plan cardio such as run-minutes) are not counted as sets either", () => {
    const working = [1, 2, 3].map(() => ({ weightKg: 60, reps: 8, rpe: 8, done: true, setType: "working" }));
    const mixed = { id: "m", date: "2026-12-19", week: 1, programmeId: "p", dayId: "d", title: "Hybrid", durationMin: 60, volumeKg: 1440, prs: [], exercises: [
      { exerciseId: "barbell-bench-press", name: "Bench press", isLower: false, sets: working },
      { exerciseId: "run-minutes", name: "Run for Time", isLower: true, sets: [{ weightKg: 0, reps: 20, rpe: 6, done: true, setType: "working" }] },
    ] };
    expect(historyRows([mixed], now)[0].detail).toContain("3 sets");
    expect(historyRows([mixed], now)[0].detail).not.toContain("4 sets");
  });

  test("the activity estimate line has no MET", () => {
    const saved = activityBasisLine(activityBasis("walk", "easy", 80));
    const typical = activityBasisLine(activityBasis("walk", "easy", null));
    for (const line of [saved, typical]) {
      expect(line).not.toMatch(/MET/i);
      expect(line).toContain("how hard it was");
    }
    expect(saved).toContain("your saved weight of 80 kg");
    expect(t("screens:log.activity.anEstimateFrom", { activityBasisLine: saved })).toBe("An estimate from the activity, how hard it was and your saved weight of 80 kg.");
  });

  test("the activity estimate line uses the member's weight unit", () => {
    expect(activityBasisLine(activityBasis("walk", "easy", 80), "lb")).toBe("the activity, how hard it was and your saved weight of 176 lb.");
    expect(activityBasisLine(activityBasis("walk", "easy", null, "female"), "lb")).toBe("the activity, how hard it was and a typical weight of 143 lb until you save yours.");
    expect(activityBasisLine(activityBasis("walk", "easy", 80), "kg")).toContain("80 kg.");
  });
});

describe("6. Copy a meal counts today", () => {
  const entry = (date, meal) => ({ id: `${date}-${meal}`, date, time: "08:00", meal, kind: "food", name: "Oats", qty: 1, nutrients: { kcal: 300, protein: 10, carbs: 50, fat: 5, fibre: 5, sugar: 1, salt: 0, satFat: 1 } });
  test("a day that already has food is never “Nothing logged”", () => {
    const meals = pastMeals([entry("2026-12-20", "breakfast")], "2026-12-20");
    expect(meals.length).toBe(1);
    expect(dayLabel(meals[0].date, "2026-12-20")).toBe("Today");
  });
  test("newest first, today, yesterday, then earlier days, up to two weeks back", () => {
    const meals = pastMeals([entry("2026-12-06", "lunch"), entry("2026-12-05", "lunch"), entry("2026-12-19", "dinner"), entry("2026-12-20", "breakfast")], "2026-12-20");
    expect(meals.map((m) => m.date)).toEqual(["2026-12-20", "2026-12-19", "2026-12-06"]);
    expect(dayLabel("2026-12-19", "2026-12-20")).toBe("Yesterday");
  });
  test("today's meal in the slot being copied to is left out, so it is never logged twice; other slots today stay", () => {
    const log = [entry("2026-12-20", "breakfast"), entry("2026-12-20", "lunch"), entry("2026-12-19", "breakfast")];
    expect(pastMeals(log, "2026-12-20", 14, "breakfast").map((m) => `${m.date} ${m.slot}`)).toEqual(["2026-12-20 lunch", "2026-12-19 breakfast"]);
    expect(pastMeals(log, "2026-12-20", 14, "lunch").map((m) => `${m.date} ${m.slot}`)).toEqual(["2026-12-20 breakfast", "2026-12-19 breakfast"]);
    expect(copyMenu(log, "2026-12-20", "dinner").meals.length).toBe(3);
  });
  test("when the only meal is today's in that slot, the menu says so instead of “Nothing logged”", () => {
    expect(copyMenu([entry("2026-12-20", "breakfast")], "2026-12-20", "breakfast")).toEqual({ meals: [], empty: "only-this-meal" });
    expect(copyMenu([], "2026-12-20", "breakfast")).toEqual({ meals: [], empty: "nothing" });
    expect(copyMenu([entry("2026-12-20", "breakfast")], "2026-12-20", "lunch").empty).toBeNull();
  });
});

describe("7. History's first read that never finishes ends in Try again", () => {
  const loading = { count: 0, known: false, isFetching: true, isError: false };
  test("loading until the wait is up, then the could-not-load state", () => {
    expect(historyFirstRead(loading)).toBe("loading");
    expect(historyFirstRead({ ...loading, waitedTooLong: false })).toBe("loading");
    expect(historyFirstRead({ ...loading, waitedTooLong: true })).toBe("error");
    expect(HISTORY_FIRST_READ_WAIT_MS).toBeGreaterThanOrEqual(10_000);
    expect(HISTORY_FIRST_READ_WAIT_MS).toBeLessThanOrEqual(30_000);
  });
  test("rows, or the server’s “No workouts yet”, always win over the wait", () => {
    expect(historyFirstRead({ ...loading, count: 3, waitedTooLong: true })).toBe("list");
    expect(historyFirstRead({ ...loading, known: true, isFetching: false, waitedTooLong: true })).toBe("empty");
  });
  test("a wait that ran out does not blame the connection; offline and a failed read still do", () => {
    expect(historyFirstReadError({ ...loading, waitedTooLong: true })).toBe("slow");
    expect(historyFirstReadError({ ...loading, isPaused: true, waitedTooLong: true })).toBe("offline");
    expect(historyFirstReadError({ ...loading, isFetching: false, isError: true })).toBe("offline");
    expect(historyFirstReadError({ ...loading, isPaused: true })).toBe("offline");
    expect(t("train:historyList.takingLonger")).toBe("This is taking longer than usual. Try again in a moment.");
  });
});

describe("8. the Fuel toast keeps clear of the 4Core Fuel card's button", () => {
  test("the list ends far enough up that its last button sits above the toast", () => {
    // iPhone SE: no home indicator, a 49 pt tab bar. iPhone 16: 34 pt home indicator, an 83 pt tab bar.
    for (const [screen, tab] of [[0, 49], [34, 83]]) {
      const padding = toastClearPadding(40, screen, tab);
      const buttonBottomFromScreenBottom = tab + padding;
      const toastTop = screen + TOAST_LIFT + TOAST_HEIGHT;
      expect(buttonBottomFromScreenBottom).toBeGreaterThan(toastTop);
    }
  });
  test("never less than the list's own padding", () => {
    expect(toastClearPadding(400, 0, 49)).toBe(400);
  });
});

describe("9. volume units are spoken in words", () => {
  test("fl oz, ml and L are said in full", () => {
    expect(spokenWater(250, "fl-oz")).toBe("8 fluid ounces");
    expect(spokenWater(30, "fl-oz")).toBe("1 fluid ounce");
    expect(spokenWater(250)).toBe("250 millilitres");
    expect(spokenWater(1000)).toBe("1 litre");
    expect(spokenWater(1250)).toBe("1.25 litres");
    expect(spokenWaterProgress(250, 3000)).toBe("250 millilitres of 3 litres");
    expect(spokenWaterUnit("fl-oz")).toBe("fluid ounces");
  });
  test("a toast's volumes are put into words and nothing else changes", () => {
    expect(spokenVolumes("Added 8 fl oz water")).toBe("Added 8 fluid ounces water");
    expect(spokenVolumes("Added 250 ml water")).toBe("Added 250 millilitres water");
    expect(spokenVolumes("Removed 1.5 L water")).toBe("Removed 1.5 litres water");
    expect(spokenVolumes("Oats logged to Lunch")).toBe("Oats logged to Lunch");
    expect(spokenVolumes("2 Lemons logged")).toBe("2 Lemons logged");
  });
});

describe("10. the water sheet's Add is off while the field shows an error", () => {
  test("off with nothing typed", () => {
    expect(waterAddDisabled({ typed: "", ml: 0, tried: 0 })).toBe(true);
  });
  test("on before a try, off once the error shows, on again when the amount is valid", () => {
    expect(waterAddDisabled({ typed: "5", ml: 5, tried: 0 })).toBe(false);
    expect(waterAddDisabled({ typed: "5", ml: 5, tried: 1 })).toBe(true);
    expect(waterAddDisabled({ typed: "500", ml: 500, tried: 1 })).toBe(false);
    expect(waterAddDisabled({ typed: "9999", ml: 9999, tried: 2 })).toBe(true);
    expect(waterAddDisabled({ typed: "8", ml: liquidToMl(8, "fl-oz"), unit: "fl-oz", tried: 1 })).toBe(false);
  });
});

describe("11. the food-logged toast says the streak started", () => {
  const nowMs = Date.UTC(2026, 11, 20, 12);
  const fresh = { loaded: true, streakDays: 0, securedOn: null, nowMs, timeZone: "Europe/London", loggedOn: "2026-12-20", kinds: ["food"], phoneAhead: false };
  test("the first food log of a new streak", () => {
    expect(logStartsStreak(fresh)).toBe(true);
    expect(foodLoggedToast({ names: ["Oats"], label: "Breakfast", startsStreak: true })).toBe("Oats logged to Breakfast. Your streak starts today.");
  });
  test("not while loading, not for a can alone, not for a past day, not once kept, not with a streak running", () => {
    expect(logStartsStreak({ ...fresh, loaded: false })).toBe(false);
    expect(logStartsStreak({ ...fresh, kinds: ["4core"] })).toBe(false);
    expect(logStartsStreak({ ...fresh, kinds: ["4core", "food"] })).toBe(true);
    expect(logStartsStreak({ ...fresh, loggedOn: "2026-12-19" })).toBe(false);
    expect(logStartsStreak({ ...fresh, securedOn: "2026-12-20" })).toBe(false);
    expect(logStartsStreak({ ...fresh, streakDays: 4, securedOn: "2026-12-19" })).toBe(false);
  });
});
