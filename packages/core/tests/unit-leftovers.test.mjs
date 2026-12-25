// The weights PR #207 left in kilos for a member on pounds: progress photo comparisons, the weekly check-in, the e1RM
// line, the muscle region lift line, the exercise library's best set, the volume badge, the body weight ranges, the
// best lifts form, the custom exercise hints and the describe placeholder. Display only: every rule still runs on the
// stored kg. For each one, a member on kilos must read exactly what they read before: the old words are written out
// here and compared over a range.
import { describe, expect, test } from "bun:test";
import { formatNumber, t } from "../src/i18n.ts";
import { e1rmValue, exampleLift, formatE1rm, formatWeight, formatWeightRange, kgToLb, lbToKg, weightRangeInUnit, weightToKg, weightWithUnit } from "../src/units.ts";
import { compareRows } from "../src/progress-photos.ts";
import { checkInToShowAndSave, weeklyCheckIn, weeklyWeight } from "../src/nutrition-checkin.ts";
import { e1rmLine } from "../src/advanced-training.ts";
import { exerciseStats } from "../src/exercise-library.ts";
import { exerciseById } from "../src/exercises.ts";
import { badgeHow, badgeSections, VOLUME_BADGE } from "../src/badge-list.ts";
import { BADGES } from "../src/game.ts";
import { activityBadges } from "../src/game-replay.ts";
import { checkEntry, checkTarget, METRIC_RANGES } from "../src/body-metrics.ts";
import { entryErrorsIn, targetCheckIn, weightRangeLine } from "../src/body-units.ts";
import { knownLiftsFromForm, LIFT_SWAPS, liftErrorIn, liftSwapHint, swapEstimateLine } from "../src/muscle-map.ts";
import { CUSTOM_KINDS, customKindHint } from "../src/custom-exercises.ts";
import { WEIGHT_RANGE_KG } from "../src/onboarding-flow.ts";

/** 0 to `to` in `step`s, without float drift. */
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 1e6) / 1e6);
const day = (date, bodyweightKg) => ({ date, poses: {}, bodyweightKg });
const who = { sex: "male", age: 30, bodyweightKg: 80 };

describe("the helpers", () => {
  test("a weight with its unit comes from the language file", () => {
    expect(weightWithUnit(82.5, "kg")).toBe("82.5 kg");
    expect(weightWithUnit("1,234", "lb")).toBe("1,234 lb");
    expect(formatE1rm(101.6, "kg")).toBe("102 kg");
    expect(formatE1rm(100, "lb")).toBe("220 lb");
    expect(e1rmValue(100, "kg")).toBe(100);
    expect(exampleLift("kg")).toBe("60 kg");
    expect(exampleLift("lb")).toBe("135 lb");
  });

  test("a range reads inwards in pounds, so every figure it names is accepted", () => {
    expect(weightRangeInUnit(30, 300, "kg")).toEqual([30, 300]);
    expect(weightRangeInUnit(30, 300, "lb")).toEqual([67, 661]);
    // The screens turn what was typed into kg to 0.1 and check that: both ends pass, one pound further does not.
    const kg = (lb) => Math.round(weightToKg(lb, "lb") * 10) / 10;
    expect(kg(67)).toBeGreaterThanOrEqual(30);
    expect(kg(661)).toBeLessThanOrEqual(300);
    expect(kg(66)).toBeLessThan(30);
    expect(kg(662)).toBeGreaterThan(300);
  });

  test("Log weight: kilos read exactly as before", () => {
    const before = [formatWeight(WEIGHT_RANGE_KG[0], "kg", 0), formatWeight(WEIGHT_RANGE_KG[1], "kg", 0)];
    expect(formatWeightRange(WEIGHT_RANGE_KG[0], WEIGHT_RANGE_KG[1], "kg")).toEqual(before);
    expect(formatWeightRange(WEIGHT_RANGE_KG[0], WEIGHT_RANGE_KG[1], "lb")).toEqual(["67 lb", "661 lb"]);
  });
});

