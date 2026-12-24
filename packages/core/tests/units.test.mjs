import { describe, expect, test } from "bun:test";
import * as U from "../src/units.ts";
import { barForUnit, defaultPrefs, inQuietHours, prefsFromAccount, prefsToNotificationSettings, prefsToSettings, readPrefs } from "../src/preferences.ts";

describe("conversions", () => {
  test("exact factors", () => {
    expect(U.kgToLb(1)).toBeCloseTo(2.2046226, 6);
    expect(U.lbToKg(45)).toBeCloseTo(20.41165665, 6);
    expect(U.kmToMi(5)).toBeCloseTo(3.10686, 5);
    expect(U.miToKm(26.2188)).toBeCloseTo(42.195, 3);
    expect(U.mlToFlOz(250)).toBeCloseTo(8.4535, 4);
    expect(U.kcalToKj(100)).toBeCloseTo(418.4, 6);
  });
  test("round trips keep what the member typed", () => {
    for (const lb of [2.5, 45, 135, 225, 312.5, 405]) expect(U.weightValue(U.weightToKg(lb, "lb"), "lb", 1)).toBe(lb);
    for (const mi of [1, 3.1, 13.1, 26.2]) expect(U.distanceValue(U.distanceToKm(mi, "mi"), "mi", 1)).toBe(mi);
    for (const oz of [8, 12, 16, 20]) expect(U.liquidValue(U.liquidToMl(oz, "fl-oz"), "fl-oz")).toBe(oz);
    expect(U.energyValue(U.energyToKcal(2000, "kj"), "kj")).toBe(2000);
    expect(U.weightToKg(100, "kg")).toBe(100);
  });
  test("height in feet and inches", () => {
    expect(U.cmToFtIn(180)).toEqual({ ft: 5, in: 11 });
    expect(U.cmToFtIn(182.88)).toEqual({ ft: 6, in: 0 });
    expect(U.ftInToCm(5, 10)).toBe(177.8);
    expect(U.formatHeight(165, "ft-in")).toBe("5 ft 5 in");
    expect(U.formatHeight(165.4, "cm")).toBe("165 cm");
  });
  test("formatting", () => {
    expect(U.formatWeight(100, "kg")).toBe("100 kg");
    expect(U.formatWeight(100, "lb")).toBe("220.5 lb");
    expect(U.formatTonnage(12345.6, "kg")).toBe("12,346 kg");
    expect(U.formatDistance(5, "km")).toBe("5 km");
    expect(U.formatDistance(5, "mi")).toBe("3.11 mi");
    expect(U.formatPace(300, "km")).toBe("5:00 /km");
    expect(U.formatPace(300, "mi")).toBe("8:03 /mi");
    expect(U.formatPace(null, "km")).toBe("-");
    expect(U.formatSpeed(30, "mi")).toBe("18.6 mph");
    expect(U.formatLiquid(500, "ml")).toBe("500 ml");
    expect(U.formatLiquid(2500, "ml")).toBe("2.5 L");
    expect(U.formatLiquid(500, "fl-oz")).toBe("17 fl oz");
    expect(U.formatWaterAmount(250, "fl-oz")).toBe("8 fl oz");
    expect(U.formatWaterAmount(1000, "fl-oz")).toBe(U.formatLiquid(1000, "fl-oz"));
    expect(U.formatEnergy(2000, "kcal")).toBe("2,000 kcal");
    expect(U.formatEnergy(2000, "kj")).toBe("8,368 kJ");
  });
});

describe("region defaults", () => {
  test("US, UK, Australia, Germany and unknown", () => {
    expect(U.unitsForRegion("US")).toEqual({ weight: "lb", distance: "mi", height: "ft-in", liquid: "fl-oz", energy: "kcal", weekStart: "sunday" });
    expect(U.unitsForRegion("GB")).toEqual({ weight: "kg", distance: "km", height: "ft-in", liquid: "ml", energy: "kcal", weekStart: "monday" });
    expect(U.unitsForRegion("AU")).toEqual({ ...U.METRIC, energy: "kj", weekStart: "sunday" });
    expect(U.unitsForRegion("de")).toEqual(U.METRIC);
    expect(U.unitsForRegion(null)).toEqual(U.METRIC);
  });
  test("bar weight follows the unit", () => {
    expect(defaultPrefs("US").barWeight).toBe(45);
    expect(defaultPrefs("GB").barWeight).toBe(20);
    expect(defaultPrefs("GB").units).toMatchObject({ weight: "kg", distance: "km" });
    expect(defaultPrefs("US").units).toMatchObject({ weight: "lb", distance: "mi" });
    expect(barForUnit(20, "kg", "lb")).toBe(45);
    expect(barForUnit(35, "lb", "kg")).toBe(15);
  });
});

