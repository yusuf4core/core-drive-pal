// Fuel and body follow-ups: the water toast keeps clear of Glass and Bottle, one rounding for the water percentage, the
// note under each body chart, the best lifts mistakes, Assisted's equipment, the check-in in one thought, the plan
// line on a plan with runs, and plural keys a count can never reach. The app's side is in
// apps/mobile/tests/fuel-body-follow-ups.test.ts.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TOAST_HEIGHT, toastBottomClearOf } from "../src/display.ts";
import { formatWater, shownWaterTotal, waterPercent } from "../src/water-units.ts";
import { flOzToMl } from "../src/units.ts";
import { metricNote, METRICS, SCALES_VARY, TAPE_VARIES } from "../src/body-metrics.ts";
import { trendSpan } from "../src/body-units.ts";
import { liftErrorsAfterChange } from "../src/muscle-map.ts";
import { CUSTOM_KINDS, customExerciseFromRow, customKindHint, equipmentForKind } from "../src/custom-exercises.ts";
import { liveCores } from "../src/fuel.ts";
import { dayHydrationMl } from "../src/cores.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { EQUIPMENT_TYPES } from "../src/exercises.ts";
import { isAssistedExercise } from "../src/tracking.ts";
import { checkInGoalWords, checkInTrendLine, checkInTrendWords, weeklyCheckIn } from "../src/nutrition-checkin.ts";
import { planDays, planDaysLine, planReasoning } from "../src/train.ts";
import { sessionMinutesExact } from "../src/session-length.ts";
import { sessionLengthLabel } from "../src/getting-started.ts";
import { demoJakePlan } from "../src/training-plan.ts";
import { isCardioDay } from "../src/cardio-entry.ts";
import { t } from "../src/i18n.ts";

const lang = (ns) => JSON.parse(readFileSync(join(import.meta.dir, "..", "languages", "en-GB", `${ns}.json`), "utf8"));

describe("1. the water toast keeps clear of the buttons that showed it", () => {
  // An iPhone 17: 874 pt tall. The toast's usual place: 34 pt of safe area plus TOAST_LIFT.
  const H = 874;
  const usual = 34 + 96;
  const at = (clearOf) => toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf, topLimit: 62, gap: 8 });

  it("buttons under the toast's usual place: it goes just above them", () => {
    // The toast covers 692 to 744. Buttons at 700 to 744 are under it.
    const lifted = at({ top: 700, bottom: 744 });
    expect(lifted).toBe(H - 700 + 8);
    // Its bottom edge is 8 pt above the buttons' top, so nothing of it is over them.
    expect(H - lifted).toBeLessThanOrEqual(700);
  });

  it("buttons partly under it, at either edge, count as covered", () => {
    expect(at({ top: 730, bottom: 780 })).toBe(H - 730 + 8);
    expect(at({ top: 660, bottom: 700 })).toBe(H - 660 + 8);
  });

  it("buttons clear of it: it stays where it always is", () => {
    expect(at({ top: 400, bottom: 444 })).toBe(usual);
    expect(at({ top: 640, bottom: 692 })).toBe(usual);
    expect(at({ top: 744, bottom: 790 })).toBe(usual);
  });

  it("no buttons given, nothing measured, or no room above them: its usual place", () => {
    expect(at(undefined)).toBe(usual);
    expect(at(null)).toBe(usual);
    expect(at({ top: 0, bottom: 0 })).toBe(usual);
    expect(toastBottomClearOf({ containerBottom: 0, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf: { top: 700, bottom: 744 } })).toBe(usual);
    // A toast taller than the room above the buttons stays put rather than going under the status bar.
    expect(toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: 700, clearOf: { top: 100, bottom: 800 }, topLimit: 62 })).toBe(usual);
  });

  it("a taller toast (large text) still ends above the buttons", () => {
    const lifted = toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: 120, clearOf: { top: 700, bottom: 744 }, topLimit: 62, gap: 8 });
    expect(H - lifted).toBe(692);
    expect(H - lifted - 120).toBeGreaterThanOrEqual(62);
  });

  it("a toast view that ends above the window's bottom (Android, 3-button navigation) still lands above the buttons", () => {
    // The toast's view ends 48 pt above the window's bottom; the buttons are measured in the window. Placed from the
    // view's own bottom edge, the toast's window edges are (containerBottom - bottom - height) to (containerBottom - bottom).
    for (const navBar of [0, 24, 48, 56]) {
      const containerBottom = H - navBar;
      for (let top = 300; top <= 800; top += 7) {
        const clearOf = { top, bottom: top + 44 };
        const placed = toastBottomClearOf({ containerBottom, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf, topLimit: 62, gap: 8 });
        const toastTop = containerBottom - placed - TOAST_HEIGHT;
        const toastBottom = containerBottom - placed;
        // Never over the buttons: wholly above them or wholly below them.
        expect(toastBottom <= clearOf.top || toastTop >= clearOf.bottom).toBe(true);
      }
    }
  });
});