describe("progress photo comparisons", () => {
  // Main's words, written out: "{{value}} kg" to 0.1, and "+0.4 kg" or "−0.4 kg" for the change.
  const oldKg = (n) => `${Math.round(n * 10) / 10} kg`;
  const oldChange = (a, b) => {
    const d = Math.round((b - a) * 10) / 10;
    return d === 0 ? "No change" : `${d > 0 ? "+" : "−"}${Math.abs(d)} kg`;
  };

  test("kilos: the bodyweight row reads exactly as before, over a range", () => {
    for (const a of range(40, 160, 0.35)) {
      const b = Math.round((a + 3.27) * 100) / 100;
      const [row] = compareRows(day("2026-01-01", a), day("2026-06-01", b), [], who);
      expect(row).toEqual({ label: "Bodyweight", before: oldKg(a), after: oldKg(b), change: oldChange(a, b), line: `${oldKg(a)} to ${oldKg(b)}` });
      expect(compareRows(day("2026-01-01", a), day("2026-06-01", b), [], who, "kg")).toEqual([row]);
    }
    const [one] = compareRows(day("2026-01-01", null), day("2026-06-01", 80.04), [], who);
    expect(one).toMatchObject({ before: "Not logged", after: "80 kg", change: "", line: "80 kg. No earlier entry" });
  });

  test("pounds: every figure in pounds, to 0.1", () => {
    const [row] = compareRows(day("2026-01-01", 80), day("2026-06-01", 78.5), [], who, "lb");
    expect(row).toEqual({ label: "Bodyweight", before: "176.4 lb", after: "173.1 lb", change: "−3.3 lb", line: "176.4 lb to 173.1 lb" });
    const [late] = compareRows(day("2026-01-01", 80), day("2026-06-01", null), [], who, "lb");
    expect(late).toMatchObject({ before: "176.4 lb", line: "176.4 lb. No later entry" });
    const [same] = compareRows(day("2026-01-01", 80), day("2026-06-01", 80), [], who, "lb");
    expect(same.change).toBe("No change");
  });

  test("pounds: the estimated maxes too, worked out from the same kg", () => {
    const sets = [
      { exerciseId: "back-squat", name: "Back squat", date: "2025-12-20", weightKg: 100, reps: 5, done: true },
      { exerciseId: "back-squat", name: "Back squat", date: "2026-05-20", weightKg: 110, reps: 5, done: true },
    ];
    const kg = compareRows(day("2026-01-01", 80), day("2026-06-01", 80), sets, who);
    const lb = compareRows(day("2026-01-01", 80), day("2026-06-01", 80), sets, who, "lb");
    expect(lb.length).toBe(kg.length);
    const squat = (rows) => rows.find((r) => r.label.toLowerCase().includes("squat"));
    expect(squat(kg)).toBeDefined();
    const [a, b] = [squat(kg).before, squat(kg).after].map((s) => Number(s.replace(" kg", "")));
    // Whole pounds, as the muscle region and Advanced lines show the same max (formatE1rm).
    expect(squat(lb)).toMatchObject({ before: formatE1rm(a, "lb"), after: formatE1rm(b, "lb"), change: `+${e1rmValue(b, "lb") - e1rmValue(a, "lb")} lb` });
    for (const r of lb) expect(`${r.before} ${r.after} ${r.change} ${r.line}`).not.toMatch(/\bkg\b/);
  });

  test("pounds: the change is always the difference of the two figures shown", () => {
    const shown = (s) => Number(s.replace(/[^\d.]/g, ""));
    const signed = (c) => (c === "No change" ? 0 : (c.startsWith("−") ? -1 : 1) * shown(c));
    // Stored bodyweights are to 0.1 kg: every pair from 40 to 160 kg up to 3 kg apart.
    let pairs = 0;
    for (const a of range(40, 160, 0.1)) {
      for (const step of range(-3, 3, 0.1)) {
        const b = Math.round((a + step) * 10) / 10;
        const [row] = compareRows(day("2026-01-01", a), day("2026-06-01", b), [], who, "lb");
        expect(Math.round((shown(row.after) - shown(row.before)) * 10) / 10).toBe(signed(row.change));
        pairs++;
      }
    }
    expect(pairs).toBeGreaterThan(70_000);
    // The reviewer's case: 40.0 kg to 38.3 kg.
    expect(compareRows(day("2026-01-01", 40), day("2026-06-01", 38.3), [], who, "lb")[0]).toMatchObject({ line: "88.2 lb to 84.4 lb", change: "−3.8 lb" });
    // Estimated maxes too, in whole pounds.
    for (const x of range(40, 300, 1)) {
      for (const y of [x - 7, x - 1, x, x + 1, x + 4]) {
        const sets = [
          { exerciseId: "back-squat", name: "Back squat", date: "2025-12-20", weightKg: x, reps: 1, done: true },
          { exerciseId: "back-squat", name: "Back squat", date: "2026-05-20", weightKg: y, reps: 1, done: true },
        ];
        const row = compareRows(day("2026-01-01", 80), day("2026-06-01", 80), sets, who, "lb").find((r) => r.label.toLowerCase().includes("squat"));
        expect(shown(row.after) - shown(row.before)).toBe(signed(row.change));
        expect(row.before).toMatch(/^\d+ lb$/);
      }
    }
  }, 60_000);
});

