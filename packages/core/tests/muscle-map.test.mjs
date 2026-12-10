import { describe, expect, it } from "bun:test";
import {
  bestLifts, earnedLevels, LEVEL_BADGES, muscleMap, NOT_ENOUGH_DATA, REGION_KEY_LIFTS, suggestedExercises, trainingSpan, VOLUME_BASIS_NOTE,
  VOLUME_REGIONS, weekByRegion, weekStart,
} from "../src/muscle-map.ts";
import { MUSCLE_REGIONS } from "../src/muscle-regions.ts";
import {
  ageBandFor, AGE_BANDS, BODYWEIGHT_BANDS, bodyweightBandFor, levelForRatio, STANDARD_LIFTS, standardFor, strengthStandardRows, thresholdsFor,
} from "../src/strength-standards.ts";

const TODAY = "2026-12-16"; // a Wednesday
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const set = (date, exerciseId, weightKg, reps, extra = {}) => ({ date, exerciseId, weightKg, reps, done: true, setType: "working", ...extra });
const man = (sets, extra = {}) => ({ sex: "male", age: 30, bodyweightKg: 80, today: TODAY, sets, ...extra });
const region = (map, r) => map.find((x) => x.region === r);
/** Three weeks of training: squats, bench and planks twice a week. */
const threeWeeks = (squatKg = 100, benchKg = 70) =>
  [0, 3, 7, 10, 14, 17, 20].flatMap((d) => [
    set(day(-d), "back-squat", squatKg, 5), set(day(-d), "back-squat", squatKg, 5),
    set(day(-d), "bench-press", benchKg, 5),
    set(day(-d), "front-plank", 0, 45), set(day(-d), "front-plank", 0, 45),
  ]);

describe("strength standards", () => {
  it("has a row for every lift, sex, age band and bodyweight band", () => {
    const rows = strengthStandardRows();
    expect(rows).toHaveLength(STANDARD_LIFTS.length * 2 * AGE_BANDS.length * BODYWEIGHT_BANDS.length);
    for (const r of rows) {
      expect(r.intermediate).toBeGreaterThan(0);
      expect(r.advanced).toBeGreaterThan(r.intermediate);
      expect(r.elite).toBeGreaterThan(r.advanced);
    }
  });

  it("puts an 80 kg man of 30 at Advanced from a 1.5 x bodyweight squat", () => {
    expect(standardFor("squat", "male", 30, 80)).toEqual({ intermediate: 1, advanced: 1.5, elite: 2.4 });
  });

  it("keeps Elite below the 90th percentile of drug-tested powerlifters aged 18 to 35 (van den Hoek 2024)", () => {
    const p90 = { male: { squat: 2.83, bench: 1.95, deadlift: 3.25 }, female: { squat: 2.26, bench: 1.35, deadlift: 2.66 } };
    for (const sex of ["male", "female"]) for (const lift of ["squat", "bench", "deadlift"]) {
      const ref = sex === "male" ? 80 : 60;
      expect(standardFor(lift, sex, 25, ref).elite).toBeLessThan(p90[sex][lift]);
    }
  });

  it("asks less of older, younger and heavier members, as strength scales with age and bodyweight^0.67", () => {
    const at = (age, kg) => standardFor("deadlift", "female", age, kg).advanced;
    expect(at(55, 60)).toBeLessThan(at(30, 60));
    expect(at(15, 60)).toBeLessThan(at(17, 60));
    expect(at(17, 60)).toBeLessThan(at(30, 60));
    expect(at(30, 90)).toBeLessThan(at(30, 60));
    expect(thresholdsFor("bench", "male", "18-39", 75).advanced).toBe(1.15);
  });

  it("finds bands for any age and bodyweight, with no levels under 13", () => {
    expect(ageBandFor(12)).toBeNull();
    expect(ageBandFor(13)).toBe("13-15");
    expect(ageBandFor(0)).toBe("18-39");
    expect(ageBandFor(85)).toBe("80+");
    expect(bodyweightBandFor(30)).toBe(45);
    expect(bodyweightBandFor(80)).toBe(75);
    expect(bodyweightBandFor(200)).toBe(125);
  });

  it("scores a ratio with how far it is towards the next level", () => {
    const t = { intermediate: 1, advanced: 1.5, elite: 2.4 };
    expect(levelForRatio(0.5, t)).toEqual({ level: "beginner", score: 1.5 });
    expect(levelForRatio(1, t)).toEqual({ level: "intermediate", score: 2 });
    expect(levelForRatio(1.25, t).score).toBeCloseTo(2.5);
    expect(levelForRatio(3, t)).toEqual({ level: "elite", score: 4 });
  });
});