describe("2. the water percentage agrees with the figure beside it", () => {
  it("in fl oz against 100 fl oz, the percentage is the figure shown, for every amount", () => {
    const target = flOzToMl(100);
    for (let ml = 0; ml < target; ml += 7) {
      const shown = Number(formatWater(shownWaterTotal(ml, target, "fl-oz"), "fl-oz").replace(/[^\d]/g, ""));
      expect(waterPercent(ml, target, "fl-oz")).toBe(shown);
    }
  });

  it("the reviews' cases: 96 of 100 fl oz is 96%, 85 of 100 is 85%", () => {
    const target = flOzToMl(100);
    for (const oz of [95.6, 96, 96.4, 85.2, 84.6]) {
      const ml = flOzToMl(oz);
      expect(waterPercent(ml, target, "fl-oz")).toBe(Math.round(oz));
    }
  });

  it("2,080 of 2,950 ml is 70%: rounded down, never to the nearest (71)", () => {
    expect(waterPercent(2080, 2950, "ml")).toBe(70);
    expect(waterPercent(2870, 3000, "ml")).toBe(95);
    expect(waterPercent(1500, 3000, "ml")).toBe(50);
    expect(waterPercent(250, 2950, "ml")).toBe(8);
  });

  it("in fl oz it follows the figure shown, where the raw millilitres would say one less", () => {
    // 95.6 fl oz of 100 is written “96 fl oz / 100 fl oz”. The raw millilitres are 95.6% (95 rounded down); the line
    // reads 96%, as the figure beside it.
    const target = flOzToMl(100);
    const ml = flOzToMl(95.6);
    expect(Math.floor((ml / target) * 100)).toBe(95);
    expect(waterPercent(ml, target, "fl-oz")).toBe(96);
  });

  it("never 100% under the target, as the figure never reads as met; 100% at and over it", () => {
    expect(waterPercent(flOzToMl(99.8), flOzToMl(100), "fl-oz")).toBe(99);
    expect(waterPercent(flOzToMl(99), flOzToMl(100), "fl-oz")).toBe(99);
    expect(waterPercent(2995, 3000, "ml")).toBe(99);
    expect(waterPercent(2999, 3000, "ml")).toBe(99);
    expect(waterPercent(3000, 3000, "ml")).toBe(100);
    expect(waterPercent(4500, 3000, "ml")).toBe(100);
    expect(waterPercent(flOzToMl(100), flOzToMl(100), "fl-oz")).toBe(100);
    expect(waterPercent(flOzToMl(120), flOzToMl(100), "fl-oz")).toBe(100);
  });

  it("never more than has been done: at most the raw share, in ml, for every amount", () => {
    for (let ml = 0; ml <= 2950; ml += 5) expect(waterPercent(ml, 2950, "ml")).toBeLessThanOrEqual((ml / 2950) * 100 + 1e-9);
  });

  it("nothing yet, no target, or nonsense: 0", () => {
    expect(waterPercent(0, 3000, "ml")).toBe(0);
    expect(waterPercent(500, 0, "ml")).toBe(0);
    expect(waterPercent(Number.NaN, 3000, "ml")).toBe(0);
    expect(waterPercent(-50, 3000, "fl-oz")).toBe(0);
  });
});