describe("the weekly check-in", () => {
  const TODAY = "2026-12-21";
  const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);
  const intake = (kcal) => Array.from({ length: 14 }, (_, i) => ({ date: back(i + 1), kcal }));
  const scales = (perWeek, kg = 80) => [14, 12, 10, 8, 6, 4, 2, 0].map((b) => ({ date: back(b), kg: Math.round((kg - (b / 7) * perWeek) * 10) / 10 }));
  const run = (o = {}) => weeklyCheckIn({ weighIns: scales(0), intake: intake(2500), currentKcal: 2500, adjustedSoFar: 0, goal: "maintain", sex: "male", age: 30, today: TODAY, ...o });

  test("kilos: the weekly figure reads exactly as before, over a range", () => {
    for (const kgWeek of range(-3, 3, 0.001)) expect(weeklyWeight(kgWeek)).toBe(`${formatNumber(Math.abs(kgWeek), { maximumFractionDigits: 1 })} kg`);
  });

  test("kilos: every reason reads exactly as before", () => {
    for (const perWeek of range(-1.2, 1.2, 0.1)) {
      for (const goal of ["lose", "maintain", "build"]) {
        const o = { weighIns: scales(perWeek), goal, intake: intake(2300) };
        expect(run({ ...o, weightUnit: "kg" })).toEqual(run(o));
        const r = run(o);
        if (r.status === "not-enough") continue;
        // The old words had the figure then "kg" written in: the same text.
        expect(r.reason).not.toContain("lb");
      }
    }
    expect(run({ weighIns: scales(0.5), goal: "build", intake: intake(2300) }).reason).toContain("up about 0.5 kg a week");
  });

  test("pounds: the trend and the pace in pounds, the sums unchanged", () => {
    for (const perWeek of range(-1.2, 1.2, 0.1)) {
      for (const goal of ["lose", "maintain", "build"]) {
        const o = { weighIns: scales(perWeek), goal, intake: intake(2300) };
        const kg = run(o);
        const lb = run({ ...o, weightUnit: "lb" });
        // Display only: the same decision, the same calories.
        const { reason: _a, ...kgRest } = kg;
        const { reason: _b, ...lbRest } = lb;
        expect(lbRest).toEqual(kgRest);
        expect(lb.reason.replace(/\bkcal\b/g, "")).not.toMatch(/\bkg\b/);
      }
    }
    const up = run({ weighIns: scales(0.5), goal: "build", intake: intake(2300), weightUnit: "lb" });
    expect(up.reason).toContain(`up about ${formatNumber(kgToLb(0.5), { maximumFractionDigits: 1 })} lb a week`);
    expect(weeklyWeight(-0.45, "lb")).toBe("1 lb");
  });

  test("saved: a member on pounds saves exactly main's words in kilos, and sees pounds", () => {
    for (const perWeek of range(-1.2, 1.2, 0.1)) {
      for (const goal of ["lose", "maintain", "build"]) {
        for (const hideNumbers of [false, true]) {
          const o = { weighIns: scales(perWeek), goal, intake: intake(2300), hideNumbers };
          const main = run(o);
          const pair = checkInToShowAndSave({ weighIns: scales(0), intake: intake(2500), currentKcal: 2500, adjustedSoFar: 0, sex: "male", age: 30, today: TODAY, ...o, weightUnit: "lb" });
          // What answerNutritionCheckIn gets (plan_checkins.reason) is main's check-in, word for word.
          expect(pair.saved).toEqual(main);
          expect(pair.shown).toEqual(run({ ...o, weightUnit: "lb" }));
          const kilos = checkInToShowAndSave({ weighIns: scales(0), intake: intake(2500), currentKcal: 2500, adjustedSoFar: 0, sex: "male", age: 30, today: TODAY, ...o, weightUnit: "kg" });
          expect(kilos.saved).toEqual(main);
          expect(kilos.shown).toEqual(main);
        }
      }
    }
    const up = checkInToShowAndSave({ weighIns: scales(0.5), intake: intake(2300), currentKcal: 2500, adjustedSoFar: 0, goal: "build", sex: "male", age: 30, today: TODAY, weightUnit: "lb" });
    expect(up.saved.reason).toContain("up about 0.5 kg a week");
    expect(up.shown.reason).toContain("up about 1.1 lb a week");
    expect(weeklyWeight(0.1, "lb")).toBe("0.2 lb");
  });
});

