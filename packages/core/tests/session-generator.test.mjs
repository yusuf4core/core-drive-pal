import { describe, expect, it } from "bun:test";
import {
  CALF_SETS,
  DEFAULT_PLAN_PREFS,
  MAX_EXERCISES,
  PRIMARY_GROUPS,
  SINGLE_GROUPS,
  allowedPlanExercise,
  availableSplits,
  demoJakePlan,
  directMuscles,
  estimateSessionMinutes,
  exerciseTier,
  generateTrainingPlan,
  isHeavyBilateralSquat,
  isHeavyHinge,
  isLateralRaise,
  isLowerSession,
  primaryMuscle,
  weightedSets,
} from "../src/training-plan.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { isCardioDay } from "../src/cardio-entry.ts";

const meta = (id) => exerciseById(id);
const firstMuscles = (day) => [...new Set(day.exercises.map((e) => primaryMuscle(meta(e.id))))];
const strengthDays = (plan) => plan.days.filter((d) => !isCardioDay(d));
const byTitle = (plan, title) => plan.days.find((d) => d.title === title);
const ids = (day) => day.exercises.map((e) => e.id);
const names = (day) => day.exercises.map((e) => e.name);
const dedicated = (day, m) => day.exercises.filter((e) => primaryMuscle(meta(e.id)) === m).length;
const hits = (day, m) => day.exercises.filter((e) => directMuscles(meta(e.id)).includes(m)).length;
const isUpper = (day) => ["chest", "back", "shoulders"].some((m) => dedicated(day, m) > 0);

function everyPlan(fn, goals = ["build"]) {
  for (let days = 2; days <= 6; days++)
    for (const split of availableSplits(days))
      for (const experience of ["beginner", "intermediate", "advanced"])
        for (const equipment of ["gym", "dumbbells", "bodyweight"])
          for (const goal of goals) {
            const preferences = { ...DEFAULT_PLAN_PREFS, split: split.id, experience, equipment };
            fn(generateTrainingPlan({ days, age: 30, goal, preferences }), { days, split: split.id, experience, equipment, goal });
          }
}