describe("2b. Fuel, Today's Hydration tile and the Hydration core screen show one percentage", () => {
  const base = { profile: JAKE_PROFILE, age: 30, entries: [], waterMl: 0, trainingDay: false, workoutLoggedToday: false, fallbackRecovery: 64 };
  const target = liveCores(base).targets.waterMl;
  const can = { id: "c1", date: "2026-12-10", time: "15:00", meal: "snack", kind: "4core", name: "The Citrus One", servingLabel: "1 can", qty: 1, nutrients: { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 }, source: "scan", pts: 0 };

  it("hydrationShown is waterPercent of the water and cans Fuel shows, against the same target, in the member's unit", () => {
    for (const unit of ["ml", "fl-oz"]) {
      for (const waterMl of [0, 250, 1000, Math.round(target * 0.705), target - 1, target, target + 500]) {
        for (const entries of [[], [can]]) {
          const live = liveCores({ ...base, waterMl, entries, liquidUnit: unit });
          const fuelTotal = dayHydrationMl([{ amount_ml: waterMl }], entries);
          expect(live.hydrationShown).toBe(waterPercent(fuelTotal, live.targets.waterMl, unit));
        }
      }
    }
  });

  it("the core's progress is unchanged: still the raw share rounded down, closing only at the target", () => {
    const live = liveCores({ ...base, waterMl: Math.round(target * 0.705) });
    expect(live.hydration).toBe(Math.floor((Math.round(target * 0.705) / target) * 100));
    expect(liveCores({ ...base, waterMl: target - 1 }).hydration).toBe(99);
    expect(liveCores({ ...base, waterMl: target }).hydration).toBe(100);
  });

  it("in ml the words and the core's progress agree; in fl oz the words follow the figure shown", () => {
    for (let waterMl = 0; waterMl <= target + 100; waterMl += 13) {
      const live = liveCores({ ...base, waterMl });
      expect(live.hydrationShown).toBe(live.hydration);
    }
  });
});

describe("3. the note under a body chart is the one that applies", () => {
  it("weight, body fat and skeletal muscle come from scales; waist from a tape", () => {
    for (const m of METRICS) expect(metricNote(m)).toBe(m === "waist" ? TAPE_VARIES() : SCALES_VARY());
    expect(TAPE_VARIES()).not.toMatch(/scale/i);
    expect(TAPE_VARIES()).toMatch(/tape/);
    expect(SCALES_VARY()).toMatch(/scales/);
  });

  it("the tape note never calls a waist ideal and makes no health claim", () => {
    expect(TAPE_VARIES()).not.toMatch(/ideal|health|risk/i);
  });
});

describe("4. best lifts: a lift's mistake goes when its own row changes, never another's", () => {
  const before = { bench: { weight: "0", reps: "5" }, squat: { weight: "", reps: "" } };
  const errors = { bench: "Enter a weight in kg." };

  it("a chip tapped on another lift keeps the 0 mistake, while the 0 is still there", () => {
    const after = { ...before, "pull-up": { weight: "", reps: "", exerciseId: "assisted-pullup" } };
    expect(liftErrorsAfterChange(before, after, errors)).toEqual(errors);
  });

  it("typing in another lift's box keeps it too", () => {
    expect(liftErrorsAfterChange(before, { ...before, squat: { weight: "100", reps: "" } }, errors)).toEqual(errors);
  });

  it("a new weight, new reps or a different exercise for that lift clears it", () => {
    expect(liftErrorsAfterChange(before, { ...before, bench: { weight: "80", reps: "5" } }, errors)).toEqual({});
    expect(liftErrorsAfterChange(before, { ...before, bench: { weight: "0", reps: "6" } }, errors)).toEqual({});
    expect(liftErrorsAfterChange(before, { ...before, bench: { weight: "", reps: "", exerciseId: "db-bench" } }, errors)).toEqual({});
  });

  it("each lift is judged on its own; nothing new is added", () => {
    const two = { bench: "a", squat: "b" };
    expect(liftErrorsAfterChange(before, { ...before, squat: { weight: "1", reps: "" } }, two)).toEqual({ bench: "a" });
    expect(liftErrorsAfterChange(before, before, {})).toEqual({});
    expect(liftErrorsAfterChange({}, {}, { bench: "a" })).toEqual({ bench: "a" });
  });
});