describe("the advanced e1RM line", () => {
  // Main's words, written out, with the name “Est. 1RM” (follow-ups 22).
  const old = (kg, c) => `Est. 1RM ${kg} kg${c === null ? "" : c === 0 ? ", the same as the 4 weeks before" : `, ${c > 0 ? "up" : "down"} ${Math.abs(c)} kg on the 4 weeks before`}`;

  test("kilos: exactly as before, over a range", () => {
    for (const kg of range(1, 400, 3)) {
      for (const c of [null, 0, ...range(-40, 40, 7)]) expect(e1rmLine({ kg, changeKg: c })).toBe(old(kg, c));
      expect(e1rmLine({ kg, changeKg: 5 }, "kg")).toBe(old(kg, 5));
    }
  });

  test("pounds: whole pounds, and the change adds up", () => {
    expect(e1rmLine({ kg: 100, changeKg: null }, "lb")).toBe("Est. 1RM 220 lb");
    expect(e1rmLine({ kg: 105, changeKg: 6 }, "lb")).toBe(`Est. 1RM 231 lb, up ${231 - Math.round(kgToLb(99))} lb on the 4 weeks before`);
    expect(e1rmLine({ kg: 100, changeKg: -5 }, "lb")).toBe("Est. 1RM 220 lb, down 11 lb on the 4 weeks before");
    expect(e1rmLine({ kg: 100, changeKg: 0 }, "lb")).toBe("Est. 1RM 220 lb, the same as the 4 weeks before");
    for (const kg of range(20, 300, 1)) {
      for (const c of range(-10, 10, 1)) {
        const line = e1rmLine({ kg, changeKg: c }, "lb");
        const [now, change] = [...line.matchAll(/(\d+) lb/g)].map((m) => Number(m[1]));
        const before = Math.round(kgToLb(kg - c));
        if (now === before) expect(line).toContain("the same as");
        else expect(change).toBe(Math.abs(now - before));
      }
    }
  });
});

describe("the exercise library's best set", () => {
  const set = (weightKg, reps) => ({ weightKg, reps, rpe: 8, done: true, setType: "working" });
  const workout = (exerciseId, sets, date = "2026-12-10") => ({ id: date, date, week: 1, programmeId: "p", dayId: "d", title: "", durationMin: 50, volumeKg: 0, prs: [], exercises: [{ exerciseId, name: exerciseById(exerciseId)?.name ?? exerciseId, isLower: false, sets }] });

  test("kilos: exactly as before, over a range", () => {
    for (const kg of range(0, 120, 2.5)) {
      const assisted = exerciseStats(exerciseById("assisted-pullup"), [workout("assisted-pullup", [set(kg, 8)])], 30);
      expect(assisted.bestSet).toBe(`8 reps · ${kg} kg help`);
      expect(exerciseStats(exerciseById("assisted-pullup"), [workout("assisted-pullup", [set(kg, 8)])], 30, "kg")).toEqual(assisted);
      if (kg > 0) {
        const sled = exerciseStats(exerciseById("sled-push-distance"), [workout("sled-push-distance", [set(kg, 20)])], 30);
        expect(sled.bestSet).toBe(`20 m · ${kg} kg`);
      }
    }
  });

  test("pounds: every kind of best set", () => {
    expect(exerciseStats(exerciseById("assisted-pullup"), [workout("assisted-pullup", [set(20, 8)])], 30, "lb").bestSet).toBe("8 reps · 44.1 lb help");
    expect(exerciseStats(exerciseById("sled-push-distance"), [workout("sled-push-distance", [set(80, 20)])], 30, "lb").bestSet).toBe("20 m · 176.4 lb");
    expect(exerciseStats(exerciseById("farmers-carry"), [workout("farmers-carry", [set(20, 60)])], 30, "lb").bestSet).toBe("60 sec · 44.1 lb");
    const bench = exerciseStats(exerciseById("bench-press"), [workout("bench-press", [set(80, 5)])], 30, "lb");
    // The 1RM stays in kg: the screen formats it in the member's unit.
    expect(bench).toMatchObject({ bestSet: "176.4 lb × 5", est1RM: 93 });
  });
});