describe("weeks", () => {
  test("first day of the week", () => {
    expect(U.weekStartOf("2026-12-13", "monday")).toBe("2026-12-07");
    expect(U.weekStartOf("2026-12-13", "sunday")).toBe("2026-12-13");
    expect(U.weekStartOf("2026-12-16", "sunday")).toBe("2026-12-13");
    expect(U.weekdayLetters("sunday")[0]).toBe("S");
  });
});

describe("plate maths", () => {
  test("kg and lb plates per side", () => {
    expect(U.platesPerSide(100, 20, "kg")).toEqual({ plates: [25, 15], leftover: 0 });
    expect(U.platesPerSide(225, 45, "lb")).toEqual({ plates: [45, 45], leftover: 0 });
    expect(U.platesPerSide(61, 20, "kg")).toEqual({ plates: [20], leftover: 1 });
    expect(U.platesPerSide(15, 20, "kg")).toEqual({ plates: [], leftover: 0 });
  });
});

describe("preferences", () => {
  const d = defaultPrefs("GB");
  test("defaults: match system, haptics on, shake on, news off", () => {
    expect(d.theme).toBe("system");
    expect(d.haptics).toBe(true);
    expect(d.shakeToReport).toBe(true);
    expect(d.notifications.newsOffers).toBe(false);
  });
  test("malformed values keep their default", () => {
    const p = readPrefs({ theme: "neon", restCompoundSec: 7, units: { weight: "stone" }, notifications: { water: "yes", quietStart: "25:00" } }, d);
    expect(p.theme).toBe("system");
    expect(p.restCompoundSec).toBe(150);
    expect(p.units.weight).toBe("kg");
    expect(p.notifications.water).toBe(true);
    expect(p.notifications.quietStart).toBe("22:00");
  });
  test("round trip through the account columns", () => {
    const p = { ...d, theme: "dark", haptics: false, barWeight: 15, units: { ...d.units, weight: "kg" }, notifications: { ...d.notifications, leagueResults: false, quietStart: "23:30" } };
    const notif = { ...prefsToNotificationSettings(p.notifications), quiet_hours_start: "23:30:00" };
    expect(prefsFromAccount(prefsToSettings(p), notif, d)).toEqual(p);
  });
  test("an account without the new columns keeps the phone's defaults", () => {
    expect(prefsFromAccount({ advanced_mode: true }, null, d)).toEqual(d);
  });
  test("quiet hours across midnight", () => {
    expect(inQuietHours("23:00", "22:00", "07:00")).toBe(true);
    expect(inQuietHours("06:59", "22:00", "07:00")).toBe(true);
    expect(inQuietHours("07:00", "22:00", "07:00")).toBe(false);
    expect(inQuietHours("13:00", "12:00", "14:00")).toBe(true);
    expect(inQuietHours("13:00", "12:00", "12:00")).toBe(false);
  });
});

describe("units on screens and cards", async () => {
  const { setText, setInputLabels } = await import("../src/workout-session.ts");
  const { prInUnit, bestSetText } = await import("../src/share-cards.ts");
  const { workoutShareText } = await import("../src/share.ts");
  const { formatPace } = await import("../src/tracking.ts");
  const { fmtKcal } = await import("../src/simple.ts");
  test("sets in pounds", () => {
    expect(setText({ weightKg: 100, reps: 5 }, "back-squat", "Back squat", "lb")).toBe("5 reps · 220.5 lb");
    expect(setText({ weightKg: 100, reps: 5 }, "back-squat", "Back squat")).toBe("5 reps · 100 kg");
    expect(setInputLabels("back-squat", "Back squat", "lb").weight).toBe("lb");
  });
  test("cards and share text", () => {
    expect(prInUnit("100kg x 5", "lb")).toBe("220.5 lb × 5");
    expect(prInUnit("100kg x 5", "kg")).toBe("100 kg × 5");
    expect(bestSetText({ exerciseId: "back-squat", name: "Back squat", sets: [{ weightKg: 60, reps: 8, done: true, setType: "working" }] }, "lb")).toBe("132.3 lb × 8");
    const run = { title: "Run", durationMin: 30, volumeKg: 0, prs: [], exercises: [], cardio: { distanceKm: 5, durationSec: 1500, avgPaceSecKm: 300, route: [] } };
    expect(workoutShareText(run, "Sam", { ...U.METRIC, distance: "mi" })).toBe("Sam went 3.11 mi in 25:00 at 8:03 /mi. Train together on 4Core.");
    expect(formatPace(300)).toBe("5:00 /km");
    expect(fmtKcal(2000, "kj")).toBe("8,368 kJ");
  });
});