describe("5. New exercise: Assisted takes a machine, cable or band", () => {
  it("choosing Assisted keeps Machine, Cable or Band and moves any other equipment to Machine", () => {
    for (const e of EQUIPMENT_TYPES.map((x) => x.id)) {
      expect(equipmentForKind("assisted", e)).toBe(e === "machine" || e === "cable" || e === "band" ? e : "machine");
    }
  });

  it("an assisted band exercise still logs as assisted, so the hint names the band too", () => {
    const ex = customExerciseFromRow({ id: "1", name: "Band pull-up", primary_muscles: ["lats"], secondary_muscles: [], equipment: equipmentForKind("assisted", "band"), kind: "assisted" });
    expect(ex.equipment).toBe("band");
    expect(isAssistedExercise(ex)).toBe(true);
    expect(customKindHint("assisted", "kg")).toBe("Log reps, and how much the machine or band helps, in kg. Your bodyweight minus that help is the load.");
  });

  it("every other kind keeps what was chosen", () => {
    for (const k of CUSTOM_KINDS.map((x) => x.id).filter((k) => k !== "assisted"))
      for (const e of EQUIPMENT_TYPES.map((x) => x.id)) expect(equipmentForKind(k, e)).toBe(e);
  });

  it("matches how core reads an assisted exercise", () => {
    for (const e of ["dumbbell", "barbell", "machine", "cable", "band"]) {
      const ex = customExerciseFromRow({ id: "1", name: "Assisted dip", primary_muscles: ["triceps"], secondary_muscles: [], equipment: equipmentForKind("assisted", e), kind: "assisted" });
      expect(["machine", "cable", "band"]).toContain(ex.equipment);
      expect(isAssistedExercise(ex)).toBe(true);
    }
  });
});