describe("the volume badge", () => {
  test("kilos: the catalogue's own words", () => {
    for (const b of BADGES) expect(badgeHow(b)).toBe(b.how);
    expect(badgeSections([])).toEqual(badgeSections([], BADGES, "kg"));
    expect(badgeHow(BADGES.find((b) => b.id === VOLUME_BADGE.id))).toBe("Lift 25,000 kg total volume");
  });

  test("pounds: the goal rounded up, so lifting the figure shown earns it", () => {
    const def = BADGES.find((b) => b.id === VOLUME_BADGE.id);
    expect(badgeHow(def, "lb")).toBe("Lift 55,116 lb total volume");
    for (const b of BADGES) if (b.id !== VOLUME_BADGE.id) expect(badgeHow(b, "lb")).toBe(b.how);
    const row = badgeSections([], BADGES, "lb").flatMap((s) => s.rows).find((r) => r.id === VOLUME_BADGE.id);
    expect(row.how).toBe("Lift 55,116 lb total volume");
    expect(row.accessibilityLabel).toContain("55,116 lb");
    // The rule is game-replay's, in kg: 55,116 lb earns it, 55,115 lb does not.
    expect(activityBadges({ workouts: 0, prs: 0, volumeKg: VOLUME_BADGE.kg, proteinDays: 0, waterDays: 0 })).toContain(VOLUME_BADGE.id);
    expect(activityBadges({ workouts: 0, prs: 0, volumeKg: VOLUME_BADGE.kg - 0.01, proteinDays: 0, waterDays: 0 })).not.toContain(VOLUME_BADGE.id);
    expect(lbToKg(55_116)).toBeGreaterThanOrEqual(VOLUME_BADGE.kg);
    expect(lbToKg(55_115)).toBeLessThan(VOLUME_BADGE.kg);
  });
});

describe("body weight ranges", () => {
  const entry = (weightKg) => ({ date: "2026-12-21", weightKg });

  test("kilos: the same decisions as checkEntry and checkTarget, the range named with its unit (follow-ups 22)", () => {
    for (const kg of [10, 29.9, 30, 80, 300, 300.1, 400, Number.NaN, null]) {
      const check = checkEntry(entry(kg), 30);
      const out = entryErrorsIn(entry(kg), check, "kg");
      expect(Object.keys(out)).toEqual(check.ok ? [] : Object.keys(check.errors));
      if (out.weight && check.errors.weight === `Between ${METRIC_RANGES.weight[0]} and ${METRIC_RANGES.weight[1]}.`) expect(out.weight).toBe("Enter a weight from 30 kg to 300 kg.");
      const target = checkTarget({ goal: "maintain", targetKg: kg, targetDate: null, currentKg: 80, heightCm: 180, age: 30, today: "2026-12-21" });
      const shown = targetCheckIn(target, "kg");
      expect(shown.ok).toBe(target.ok);
      if (!target.ok) expect(shown).toMatchObject({ reason: target.reason, message: target.reason === "out-of-range" ? "Enter a weight from 30 kg to 300 kg." : target.message });
    }
    // checkEntry's own words are unchanged.
    expect(checkEntry(entry(20), 30).errors.weight).toBe(`Between ${METRIC_RANGES.weight[0]} and ${METRIC_RANGES.weight[1]}.`);
  });

  test("pounds: an out-of-range weight names the range in pounds; the check is unchanged", () => {
    expect(weightRangeLine("lb")).toBe("Enter a weight from 67 lb to 661 lb.");
    const low = entry(Math.round(weightToKg(60, "lb") * 10) / 10);
    expect(entryErrorsIn(low, checkEntry(low, 30), "lb")).toEqual({ weight: "Enter a weight from 67 lb to 661 lb." });
    // Nothing typed is not a range mistake, and other metrics keep their words.
    const none = { date: "2026-12-21", weightKg: null };
    expect(entryErrorsIn(none, checkEntry(none, 30), "lb")).toEqual(checkEntry(none, 30).errors);
    const fat = { date: "2026-12-21", weightKg: 80, bodyFatPct: 90 };
    expect(entryErrorsIn(fat, checkEntry(fat, 30), "lb")).toEqual(checkEntry(fat, 30).errors);
    expect(entryErrorsIn(entry(80), checkEntry(entry(80), 30), "lb")).toEqual({});
    const out = targetCheckIn(checkTarget({ goal: "maintain", targetKg: 400, targetDate: null, currentKg: 80, heightCm: 180, age: 30, today: "2026-12-21" }), "lb");
    expect(out).toMatchObject({ ok: false, reason: "out-of-range", message: "Enter a weight from 67 lb to 661 lb." });
    // The safety refusals carry no figure, so they read the same in pounds.
    const low2 = checkTarget({ goal: "lose", targetKg: 45, targetDate: null, currentKg: 80, heightCm: 180, age: 30, today: "2026-12-21" });
    expect(targetCheckIn(low2, "lb")).toBe(low2);
  });
});

