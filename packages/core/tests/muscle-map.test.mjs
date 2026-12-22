import { describe, expect, it } from "bun:test";
import {
  bestLifts, earnedLevels, LEVEL_BADGES, muscleMap, NOT_ENOUGH_DATA, REGION_KEY_LIFTS, suggestedExercises, trainingSpan, VOLUME_BASIS_NOTE,
  setsText, VOLUME_REGIONS, weekByRegion, weekStart,
} from "../src/muscle-map.ts";
import { contrast, MUSCLE_SHADES, simulateColourBlind } from "../src/muscle-colours.ts";
import { MUSCLE_REGIONS } from "../src/muscle-regions.ts";
import {
  ageBandFor, AGE_BANDS, BODYWEIGHT_BANDS, bodyweightBandFor, isEstimatedLift, LEVEL_SHARE, levelForRatio, P90, STANDARD_LIFTS, standardFor, strengthStandardRows, thresholdsFor,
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

  it("sets Intermediate, Advanced and Elite at 40, 65 and 85% of the 90th percentile", () => {
    expect(standardFor("squat", "male", 30, 80)).toEqual({ intermediate: 1.15, advanced: 1.85, elite: 2.4 });
    for (const sex of ["male", "female"]) for (const lift of STANDARD_LIFTS) {
      if (lift === "pull-up") continue;
      const t = thresholdsFor(lift, sex, "18-39", sex === "male" ? 75 : 55);
      for (const l of ["intermediate", "advanced", "elite"]) expect(Math.abs(t[l] - P90[sex][lift] * LEVEL_SHARE[l])).toBeLessThanOrEqual(0.025 + 1e-9);
    }
  });

  it("makes a 1.2 x bodyweight bench Intermediate for an 80 kg man", () => {
    expect(levelForRatio(1.2, standardFor("bench", "male", 30, 80)).level).toBe("intermediate");
    expect(levelForRatio(1.25, standardFor("bench", "male", 30, 80)).level).toBe("advanced");
  });

  it("asks for one unassisted pull-up for Intermediate, at any sex, age and bodyweight", () => {
    for (const r of strengthStandardRows()) if (r.lift === "pull-up") expect(r.intermediate).toBeGreaterThanOrEqual(1);
    const level = (id, kg, reps, bw = 80.4) => bestLifts({ ...man([set(day(-1), id, kg, reps)]), sex: "female", bodyweightKg: bw }).get("pull-up").level;
    expect(level("neutral-pullup", 0, 1)).toBe("intermediate");
    expect(level("assisted-pullup", 20, 10)).toBe("beginner");
  });

  it("marks every lift without published norms as an estimate", () => {
    expect(STANDARD_LIFTS.filter((l) => !isEstimatedLift(l))).toEqual(["squat", "bench", "deadlift"]);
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
    expect(thresholdsFor("bench", "male", "18-39", 75).advanced).toBe(1.25);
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
      expect(r.next).toBe(NOT_ENOUGH_DATA());
    }
    expect(trainingSpan([set(day(-13), "back-squat", 60, 5)], TODAY)).toEqual({ days: 14, enough: true, first: day(-13) });
  });

  it("levels quads from the best squat in the last 90 days and says what the next level needs", () => {
    const map = muscleMap(man(threeWeeks(100)));
    const quads = region(map, "quadriceps");
    // 100 kg x 5 is an estimated 1RM of 117 kg: 1.46 x bodyweight.
    expect(quads).toMatchObject({ basis: "strength", status: "level", level: "intermediate" });
    expect(quads.lifts[0]).toMatchObject({ lift: "squat", e1rmKg: 117 });
    expect(quads.next).toBe("Squat 1.85 x bodyweight for Advanced");
    const stronger = region(muscleMap(man(threeWeeks(130))), "quadriceps");
    expect(stronger.level).toBe("advanced");
    expect(stronger.next).toBe("Squat 2.4 x bodyweight for Elite");
  });

  it("ignores warm-ups, sets not done, sets over 10 reps and sets older than 90 days", () => {
    const sets = [
      ...threeWeeks(60),
      set(day(-1), "back-squat", 200, 5, { setType: "warmup" }),
      set(day(-1), "back-squat", 200, 5, { done: false }),
      set(day(-1), "back-squat", 150, 11),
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

  it("calls a level estimated only when no lift with published norms backs it", () => {
    const ohp = threeWeeks(60, 40).map((s) => (s.exerciseId === "back-squat" ? set(s.date, "ohp", 60, 5) : s));
    const map = muscleMap(man(ohp));
    expect(region(map, "front-deltoids")).toMatchObject({ estimated: true });
    expect(region(map, "front-deltoids").lifts[0].lift).toBe("overhead-press");
    expect(region(map, "chest").estimated).toBe(false);
    expect(region(muscleMap(man(threeWeeks())), "quadriceps").estimated).toBe(false);
    expect(region(map, "abs").estimated).toBe(false);
    // Bench and overhead press at the same level: the bench backs it.
    const both = muscleMap(man(ohp.map((s) => (s.exerciseId === "bench-press" ? { ...s, weightKg: 100 } : s))));
    expect(region(both, "front-deltoids").lifts.map((l) => l.level)).toEqual(["advanced", "advanced"]);
    expect(region(both, "front-deltoids").estimated).toBe(false);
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
    expect(VOLUME_BASIS_NOTE()).toBe("Based on your training, not a strength test");
  });

  it("fills strength regions on day one from typed-in best lifts, which never earn XP", () => {
    const input = man([], { knownLifts: [{ lift: "squat", weightKg: 150, reps: 3, date: TODAY }] });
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
  const session = (status, ...ids) => ({ status, day: { exercises: ids.map((id) => ({ id, name: id, sets: 4 })) } });
  const chest = (week) => week.find((w) => w.region === "chest");
  const bench = (n) => Array.from({ length: n }, () => set("2026-12-14", "bench-press", 60, 8));

  it("counts sets from Monday, primary muscles 1 and secondary 0.5, against the plan", () => {
    expect(weekStart(TODAY)).toBe("2026-12-14");
    const week = weekByRegion([...bench(1), set("2026-12-13", "bench-press", 60, 8)], [session("missed", "bench-press")], TODAY);
    expect(chest(week)).toMatchObject({ done: 1, target: 4, status: "behind" });
    expect(week.find((w) => w.region === "triceps").done).toBe(0.5);
  });

  it("is behind only when a session for that muscle was missed", () => {
    const week = weekByRegion([], [session("missed", "bench-press"), session("upcoming", "back-squat"), session("today", "calf-raise")], TODAY);
    expect(chest(week).status).toBe("behind");
    expect(week.find((w) => w.region === "quadriceps").status).toBe("to-come");
    expect(week.find((w) => w.region === "calves").status).toBe("to-come");
    expect(week.find((w) => w.region === "biceps").status).toBe("none");
  });

  it("is not behind for skipped sets in a done session, or once other workouts cover the missed one", () => {
    expect(chest(weekByRegion(bench(2), [session("done", "bench-press")], TODAY)).status).toBe("trained");
    expect(chest(weekByRegion(bench(4), [session("missed", "bench-press")], TODAY)).status).toBe("trained");
  });

  it("is trained once one of its sessions is done, with another still ahead", () => {
    expect(chest(weekByRegion(bench(4), [session("done", "bench-press"), session("upcoming", "bench-press")], TODAY))).toMatchObject({ target: 8, status: "trained" });
  });

  it("ignores sessions from before the plan began", () => {
    expect(chest(weekByRegion([], [session("before", "bench-press")], TODAY))).toMatchObject({ target: 0, status: "none" });
  });

  it("shows sets as whole numbers, with about when half sets were rounded", () => {
    expect(setsText(2, 11)).toBe("2 of 11 sets");
    expect(setsText(1.5, 10.5)).toBe("about 2 of 11 sets");
    expect(setsText(0.5, 11)).toBe("about 1 of 11 sets");
    expect(setsText(10.5, 11)).toBe("about 10 of 11 sets");
    expect(setsText(0, 11)).toBe("0 of 11 sets");
    expect(setsText(0, 1)).toBe("0 of 1 set");
    expect(setsText(12.5, 11)).toBe("about 13 of 11 sets");
    expect(setsText(1, 0)).toBe("1 set");
    for (let d = 0; d < 30; d += 0.5) for (let t = 0; t < 30; t += 0.5) expect(setsText(d, t)).not.toContain(".");
  });

  it("sums up the week in one short line", () => {
    const line = (sets, sessions) => weekSummary(weekByRegion(sets, sessions, TODAY));
    expect(line([], null)).toBe("No sets this week yet.");
    expect(line(bench(4), [session("done", "bench-press")])).toBe("On track. Every planned muscle trained.");
    expect(line([], [session("upcoming", "calf-raise")])).toBe("1 muscle still to come.");
    expect(line(bench(4), [session("done", "bench-press"), session("upcoming", "calf-raise")])).toBe("On track. 1 muscle still to come.");
    expect(line([], [session("missed", "bench-press", "back-squat", "barbell-row", "conv-deadlift"), session("today", "calf-raise")])).toMatch(/^Behind after a missed session: [a-z ,]+ and \d+ more\. 1 muscle still to come\.$/);
  });

  it("is never on track when a done session left planned muscles with no sets", () => {
    const line = (sets, sessions) => weekSummary(weekByRegion(sets, sessions, TODAY));
    // One set of squats from a full-body session: the other muscles it planned are not on track.
    const squat = [set("2026-12-14", "back-squat", 20, 15)];
    const fullBody = session("done", "back-squat", "bench-press", "barbell-row");
    const week = weekByRegion(squat, [fullBody, session("upcoming", "calf-raise")], TODAY);
    expect(chest(week)).toMatchObject({ status: "none", skipped: true });
    expect(week.find((w) => w.region === "quadriceps").skipped).toBe(false);
    const text = line(squat, [fullBody, session("upcoming", "calf-raise")]);
    expect(text).not.toMatch(/On track/);
    expect(text).toMatch(/^Planned but not trained yet: [a-z0-9 ,]+\. 1 muscle still to come\.$/);
    expect(text).toContain("chest");
    // Half a set (a secondary muscle once) where the session planned whole sets of it is not trained yet, and the
    // map does not colour it Trained either; one whole set is.
    const triceps = (w) => w.find((x) => x.region === "triceps");
    const pushdowns = session("done", "cable-tricep-pushdown");
    expect(triceps(weekByRegion(bench(1), [pushdowns], TODAY))).toMatchObject({ done: 0.5, skipped: true, status: "none" });
    expect(triceps(weekByRegion([set("2026-12-14", "cable-tricep-pushdown", 20, 12)], [pushdowns], TODAY)).skipped).toBe(false);
    // A muscle behind after a missed session is never also counted as skipped: the behind line covers it.
    const both = weekByRegion([], [session("done", "bench-press"), session("missed", "bench-press")], TODAY);
    expect(chest(both)).toMatchObject({ status: "behind", skipped: false });
    expect(weekSummary(both)).toMatch(/^Behind after a missed session: chest/);
    // Every planned muscle with sets, some short: still on track, as before.
    expect(line(bench(2), [session("done", "bench-press")])).toBe("On track. Every planned muscle trained.");
  });
});

describe("level colours", () => {
  it("steps clearly from dark to light, at 3:1 or more on the card and 1.5:1 or more between neighbours", () => {
    for (const scheme of ["light", "dark"]) {
      const { surface, empty, levels } = MUSCLE_SHADES[scheme];
      expect(levels).toHaveLength(4);
      for (const l of levels) expect(contrast(l, surface)).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < 4; i++) expect(contrast(levels[i], levels[i - 1])).toBeGreaterThanOrEqual(1.5);
      expect(contrast(levels[0], empty)).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps the four levels apart with colour blindness", () => {
    for (const scheme of ["light", "dark"]) {
      const levels = MUSCLE_SHADES[scheme].levels;
      for (const kind of ["protanopia", "deuteranopia", "tritanopia"])
        for (let i = 1; i < 4; i++) expect(contrast(simulateColourBlind(levels[i], kind), simulateColourBlind(levels[i - 1], kind))).toBeGreaterThanOrEqual(1.4);
    }
  });

  it("keeps Trained, Behind and Still to come apart, with and without colour blindness", () => {
    for (const scheme of ["light", "dark"]) {
      const { trained, behind, toCome } = MUSCLE_SHADES[scheme].week;
      for (const kind of [null, "protanopia", "deuteranopia", "tritanopia"]) {
        const see = (x) => (kind ? simulateColourBlind(x, kind) : x);
        for (const [a, b] of [[trained, behind], [behind, toCome], [trained, toCome]]) expect(contrast(see(a), see(b))).toBeGreaterThanOrEqual(1.35);
      }
    }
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
      exercises: [{ exerciseId: "back-squat", name: "Back squat", isLower: true, sets: [{ weightKg: 100, reps: 5, rpe: 8, done: true, setType: "working" }, { weightKg: 60, reps: 5, rpe: 5, done: true, setType: "warmup" }] }] };
    expect(mapSetsFromWorkouts([w])).toEqual([
      { date: "2026-12-01", exerciseId: "back-squat", name: "Back squat", weightKg: 100, reps: 5, done: true, setType: "working" },
      { date: "2026-12-01", exerciseId: "back-squat", name: "Back squat", weightKg: 60, reps: 5, done: true, setType: "warmup" },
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
    expect(out.errors).toEqual({ deadlift: "Enter 1 to 10 reps.", "overhead-press": "Enter 1 to 10 reps." });
    expect(knownLiftsFromForm({ squat: { weight: "0", reps: "5" } }).errors.squat).toBe("Enter a weight in kg.");
  });

  it("is an optional onboarding step after body, kept across a restart", () => {
    expect(ONBOARDING_STEPS.indexOf("lifts")).toBe(ONBOARDING_STEPS.indexOf("body") + 1);
    expect(defaultOnboardingAnswers().bestLifts).toEqual({});
    const back = restoreOnboardingAnswers({ ...defaultOnboardingAnswers(), bestLifts: { squat: { weight: "140kg", reps: "3x" }, curl: { weight: "1", reps: "1" } } });
    expect(back.bestLifts).toEqual({ squat: { weight: "140", reps: "3" } });
  });
});

const { LIFT_SWAPS, swapFor, swapLoad, swapEstimateLine } = await import("../src/muscle-map.ts");
const { linkRatio } = await import("../src/lift-estimates.ts");
const { EXERCISES } = await import("../src/exercises.ts");

describe("lift swaps in Know your best lifts", () => {
  const ids = new Set(EXERCISES.map((e) => e.id));
  const LIFT_OF = { bench: "bench-press", squat: "back-squat", deadlift: "conv-deadlift", "overhead-press": "ohp", "pull-up": "neutral-pullup" };

  it("offers the alternatives asked for, in order, each a real exercise", () => {
    expect(Object.fromEntries(Object.entries(LIFT_SWAPS).map(([k, v]) => [k, v.map((s) => s.label)]))).toEqual({
      bench: ["Bench press", "Flat dumbbell press", "Machine chest press"],
      squat: ["Squat", "Hack squat", "Leg press"],
      deadlift: ["Deadlift", "Trap bar deadlift", "Romanian deadlift"],
      "overhead-press": ["Overhead press", "Dumbbell shoulder press"],
      "pull-up": ["Pull-up", "Lat pulldown", "Assisted pull-up"],
    });
    for (const list of Object.values(LIFT_SWAPS)) for (const s of list) expect(`${s.exerciseId} ${ids.has(s.exerciseId) || s.exerciseId === "neutral-pullup" ? "known" : "unknown"}`).toBe(`${s.exerciseId} known`);
  });

  it("every alternative states its estimate; the lift itself has none", () => {
    for (const list of Object.values(LIFT_SWAPS)) {
      expect(list[0].convert).toBeNull();
      for (const s of list.slice(1)) {
        expect(s.convert).not.toBeNull();
        expect(s.estimate).toMatch(/taken as/);
      }
    }
  });

  it("uses the same ratios as the first-weight estimates where both link the lifts", () => {
    const lift = (exerciseId) => Object.entries(LIFT_SWAPS).find(([, v]) => v.some((s) => s.exerciseId === exerciseId))[0];
    const checked = [];
    for (const list of Object.values(LIFT_SWAPS)) for (const s of list.slice(1)) {
      const main = LIFT_OF[lift(s.exerciseId)];
      const c = s.convert;
      if (c.per !== "load" && c.per !== "dumbbell") continue;
      // swap → main: main = swap × factor. Links run either way.
      const fwd = linkRatio(main, s.exerciseId);
      const back = linkRatio(s.exerciseId, main);
      if (fwd !== null) { expect(c.factor).toBeCloseTo(fwd, 6); checked.push(s.exerciseId); }
      else if (back !== null) { expect(c.factor).toBeCloseTo(1 / back, 6); checked.push(s.exerciseId); }
    }
    expect(checked.sort()).toEqual(["db-bench-press", "rdl", "seated-db-press", "trap-bar-deadlift"]);
  });

  it("converts each alternative to the lift's load", () => {
    expect(swapLoad("bench", "db-bench-press", 37, 80)).toBeCloseTo(100, 6);
    expect(swapLoad("bench", "machine-chest-press", 100, 80)).toBeCloseTo(85, 6);
    expect(swapLoad("squat", "hack-squat", 100, 80)).toBeCloseTo(80, 6);
    expect(swapLoad("squat", "leg-press", 250, 80)).toBeCloseTo(100, 6);
    expect(swapLoad("deadlift", "trap-bar-deadlift", 200, 80)).toBeCloseTo(180, 6);
    expect(swapLoad("deadlift", "rdl", 70, 80)).toBeCloseTo(100, 6);
    expect(swapLoad("overhead-press", "seated-db-press", 19, 80)).toBeCloseTo(50, 6);
    // Pull-ups: the total load pulled, bodyweight included.
    expect(swapLoad("pull-up", "lat-pulldown", 72, 80)).toBeCloseTo(80, 6);
    expect(swapLoad("pull-up", "assisted-pullup", 20, 80)).toBe(60);
    expect(swapLoad("pull-up", "lat-pulldown", 72, 0)).toBeNull();
    expect(swapFor("bench", "bench-press")).toBeNull();
    expect(swapFor("bench", "leg-press")).toBeNull();
  });

  it("says plainly that a level from an alternative is an estimate", () => {
    expect(swapEstimateLine("squat", "leg-press", 250, 5, 80)).toBe("Estimate from your leg press: squat about 100 kg for 5.");
    expect(swapEstimateLine("pull-up", "lat-pulldown", 72, 8, 80)).toBe("Estimate from your lat pulldown: a bodyweight pull-up, 8 reps.");
    expect(swapEstimateLine("pull-up", "assisted-pullup", 20, 5, 80)).toBe("Estimate from your assisted pull-up: a pull-up with some help, 5 reps.");
    expect(swapEstimateLine("pull-up", "lat-pulldown", 72, 8, 0)).toBe("Add your weight to estimate your pull-up from this.");
    expect(swapEstimateLine("squat", "back-squat", 100, 5, 80)).toBeNull();
    // An empty weight box is no estimate, not “about 0 kg”.
    expect(swapEstimateLine("squat", "leg-press", 0, 5, 80)).toBeNull();
    expect(swapEstimateLine("squat", "leg-press", Number.NaN, 5, 80)).toBeNull();
    expect(swapEstimateLine("pull-up", "assisted-pullup", 0, 5, 80)).toBe("Estimate from your assisted pull-up: a bodyweight pull-up, 5 reps.");
  });

  it("the form keeps the alternative, and allows 0 kg of help", () => {
    const { lifts, errors } = knownLiftsFromForm({
      squat: { weight: "250", reps: "5", exerciseId: "leg-press" },
      bench: { weight: "100", reps: "5", exerciseId: "bench-press" },
      "pull-up": { weight: "0", reps: "3", exerciseId: "assisted-pullup" },
      deadlift: { weight: "0", reps: "5", exerciseId: "rdl" },
    });
    expect(lifts).toEqual([
      { lift: "squat", weightKg: 250, reps: 5, exerciseId: "leg-press" },
      { lift: "bench", weightKg: 100, reps: 5 },
      { lift: "pull-up", weightKg: 0, reps: 3, exerciseId: "assisted-pullup" },
    ]);
    expect(errors).toEqual({ deadlift: "Enter a weight in kg." });
  });

  it("levels from an alternative are labelled, and a logged set of the lift still wins", () => {
    const base = { sex: "male", age: 30, bodyweightKg: 80, today: TODAY, sets: [] };
    const typed = bestLifts({ ...base, knownLifts: [{ lift: "squat", weightKg: 250, reps: 5, date: TODAY, exerciseId: "leg-press" }] }).get("squat");
    expect(typed.typedIn).toBe(true);
    expect(typed.estimatedFrom).toBe("Leg press");
    expect(typed.e1rmKg).toBe(Math.round(100 * (1 + 5 / 30)));
    const logged = bestLifts({ ...base, sets: [{ date: TODAY, exerciseId: "back-squat", weightKg: 100, reps: 5, done: true }], knownLifts: [{ lift: "squat", weightKg: 250, reps: 5, date: TODAY, exerciseId: "leg-press" }] }).get("squat");
    expect(logged.typedIn).toBe(false);
    expect(logged.estimatedFrom).toBeNull();
    // Assisted never comes out stronger than a bodyweight pull-up.
    const assisted = bestLifts({ ...base, knownLifts: [{ lift: "pull-up", weightKg: 0, reps: 10, date: TODAY, exerciseId: "assisted-pullup" }] }).get("pull-up");
    expect(assisted.e1rmKg).toBeLessThan(80);
  });
});

describe("this week: the map and the line agree", async () => {
  const { buildEnginePlan, defaultPlanAnswers } = await import("../src/plan-engine.ts");
  const TODAY_ = "2026-12-16";
  const setsFor = (day, share = 1) => day.exercises.flatMap((e) => Array.from({ length: Math.max(0, Math.round(e.sets * share)) }, () => ({ date: "2026-12-14", exerciseId: e.id, weightKg: 20, reps: 10, done: true, setType: "working" })));
  const plans = [];
  for (const goal of ["build", "lean", "perform", "maintain", "lose"])
    for (const days of [2, 3, 4, 5])
      for (const sessionMinutes of [30, 45, 60])
        for (const age of [16, 30]) {
          if (goal === "lose" && age < 18) continue;
          plans.push({ label: `${goal} ${days}d ${sessionMinutes}m ${age}`, plan: buildEnginePlan({ ...defaultPlanAnswers(), goal, days, sessionMinutes, age }, { today: "2026-12-14", startDate: "2026-12-14" }) });
        }

  it("never names a muscle as not trained after a session done in full, in any engine plan", () => {
    let withOneSet = 0;
    for (const { label, plan } of plans) {
      for (const day of plan.programme.days.filter((d) => d.exercises.length)) {
        if (day.exercises.some((e) => e.sets === 1)) withOneSet++;
        const week = weekByRegion(setsFor(day), [{ status: "done", day }], TODAY_);
        const skipped = week.filter((w) => w.skipped).map((w) => w.region);
        expect({ label, day: day.title, skipped }).toEqual({ label, day: day.title, skipped: [] });
        expect(weekSummary(week)).not.toMatch(/not trained/);
      }
    }
    // The sweep covers 1-set exercises, the case that went wrong.
    expect(withOneSet).toBeGreaterThan(0);
  });

  it("after a part-done session, no muscle is both coloured Trained and named as not trained", () => {
    for (const { label, plan } of plans) {
      const day = plan.programme.days.find((d) => d.exercises.length > 2);
      if (!day) continue;
      // Only the first set of the first exercise, as a beginner might log.
      const one = setsFor({ exercises: [{ ...day.exercises[0], sets: 1 }] });
      const week = weekByRegion(one, [{ status: "done", day }], TODAY_);
      for (const w of week) {
        if (w.skipped) expect({ label, region: w.region, status: w.status }).toEqual({ label, region: w.region, status: "none" });
        if (w.status === "trained") expect(w.skipped).toBe(false);
      }
      const named = week.filter((w) => w.skipped).length;
      expect(named).toBeGreaterThan(0);
    }
  });
});