describe("6. the weekly check-in reads as one thought", () => {
  const TODAY = "2026-12-21";
  const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
  const intake = (kcal) => Array.from({ length: 14 }, (_, i) => ({ date: back(i + 1), kcal }));
  const scales = (perWeek) => [14, 12, 10, 8, 6, 4, 2, 0].map((b) => ({ date: back(b), kg: Math.round((80 - (b / 7) * perWeek) * 100) / 100 }));
  const run = (o) => weeklyCheckIn({ weighIns: scales(o.perWeek), intake: intake(o.eat ?? 2500), currentKcal: o.kcal ?? 2500, adjustedSoFar: 0, goal: o.goal, targetPerWeekKg: o.target, sex: "male", age: 30, today: TODAY, ...(o.unit ? { weightUnit: o.unit } : {}) });

  it("the parts: the trend, then what the goal asks for", () => {
    expect(checkInTrendWords(-0.55, "kg")).toBe("was down about 0.6 kg a week");
    expect(checkInTrendWords(-0.55, "lb")).toBe("was down about 1.2 lb a week");
    expect(checkInTrendWords(0.3, "kg")).toBe("was up about 0.3 kg a week");
    expect(checkInTrendWords(0.01)).toBe("held steady");
    expect(checkInGoalWords(0.23, "lb")).toBe("to gain 0.5 lb a week");
    expect(checkInGoalWords(-0.4, "kg")).toBe("to lose 0.4 kg a week");
    expect(checkInGoalWords(0)).toBe("to keep your weight steady");
  });

  it("off pace, one sentence joined by “but”; on pace, “about what your goal needs”", () => {
    expect(checkInTrendLine(-0.55, 0.23, "below", "lb")).toBe("Over the last 2 weeks, your weight was down about 1.2 lb a week, but your goal is to gain 0.5 lb a week.");
    expect(checkInTrendLine(0.3, -0.4, "above", "kg")).toBe("Over the last 2 weeks, your weight was up about 0.3 kg a week, but your goal is to lose 0.4 kg a week.");
    expect(checkInTrendLine(0, -0.4, "above", "kg")).toBe("Over the last 2 weeks, your weight held steady, but your goal is to lose 0.4 kg a week.");
    expect(checkInTrendLine(-0.4, -0.4, "on", "kg")).toBe("Over the last 2 weeks, your weight was down about 0.4 kg a week, about what your goal needs.");
  });

  it("losing while the goal is a gain, calories already enough: kept, with the gap named (kg and lb)", () => {
    for (const unit of ["kg", "lb"]) {
      const r = run({ perWeek: -0.55, goal: "gain", target: 0.23, eat: 2300, kcal: 3200, unit });
      expect(r.status).toBe("on-track");
      expect(r.change).toBe(0);
      const down = unit === "kg" ? "0.6 kg" : "1.2 lb";
      const up = unit === "kg" ? "0.2 kg" : "0.5 lb";
      expect(r.reason).toBe(`Over the last 2 weeks, your weight was down about ${down} a week, but your goal is to gain ${up} a week. Your calories are already set for your goal, so we’ve left them as they are. Eating up to them each day will close the gap.`);
    }
  });

  it("gaining while the goal is a loss, calories already low enough: kept, stick to them", () => {
    const r = run({ perWeek: 0.3, goal: "lose", target: -0.4, eat: 2800, kcal: 1900 });
    expect(r.status).toBe("on-track");
    expect(r.reason).toBe("Over the last 2 weeks, your weight was up about 0.3 kg a week, but your goal is to lose 0.4 kg a week. Your calories are already set for your goal, so we’ve left them as they are. Sticking to them each day will close the gap.");
  });

  it("losing while the goal is a gain, calories too low: a raise, said after the same first sentence", () => {
    const r = run({ perWeek: -0.55, goal: "gain", target: 0.23, eat: 2500, kcal: 2500 });
    expect(r.status).toBe("change");
    expect(r.change).toBeGreaterThan(0);
    expect(r.change).toBeLessThanOrEqual(150);
    expect(r.reason).toMatch(/^Over the last 2 weeks, your weight was down about 0\.6 kg a week, but your goal is to gain 0\.2 kg a week\. You use about [\d,]+ kcal a day\. We suggest raising your calories by \d+ kcal\. /);
  });

  it("gaining while the goal is a loss, calories too high: a cut, said after the same first sentence", () => {
    const r = run({ perWeek: 0.3, goal: "lose", target: -0.4, eat: 2500, kcal: 2500, unit: "lb" });
    expect(r.status).toBe("change");
    expect(r.change).toBeLessThan(0);
    expect(r.change).toBeGreaterThanOrEqual(-150);
    expect(r.reason).toMatch(/^Over the last 2 weeks, your weight was up about 0\.7 lb a week, but your goal is to lose 0\.9 lb a week\. You use about [\d,]+ kcal a day\. We suggest lowering your calories by \d+ kcal\. /);
  });

  it("on track: unchanged words", () => {
    const r = run({ perWeek: -0.4, goal: "lose", target: -0.4, eat: 2500, kcal: 2500 });
    expect(r.status).toBe("on-track");
    expect(r.reason).toMatch(/^Over the last 2 weeks, your weight was down about 0\.4 kg a week\. That’s about what your goal needs, and you use about [\d,]+ kcal a day\. You’re on track, so nothing needs to change\.$/);
  });

  it("the numbers are the same in both units: only the words differ", () => {
    for (const o of [{ perWeek: -0.55, goal: "gain", target: 0.23, eat: 2300, kcal: 3200 }, { perWeek: 0.3, goal: "lose", target: -0.4, eat: 2500, kcal: 2500 }]) {
      expect({ ...run({ ...o, unit: "lb" }), reason: "" }).toEqual({ ...run(o), reason: "" });
    }
  });

  it("the old words are gone: “Your goal needs a gain of …” and “allow for that pace”", () => {
    const words = JSON.stringify(lang("plan").checkIn);
    expect(words).not.toMatch(/Your goal needs \{\{need\}\}|allow for that pace/);
    expect(Object.keys(lang("plan").checkIn)).not.toContain("paceUp");
  });
});