describe("training defaults", async () => {
  const ws = await import("../src/workout-session.ts");
  const { exerciseById } = await import("../src/exercises.ts");
  const day = { id: "d1", title: "Lower", exercises: [{ id: "back-squat", name: "Back squat", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: true, alternatives: [] }, { id: "leg-extension", name: "Leg Extension", sets: 3, reps: "8-12", targetRpe: 8, restSec: 75, isLower: true, alternatives: [] }] };
  const history = [{ id: "h", date: "2026-12-01", title: "Lower", durationMin: 50, volumeKg: 1000, prs: [], exercises: [{ exerciseId: "back-squat", name: "Back squat", sets: [{ weightKg: 100, reps: 8, done: true, setType: "working" }] }] }];
  const ctx = (defaults) => ({ history, feedback: [], age: 30, equipment: ["barbell", "machine"], week: 1, deloadEvery: 4, defaults });
  const start = (defaults) => ws.startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day, date: "2026-12-14", week: 1, now: 0, ctx: ctx(defaults) });
  const d = { restCompoundSec: 180, restIsolationSec: 60, warmupSets: true, autoStartRest: true };
  test("warm-ups on add one before the heavy squat only", () => {
    const w = start(d);
    expect(w.exercises[0].sets[0].setType).toBe("warmup");
    expect(w.exercises[1].sets.every((s) => s.setType === "working")).toBe(true);
    expect(start({ ...d, warmupSets: false }).exercises[0].sets.every((s) => s.setType === "working")).toBe(true);
  });
  test("added exercises use the default rest", () => {
    const w = ws.addExercise(start(d), exerciseById("bench-press"), ctx(d));
    expect(w.exercises.at(-1).restSec).toBe(180);
    const iso = ws.addExercise(start(d), exerciseById("lateral-raise"), ctx(d));
    expect(iso.exercises.at(-1).restSec).toBe(60);
  });
  test("auto-start rest off: no countdown", () => {
    const w = start({ ...d, warmupSets: false });
    const set = w.exercises[0].sets[0];
    expect(ws.tickSet(w, set.id, 1000).rest).not.toBeNull();
    const off = ws.tickSet(w, set.id, 1000, { autoRest: false });
    expect(off.rest).toBeNull();
    expect(off.restFrom).not.toBeNull();
  });
});

test("rest lengths", async () => {
  const { restLengthText } = await import("../src/preferences.ts");
  expect([45, 60, 90, 150].map(restLengthText)).toEqual(["45 s", "1 min", "1 min 30 s", "2 min 30 s"]);
});

test("nutrition prefs: hide numbers and water reminders default off, odd values fall back", () => {
  const d = defaultPrefs("GB");
  expect(d.hideNumbers).toBe(false);
  expect(readPrefs({ waterEveryHours: 9, hideNumbers: "yes" }, d)).toMatchObject({ waterEveryHours: 2, hideNumbers: false });
  expect(readPrefs({ waterEveryHours: 3, hideNumbers: true }, d)).toMatchObject({ waterEveryHours: 3, hideNumbers: true });
});

describe("water amounts on the Fuel card and in its toasts", async () => {
  const { t } = await import("../src/i18n.ts");
  // The words at d8c8edd, before amounts followed the member's unit. With ml nothing may change.
  const before = {
    added: (ml) => `Added ${ml} ml water`,
    removed: (ml) => `Removed ${ml} ml water`,
    cans: (ml) => `Includes ${ml} ml from 4Core cans.`,
    glass: (ml, time) => `${ml} ml · ${time}`,
  };
  const amounts = [50, 250, 330, 500, 660, 750, 999, 1000, 1500, 2000];

  test("reads exactly as before for a member on ml, litres included", () => {
    for (const ml of amounts) {
      const amount = U.formatWaterAmount(ml, "ml");
      expect(t("screens:data.fuel.addedWater", { amount })).toBe(before.added(ml));
      expect(t("screens:data.fuel.removedWater", { amount })).toBe(before.removed(ml));
      expect(t("screens:tabs.fuel.includesFrom4coreCans", { amount })).toBe(before.cans(ml));
      expect(t("screens:tabs.fuel.glass", { amount, time: "22:45" })).toBe(before.glass(ml, "22:45"));
    }
  });

  test("says fl oz, and only fl oz, for a member on fl oz", () => {
    expect(t("screens:data.fuel.addedWater", { amount: U.formatWaterAmount(250, "fl-oz") })).toBe("Added 8 fl oz water");
    expect(t("screens:data.fuel.removedWater", { amount: U.formatWaterAmount(500, "fl-oz") })).toBe("Removed 17 fl oz water");
    expect(t("screens:tabs.fuel.glass", { amount: U.formatWaterAmount(250, "fl-oz"), time: "22:45" })).toBe("8 fl oz · 22:45");
    expect(t("screens:tabs.fuel.includesFrom4coreCans", { amount: U.formatWaterAmount(660, "fl-oz") })).toBe("Includes 22 fl oz from 4Core cans.");
    for (const ml of amounts) expect(U.formatWaterAmount(ml, "fl-oz")).not.toContain("ml");
  });

  test("shows a typed fl oz amount as the same number after it is stored in ml", () => {
    for (let oz = 2; oz <= 67; oz++) expect(U.formatWaterAmount(U.liquidToMl(oz, "fl-oz"), "fl-oz")).toBe(`${oz} fl oz`);
  });
});