describe("muscle map", () => {
  it("stays grey until 2 weeks of training are logged", () => {
    const map = muscleMap(man([set(day(0), "back-squat", 140, 5)]));
    for (const r of map) {
      expect(r.status).toBe("not-enough");
      expect(r.next).toBe(NOT_ENOUGH_DATA);
    }
    expect(trainingSpan([set(day(-13), "back-squat", 60, 5)], TODAY)).toEqual({ days: 14, enough: true, first: day(-13) });
  });

  it("levels quads from the best squat in the last 90 days and says what the next level needs", () => {
    const map = muscleMap(man(threeWeeks(100)));
    const quads = region(map, "quadriceps");
    // 100 kg x 5 is an estimated 1RM of 117 kg: 1.46 x bodyweight.
    expect(quads).toMatchObject({ basis: "strength", status: "level", level: "intermediate" });
    expect(quads.lifts[0]).toMatchObject({ lift: "squat", e1rmKg: 117 });
    expect(quads.next).toBe("Squat 1.5 x bodyweight for Advanced");
    const stronger = region(muscleMap(man(threeWeeks(120))), "quadriceps");
    expect(stronger.level).toBe("advanced");
    expect(stronger.next).toBe("Squat 2.4 x bodyweight for Elite");
  });

  it("ignores warm-ups, sets not done, sets over 12 reps and sets older than 90 days", () => {
    const sets = [
      ...threeWeeks(60),
      set(day(-1), "back-squat", 200, 5, { setType: "warmup" }),
      set(day(-1), "back-squat", 200, 5, { done: false }),
      set(day(-1), "back-squat", 150, 15),
      set(day(-90), "back-squat", 200, 3),
    ];
    expect(bestLifts(man(sets)).get("squat").e1rmKg).toBe(70);
  });

  it("counts bodyweight for pull-ups, and takes assistance off", () => {
    const pull = (id, kg, reps) => bestLifts(man([set(day(-1), id, kg, reps)])).get("pull-up").e1rmKg;
    expect(pull("chin-up", 0, 8)).toBe(101);
    expect(pull("weighted-pull-up", 20, 3)).toBe(110);
    expect(pull("assisted-pullup", 30, 10)).toBe(67);
  });

  it("asks for a key lift when a strength region has none", () => {
    const chest = region(muscleMap(man(threeWeeks().filter((s) => s.exerciseId !== "bench-press"))), "chest");
    expect(chest).toMatchObject({ status: "needs-lift", level: null, next: "Log a bench press to see your level" });
  });

  it("levels abs, obliques, forearms and calves on training volume, not a strength test", () => {
    const abs = region(muscleMap(man(threeWeeks())), "abs");
    expect(abs.basis).toBe("volume");
    expect(abs.status).toBe("level");
    expect(abs.weeklySets).toBeGreaterThanOrEqual(3);
    expect(abs.level).toBe("intermediate");
    expect(abs.next).toBe("6 sets a week, and beat a best set, for Advanced");
    expect(VOLUME_REGIONS).toEqual(["abs", "obliques", "forearm", "calves"]);
    for (const r of VOLUME_REGIONS) expect(REGION_KEY_LIFTS[r]).toEqual([]);
    expect(VOLUME_BASIS_NOTE).toBe("Based on your training, not a strength test");
  });

  it("fills strength regions on day one from typed-in best lifts, which never earn XP", () => {
    const input = man([], { knownLifts: [{ lift: "squat", weightKg: 140, reps: 3, date: TODAY }] });
    const quads = region(muscleMap(input), "quadriceps");
    expect(quads).toMatchObject({ status: "level", level: "advanced", typedInOnly: true });
    expect(region(muscleMap(input), "abs").status).toBe("not-enough");
    expect(earnedLevels(input)).toEqual({});
  });

  it("prefers a logged set to a typed-in lift of the same strength", () => {
    const lifts = bestLifts(man([set(day(-1), "back-squat", 100, 5)], { knownLifts: [{ lift: "squat", weightKg: 100, reps: 5, date: day(-1) }] }));
    expect(lifts.get("squat").typedIn).toBe(false);
  });

  it("never uses the word weak", () => {
    const maps = [muscleMap(man([])), muscleMap(man(threeWeeks(40, 20))), muscleMap(man(threeWeeks(200, 160)))];
    for (const map of maps) for (const r of map) expect(`${r.label} ${r.next}`.toLowerCase()).not.toContain("weak");
  });

  it("covers all 17 regions in order", () => {
    expect(muscleMap(man([])).map((r) => r.region)).toEqual([...MUSCLE_REGIONS]);
  });
});

