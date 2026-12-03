import { describe, expect, it } from "bun:test";
import {
  DEFAULT_PLAN_PREFS,
  allowedPlanExercise,
  availableSplits,
  demoJakePlan,
  exerciseTier,
  generateTrainingPlan,
  isHeavyBilateralSquat,
  isHeavyHinge,
  isLowerSession,
  primaryMuscle,
  PLAN_MUSCLES,
} from "../src/training-plan.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { isCardioDay } from "../src/cardio-entry.ts";

const meta = (id) => exerciseById(id);
const muscles = (day) => [...new Set(day.exercises.map((e) => primaryMuscle(meta(e.id))))];
const strengthDays = (plan) => plan.days.filter((d) => !isCardioDay(d));
const byTitle = (plan, title) => plan.days.find((d) => d.title === title);
const ids = (day) => day.exercises.map((e) => e.id);

function everyPlan(fn) {
  for (let days = 2; days <= 6; days++)
    for (const split of availableSplits(days))
      for (const experience of ["beginner", "intermediate", "advanced"])
        for (const equipment of ["gym", "dumbbells", "bodyweight"]) {
          const preferences = { ...DEFAULT_PLAN_PREFS, split: split.id, experience, equipment };
          fn(generateTrainingPlan({ days, age: 30, goal: "build", preferences }), { days, split: split.id, experience, equipment });
        }
}

describe("session generator", () => {
  it("puts heavy compounds first, then exercises in tier order", () => {
    everyPlan((plan) => {
      for (const day of strengthDays(plan)) {
        const tiers = day.exercises.map((e) => exerciseTier(meta(e.id)));
        expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
      }
    });
  });

  it("gives every lower session exactly one heavy squat and one heavy hinge", () => {
    let lowerSessions = 0;
    everyPlan((plan, { equipment }) => {
      if (equipment === "bodyweight") return;
      for (const day of strengthDays(plan)) {
        if (!isLowerSession(muscles(day))) continue;
        lowerSessions++;
        const picked = day.exercises.map((e) => meta(e.id));
        expect(picked.filter(isHeavyBilateralSquat)).toHaveLength(1);
        expect(picked.filter(isHeavyHinge)).toHaveLength(1);
        // The two anchors open the session.
        expect(isHeavyBilateralSquat(picked[0])).toBe(true);
        expect(isHeavyHinge(picked[1])).toBe(true);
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

  it("trains every primary muscle group in a session with at least two exercises, glutes included", () => {
    everyPlan((plan, { equipment }) => {
      for (const day of strengthDays(plan)) {
        for (const m of PLAN_MUSCLES) {
          const count = day.exercises.filter((e) => primaryMuscle(meta(e.id)) === m).length;
          // A lone exercise only happens when the equipment has no second option, and the plan says so.
          if (count === 1) {
            expect(plan.feasible).toBe(false);
            expect(plan.issues.some((i) => i.startsWith("Two suitable"))).toBe(true);
          }
        }
        if (equipment !== "bodyweight" && isLowerSession(muscles(day))) {
          expect(day.exercises.filter((e) => primaryMuscle(meta(e.id)) === "glutes").length).toBeGreaterThanOrEqual(2);
        }
      }
    });
  });

  it("varies Upper A/B and Lower A/B: no shared exercises unless the equipment forces it", () => {
    for (const experience of ["beginner", "intermediate", "advanced"])
      for (const equipment of ["gym", "dumbbells"]) {
        const preferences = { ...DEFAULT_PLAN_PREFS, split: "upper-lower", experience, equipment };
        const plan = generateTrainingPlan({ days: 4, age: 30, goal: "build", preferences });
        const pool = (m) => EXERCISES.filter((e) => allowedPlanExercise(e, preferences, 30) && primaryMuscle(e) === m).length;
        for (const [a, b] of [["Upper A", "Upper B"], ["Lower A", "Lower B"]]) {
          const dayA = byTitle(plan, a), dayB = byTitle(plan, b);
          const shared = ids(dayA).filter((id) => ids(dayB).includes(id));
          if (equipment === "gym") expect({ experience, a, shared }).toEqual({ experience, a, shared: [] });
          // Each muscle needs two picks per session, so a repeat is only allowed when fewer than four options exist.
          for (const id of shared) expect(pool(primaryMuscle(meta(id)))).toBeLessThan(4);
          expect(shared.length).toBeLessThan(ids(dayB).length / 2);
        }
      }
  });

  it("builds the demo plan as four valid, feasible sessions", () => {
    const plan = demoJakePlan();
    expect(plan.feasible).toBe(true);
    expect(plan.issues).toEqual([]);
    const names = (title) => ids(byTitle(plan, title)).slice(0, 2);
    expect(names("Upper A")).toEqual(["bench-press", "barbell-row"]);
    expect(names("Upper B")).toEqual(["ohp", "neutral-pullup"]);
    expect(names("Lower A")).toEqual(["back-squat", "rdl"]);
    expect(names("Lower B")).toEqual(["hack-squat", "conv-deadlift"]);
    // Time trims come off accessories, so heavy compounds keep at least three working sets.
    for (const day of strengthDays(plan))
      for (const e of day.exercises) if (exerciseTier(meta(e.id)) === 1) expect(e.sets).toBeGreaterThanOrEqual(3);
  });
});