describe("the best lifts form", () => {
  // Main's words, written out.
  const oldEstimate = (label, name, load, reps) => `Estimate from your ${label}: ${name} about ${Math.round(load / 2.5) * 2.5} kg for ${reps}.`;

  test("kilos: exactly as before, over a range", () => {
    for (const kg of range(5, 300, 2.5)) {
      for (const reps of [1, 5, 10]) {
        const line = swapEstimateLine("squat", "leg-press", kg, reps, 80);
        expect(line).toBe(oldEstimate("leg press", "squat", kg * 0.4, reps));
        expect(swapEstimateLine("squat", "leg-press", kg, reps, 80, "kg")).toBe(line);
      }
      const pull = swapEstimateLine("pull-up", "lat-pulldown", kg, 5, 80);
      const added = Math.round(kg / 0.9 - 80);
      if (added > 0) expect(pull).toBe(`Estimate from your lat pulldown: a pull-up with about ${added} kg added, 5 reps.`);
    }
    const assisted = LIFT_SWAPS["pull-up"].find((s) => s.exerciseId === "assisted-pullup");
    expect(assisted.hint).toBe("The help, in kg");
    expect(liftSwapHint(assisted)).toBe("The help, in kg");
    expect(knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat).toBe("Enter a weight in kg.");
    expect(liftErrorIn("Enter a weight in kg.")).toBe("Enter a weight in kg.");
  });

  test("pounds: the estimate, the hint and the mistake in pounds", () => {
    expect(swapEstimateLine("squat", "leg-press", 250, 5, 80, "lb")).toBe(`Estimate from your leg press: squat about ${Math.round(kgToLb(100) / 5) * 5} lb for 5.`);
    expect(swapEstimateLine("pull-up", "lat-pulldown", 90, 5, 80, "lb")).toBe(`Estimate from your lat pulldown: a pull-up with about ${Math.round(kgToLb(90 / 0.9 - 80))} lb added, 5 reps.`);
    const assisted = LIFT_SWAPS["pull-up"].find((s) => s.exerciseId === "assisted-pullup");
    expect(liftSwapHint(assisted, "lb")).toBe("The help, in lb");
    const plates = LIFT_SWAPS.squat.find((s) => s.exerciseId === "leg-press");
    expect(liftSwapHint(plates, "lb")).toBe(plates.hint);
    expect(liftErrorIn(knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat, "lb")).toBe("Enter a weight in lb.");
    expect(liftErrorIn(t("train:muscleMap.enterTheAddedWeightOr"), "lb")).toBe(t("train:muscleMap.enterTheAddedWeightOr"));
    expect(liftErrorIn(undefined, "lb")).toBeUndefined();
  });
});

describe("custom exercise hints", () => {
  test("kilos: exactly as before", () => {
    expect(CUSTOM_KINDS.find((k) => k.id === "weight_reps").hint).toBe("Log kg and reps");
    expect(CUSTOM_KINDS.find((k) => k.id === "assisted").hint).toBe("Log reps, and how much the machine or band helps, in kg. Your bodyweight minus that help is the load.");
    for (const k of CUSTOM_KINDS) expect(customKindHint(k.id, "kg")).toBe(k.hint);
  });

  test("pounds: the unit the member logs in", () => {
    expect(customKindHint("weight_reps", "lb")).toBe("Log lb and reps");
    expect(customKindHint("assisted", "lb")).toBe("Log reps, and how much the machine or band helps, in lb. Your bodyweight minus that help is the load.");
    expect(customKindHint("time", "lb")).toBe(CUSTOM_KINDS.find((k) => k.id === "time").hint);
  });
});

describe("the describe placeholder", () => {
  test("an example in the member's unit", () => {
    expect(t("coach:describe.workoutPlaceholder", { weight: exampleLift("kg") })).toBe("Bench press 3 sets of 8 at 60 kg, then 30 minutes on the bike");
    expect(t("coach:describe.workoutPlaceholder", { weight: exampleLift("lb") })).toBe("Bench press 3 sets of 8 at 135 lb, then 30 minutes on the bike");
  });
});