describe("7. the plan line is true for a plan with runs", () => {
  const day = (estMinutes, cardio) => ({ exercises: [{ id: cardio ? "tempo-run" : "barbell-bench-press", sets: 3 }], estMinutes });

  it("strength only: the average, as before", () => {
    const plan = { daysPerWeek: 3, days: [day(50), day(60), day(55)] };
    expect(planDays(plan)).toBe(3);
    expect(planDaysLine(plan)).toBe("3 days a week, about 55 min a session.");
  });

  it("strength and a run: the same figure, said to be a strength session's", () => {
    const plan = { daysPerWeek: 4, days: [day(55), day(60), day(56), day(30, true)] };
    expect(isCardioDay(plan.days[3])).toBe(true);
    expect(planDaysLine(plan)).toBe("4 days a week, about 57 min a strength session.");
  });

  it("the tester's plan (upper and lower days plus a run): the figure is the length note's, and names whose", () => {
    const plan = demoJakePlan();
    expect(plan.days.some((d) => isCardioDay(d))).toBe(true);
    const why = planReasoning(plan, { age: 32, chosenMinutes: 90 });
    const avg = sessionMinutesExact(plan.days.filter((d) => !isCardioDay(d)));
    expect(why.days).toBe(`${planDays(plan)} days a week, about ${avg} min a strength session.`);
    // The note under it, when it shows, gives the same figure (follow-ups 11).
    if (why.lengthNote) expect(why.lengthNote).toContain(`about ${avg} min a session`);
    expect(why.days).not.toMatch(/cardio/);
  });

  it("only runs and rides, or no lengths at all: the days alone", () => {
    expect(planDaysLine({ daysPerWeek: 2, days: [day(30, true), day(40, true)] })).toBe("2 days a week.");
    expect(planDaysLine({ daysPerWeek: 3, days: [day(0), day(0)] })).toBe("2 days a week.");
  });

  it("onboarding's words are untouched: Getting started's session length is not the plan line", () => {
    expect(sessionLengthLabel(57, 60)).toBe("About 57 min (up to 60)");
  });
});

describe("8. plural keys a count can never reach are gone", () => {
  it("a trend's span in days is never 1 day (7 days or more, and whole weeks are said in weeks)", () => {
    for (let d = -5; d <= 400; d++) {
      const s = trendSpan(d);
      if (s.in === "days") expect(s.count).toBeGreaterThan(7);
    }
  });

  it("so the “over the last day” forms are not in the language file, and the others still read", () => {
    const body = lang("screens").body;
    for (const k of ["trendDownDays_one", "trendUpDays_one", "trendSteadyDays_one"]) expect(body[k]).toBeUndefined();
    expect(t("screens:body.trendSteadyDays", { count: 13 }).replace(/\u00a0/g, " ")).toBe("Trend: steady over the last 13 days");
    expect(t("screens:body.trendDownWeeks", { count: 1, change: "1 kg" }).replace(/\u00a0/g, " ")).toBe("Trend: down 1 kg a week over the last week");
  });

  it("the plan line's strength form has only the plural: a strength day and a run are 2 sessions or more", () => {
    expect(lang("train").train.dayAWeekAboutMinStrength_one).toBeUndefined();
    expect(t("train:train.dayAWeekAboutMinStrength", { count: 2, avgMinutes: 45 })).toBe("2 days a week, about 45 min a strength session.");
  });
});