describe("this week", () => {
  const plan = [
    { dayLabel: "Mon", exercises: [{ id: "bench-press", name: "Barbell Bench Press", sets: 4 }] },
    { dayLabel: "Fri", exercises: [{ id: "back-squat", name: "Back Squat", sets: 4 }] },
  ];

  it("counts sets from Monday, primary muscles 1 and secondary 0.5, against the plan", () => {
    expect(weekStart(TODAY)).toBe("2026-12-14");
    const week = weekByRegion([set("2026-12-14", "bench-press", 60, 8), set("2026-12-13", "bench-press", 60, 8)], plan, TODAY);
    const chest = week.find((w) => w.region === "chest");
    expect(chest).toMatchObject({ done: 1, target: 4, dueSoFar: 4, undertrained: true });
    expect(week.find((w) => w.region === "triceps").done).toBe(0.5);
  });

  it("marks only muscles behind the plan so far", () => {
    const sets = [1, 2, 3, 4].map(() => set("2026-12-14", "bench-press", 60, 8));
    const week = weekByRegion(sets, plan, TODAY);
    expect(week.find((w) => w.region === "chest").undertrained).toBe(false);
    // Friday's squats are not due yet on Wednesday.
    expect(week.find((w) => w.region === "quadriceps")).toMatchObject({ target: 4, dueSoFar: 0, undertrained: false });
  });

  it("does not count today's session as due until the day is over", () => {
    const wednesday = [{ dayLabel: "Wed", exercises: [{ id: "back-squat", name: "Back Squat", sets: 4 }] }];
    const quads = weekByRegion([], wednesday, TODAY).find((w) => w.region === "quadriceps");
    expect(quads).toMatchObject({ target: 4, dueSoFar: 0, undertrained: false });
  });

  it("sums up the week in one short line", () => {
    expect(weekSummary(weekByRegion([], null, TODAY))).toBe("No sets this week yet.");
    expect(weekSummary(weekByRegion([1, 2, 3, 4].map(() => set("2026-12-14", "bench-press", 60, 8)), plan, TODAY))).toBe("On track with the plan so far.");
    const many = [{ dayLabel: "Mon", exercises: ["bench-press", "back-squat", "barbell-row", "ohp", "conv-deadlift"].map((id) => ({ id, name: id, sets: 4 })) }];
    expect(weekSummary(weekByRegion([], many, TODAY))).toMatch(/^Behind the plan so far: [a-z ,]+ and \d+ more\.$/);
  });
});