describe("session generator", () => {
  it("builds the four demo sessions exactly", () => {
    const plan = demoJakePlan();
    expect(plan.feasible).toBe(true);
    expect(plan.issues).toEqual([]);
    expect(names(byTitle(plan, "Upper A"))).toEqual(["Barbell bench press", "Barbell row", "Lat pulldown", "Seated dumbbell press", "Cable chest fly", "Lateral raise", "Alternating dumbbell curl", "Overhead cable tricep extension"]);
    expect(names(byTitle(plan, "Upper B"))).toEqual(["Overhead press", "Neutral-grip pull-up", "Incline dumbbell press", "Chest-supported DB row", "Lateral raise", "Cable face pull", "Incline dumbbell curl", "Barbell skullcrusher"]);
    expect(names(byTitle(plan, "Lower A"))).toEqual(["Back squat", "Romanian deadlift", "Barbell hip thrust", "Seated leg extension", "Seated leg curl", "Standing calf raise", "Kneeling cable crunch"]);
    expect(names(byTitle(plan, "Lower B"))).toEqual(["Machine hack squat", "Conventional deadlift", "Weighted rear-foot-elevated split squat", "Lying leg curl", "Seated hip abduction machine", "Seated calf raise", "Hanging knee raise"]);
  });

  it("gives the demo sessions 20 to 24 sets in 55 to 60 minutes, with set details", () => {
    const plan = demoJakePlan();
    for (const day of strengthDays(plan)) {
      const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
      expect(sets).toBeGreaterThanOrEqual(20);
      expect(sets).toBeLessThanOrEqual(24);
      expect(day.estMinutes).toBeGreaterThanOrEqual(55);
      expect(day.estMinutes).toBeLessThanOrEqual(60);
      for (const e of day.exercises) if (exerciseTier(meta(e.id)) === 1) expect(e.sets).toBeGreaterThanOrEqual(3);
    }
    const deadlift = byTitle(plan, "Lower B").exercises.find((e) => e.id === "conv-deadlift");
    expect([deadlift.sets, deadlift.reps]).toEqual([3, "5-8"]);
    expect(ids(byTitle(plan, "Upper A"))).not.toContain("diamond-push-up");
  });

  it("puts heavy compounds first, then exercises in tier order", () => {
    everyPlan((plan) => {
      for (const day of strengthDays(plan)) {
        const tiers = day.exercises.map((e) => exerciseTier(meta(e.id)));
        expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
      }
    });
  });

  it("gives every lower session one heavy squat, one heavy hinge, one calf exercise for 4 sets and one abs exercise", () => {
    let lowerSessions = 0;
    everyPlan((plan, { equipment }) => {
      if (equipment === "bodyweight") return;
      for (const day of strengthDays(plan)) {
        if (!isLowerSession(firstMuscles(day))) continue;
        lowerSessions++;
        const picked = day.exercises.map((e) => meta(e.id));
        expect(picked.filter(isHeavyBilateralSquat)).toHaveLength(1);
        expect(picked.filter(isHeavyHinge)).toHaveLength(1);
        expect(isHeavyBilateralSquat(picked[0])).toBe(true);
        expect(isHeavyHinge(picked[1])).toBe(true);
        if (equipment === "gym") {
          const calves = day.exercises.filter((e) => primaryMuscle(meta(e.id)) === "calves");
          expect(calves.map((e) => e.sets)).toEqual([CALF_SETS]);
          expect(dedicated(day, "core")).toBe(1);
        }
      }
    });
    expect(lowerSessions).toBeGreaterThan(50);
  });

  it("does not force a heavy hinge when a lower-back injury rules it out", () => {
    const preferences = { ...DEFAULT_PLAN_PREFS, split: "upper-lower", experience: "intermediate", injuries: ["lower-back"] };
    const plan = generateTrainingPlan({ days: 4, age: 30, goal: "build", preferences });
    for (const day of plan.days) expect(day.exercises.some((e) => isHeavyHinge(meta(e.id)))).toBe(false);
    expect(plan.issues.some((i) => i.includes("heavy hinge"))).toBe(false);
  });

  it("gives each trained primary group two or more different exercises a week, and arms, calves and abs one a session", () => {
    let checked = 0;
    everyPlan((plan) => {
      const days = strengthDays(plan);
      for (const day of days) {
        for (const m of SINGLE_GROUPS) expect(dedicated(day, m)).toBeLessThanOrEqual(1);
        if (day.exercises.length > MAX_EXERCISES) expect(plan.issues.some((i) => i.includes("exercise limit"))).toBe(true);
      }
      for (const m of PRIMARY_GROUPS) {
        if (!days.some((d) => dedicated(d, m) > 0)) continue;
        const weekly = new Set(days.flatMap((d) => d.exercises.filter((e) => directMuscles(meta(e.id)).includes(m)).map((e) => e.id)));
        checked++;
        // Fewer than two only happens when the equipment has no second option, and the plan says so.
        if (weekly.size < 2) {
          expect(plan.feasible).toBe(false);
          expect(plan.issues.some((i) => i.startsWith(`Two suitable ${m}`))).toBe(true);
        }
      }
    });
    expect(checked).toBeGreaterThan(500);
  });

  it("drops a second exercise from a session only when the group still gets two that week", () => {
    // Two-day full body: every primary group trains on both days, A and B variants, so one exercise a session is enough.
    const plan = generateTrainingPlan({ days: 2, age: 30, goal: "build", preferences: { ...DEFAULT_PLAN_PREFS, split: "full-body", experience: "intermediate" } });
    for (const m of PRIMARY_GROUPS) expect(new Set(strengthDays(plan).flatMap((d) => d.exercises.filter((e) => directMuscles(meta(e.id)).includes(m)).map((e) => e.id))).size).toBeGreaterThanOrEqual(2);
  });

  it("includes a lateral raise in every session that trains shoulders, when one is allowed", () => {
    everyPlan((plan, { equipment }) => {
      if (equipment === "bodyweight") return;
      for (const day of strengthDays(plan)) if (dedicated(day, "shoulders") > 0) expect(day.exercises.some((e) => isLateralRaise(meta(e.id)))).toBe(true);
    });
  });

  it("keeps the strength block at 20 to 24 sets and 55 to 60 minutes in every feasible plan, finisher or not", () => {
    let feasible = 0;
    everyPlan((plan) => {
      if (!plan.feasible) return;
      feasible++;
      for (const day of strengthDays(plan)) {
        const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
        const minutes = estimateSessionMinutes(day.exercises);
        expect(sets >= 20 && sets <= 24 && minutes >= 55 && minutes <= 60).toBe(true);
      }
    }, ["build", "lean"]);
    expect(feasible).toBeGreaterThan(40);
  });

  it("makes every gym split feasible except the ones that cannot fit the rules", () => {
    const infeasible = [];
    for (let days = 2; days <= 6; days++)
      for (const split of availableSplits(days)) {
        if (split.id === "auto") continue;
        const plan = generateTrainingPlan({ days, age: 30, goal: "build", preferences: { ...DEFAULT_PLAN_PREFS, split: split.id, experience: "intermediate" } });
        if (!plan.feasible) infeasible.push(`${days} ${split.id}`);
      }
    // 2-day full body cannot reach 12 weekly sets for six groups in two 24-set sessions. 3-day PPL and Arnold train legs once, under the weekly minimum.
    expect(infeasible).toEqual(["2 full-body", "3 ppl", "3 arnold"]);
  });

  it("varies Upper A/B and Lower A/B: only the lateral raise repeats unless the equipment forces it", () => {
    for (const experience of ["beginner", "intermediate", "advanced"])
      for (const equipment of ["gym", "dumbbells"]) {
        const preferences = { ...DEFAULT_PLAN_PREFS, split: "upper-lower", experience, equipment };
        const plan = generateTrainingPlan({ days: 4, age: 30, goal: "build", preferences });
        const pool = (m) => EXERCISES.filter((e) => allowedPlanExercise(e, preferences, 30) && primaryMuscle(e) === m).length;
        for (const [a, b] of [["Upper A", "Upper B"], ["Lower A", "Lower B"]]) {
          const shared = ids(byTitle(plan, a)).filter((id) => ids(byTitle(plan, b)).includes(id) && !isLateralRaise(meta(id)));
          if (equipment === "gym") expect({ experience, a, shared }).toEqual({ experience, a, shared: [] });
          for (const id of shared) expect(pool(primaryMuscle(meta(id)))).toBeLessThan(4);
        }
      }
  });

  it("fills dumbbell back sessions to 55 to 60 minutes", () => {
    let backDays = 0;
    for (const experience of ["beginner", "intermediate", "advanced"])
      for (const [days, split] of [[5, "bro"], [6, "ppl2"], [3, "ppl"], [4, "upper-lower"]]) {
        const plan = generateTrainingPlan({ days, age: 30, goal: "build", preferences: { ...DEFAULT_PLAN_PREFS, split, experience, equipment: "dumbbells" } });
        for (const day of strengthDays(plan)) {
          if (dedicated(day, "back") === 0) continue;
          backDays++;
          const minutes = estimateSessionMinutes(day.exercises);
          expect({ split, title: day.title, ok: minutes >= 55 && minutes <= 60 }).toEqual({ split, title: day.title, ok: true });
        }
      }
    expect(backDays).toBeGreaterThan(10);
    expect(["single-arm-db-row", "chest-supported-row", "db-pullover", "db-bent-over-row"].every((id) => meta(id)?.equipment === "dumbbell")).toBe(true);
  });

  it("counts weekly hard sets fractionally: 1 for the main muscle, 0.5 for each muscle worked indirectly", () => {
    // Bench press: chest primary; triceps and front delts (shoulders) secondary.
    const sets = weightedSets([{ id: "bench-press", sets: 4 }, { id: "back-squat", sets: 2 }]);
    expect([sets.chest, sets.triceps, sets.shoulders]).toEqual([4, 2, 2]);
    // Back squat: quads main; glutes, hamstrings and abs indirect. Lower back has no plan group.
    expect([sets.quads, sets.glutes, sets.hamstrings, sets.core]).toEqual([2, 1, 1, 1]);
    // Incline press: chest main, front shoulders indirect. Rows: back main, biceps indirect. Conditioning counts 0.
    const more = weightedSets([{ id: "incline-db", sets: 3 }, { id: "barbell-row", sets: 3 }, { id: "conditioning-round", sets: 8 }, { id: "farmers-carry", sets: 3 }]);
    expect([more.chest, more.shoulders, more.back, more.biceps, more.quads]).toEqual([3, 1.5, 3, 1.5, 0]);
    expect(demoJakePlan().muscleSets).toEqual(weightedSets(strengthDays(demoJakePlan()).flatMap((d) => d.exercises)));
  });
});