describe("suggestions and level-ups", () => {
  it("suggests the key lift first, then exercises for that muscle", () => {
    const list = suggestedExercises("chest", []);
    expect(list[0].id).toBe("bench-press");
    expect(list).toHaveLength(3);
    expect(suggestedExercises("calves", []).length).toBeGreaterThan(0);
  });

  it("has a badge for each level above Beginner", () => {
    expect(LEVEL_BADGES).toEqual({ intermediate: "muscle-intermediate", advanced: "muscle-advanced", elite: "muscle-elite" });
  });
});

import { mapSetsFromWorkouts, partForRegion, regionForPart, weekSummary } from "../src/muscle-map.ts";
import { MUSCLE_REGIONS as ALL_REGIONS } from "../src/muscle-regions.ts";

describe("muscle map screens", () => {
  it("flattens finished workouts into sets", () => {
    const w = { id: "w", date: "2026-12-01", week: 1, programmeId: "p", dayId: "d", title: "Lower", durationMin: 50, volumeKg: 0, prs: [],
      exercises: [{ exerciseId: "back-squat", name: "Back Squat", isLower: true, sets: [{ weightKg: 100, reps: 5, rpe: 8, done: true, setType: "working" }, { weightKg: 60, reps: 5, rpe: 5, done: true, setType: "warmup" }] }] };
    expect(mapSetsFromWorkouts([w])).toEqual([
      { date: "2026-12-01", exerciseId: "back-squat", name: "Back Squat", weightKg: 100, reps: 5, done: true, setType: "working" },
      { date: "2026-12-01", exerciseId: "back-squat", name: "Back Squat", weightKg: 60, reps: 5, done: true, setType: "warmup" },
    ]);
  });

  it("maps diagram parts to regions and back, shoulders split by side", () => {
    expect(regionForPart("deltoids", "front")).toBe("front-deltoids");
    expect(regionForPart("deltoids", "back")).toBe("back-deltoids");
    expect(regionForPart("adductors", "front")).toBe("adductor");
    expect(regionForPart("head", "front")).toBeNull();
    for (const r of ALL_REGIONS) {
      const p = partForRegion(r);
      if (r === "abductors") { expect(p).toBeNull(); continue; }
      const side = p.side === "both" ? "front" : p.side;
      expect(regionForPart(p.part, side)).toBe(r);
    }
  });
});

import { knownLiftsFromForm } from "../src/muscle-map.ts";
import { defaultOnboardingAnswers, ONBOARDING_STEPS, restoreOnboardingAnswers } from "../src/onboarding-flow.ts";

describe("know your best lifts", () => {
  it("keeps filled rows, skips empty ones and flags half-filled or out of range ones", () => {
    const out = knownLiftsFromForm({
      squat: { weight: "140", reps: "3" },
      bench: { weight: "", reps: "" },
      deadlift: { weight: "180", reps: "" },
      "overhead-press": { weight: "60", reps: "15" },
      "pull-up": { weight: "0", reps: "8" },
    });
    expect(out.lifts).toEqual([{ lift: "squat", weightKg: 140, reps: 3 }, { lift: "pull-up", weightKg: 0, reps: 8 }]);
    expect(out.errors).toEqual({ deadlift: "Enter 1 to 12 reps.", "overhead-press": "Enter 1 to 12 reps." });
    expect(knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat).toBe("Enter a weight in kg.");
  });

  it("is an optional onboarding step after body, kept across a restart", () => {
    expect(ONBOARDING_STEPS.indexOf("lifts")).toBe(ONBOARDING_STEPS.indexOf("body") + 1);
    expect(defaultOnboardingAnswers().bestLifts).toEqual({});
    const back = restoreOnboardingAnswers({ ...defaultOnboardingAnswers(), bestLifts: { squat: { weight: "140kg", reps: "3x" }, curl: { weight: "1", reps: "1" } } });
    expect(back.bestLifts).toEqual({ squat: { weight: "140", reps: "3" } });
  });
});
