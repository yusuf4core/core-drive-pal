// Onboarding in plain words: the beginner answer, the running question only where the plan runs, best lifts for
// beginners, the birthday boxes, one unit system, and the words a first-time member reads.
import { describe, expect, it } from "bun:test";
import {
  answerNotTrainingYet,
  asksRunningLevel,
  buildOnboardingResult,
  canContinue,
  canSkip,
  chooseTrainingDays,
  defaultOnboardingAnswers,
  dobFocusAfter,
  typeIntoDob,
  EXPERIENCE_OPTIONS,
  goalOptionsFor,
  GOAL_OPTIONS,
  liftsFormShown,
  NOT_TRAINING_YET_DAYS,
  onboardingBodyUnits,
  otherBodyUnits,
  restoreOnboardingAnswers,
  runningLevelNote,
  skipStep,
  SPLIT_PLAIN,
  splitChoiceShown,
  stepLabel,
} from "../src/onboarding-flow.ts";
import { availableSplits, SPLITS } from "../src/training-plan.ts";
import { CARDIO_CHOICES, RUNNING_LEVELS } from "../src/plan-engine.ts";
import { FREE_LINE } from "../src/onboarding-flow.ts";

const today = new Date(2026, 11, 9);
const START = { startDate: "2026-12-14" };
const answers = (over = {}) => ({ ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "2000" }, goal: "build", experience: "intermediate", equipment: "gym", sex: "female", injuryAnswer: "no", heightCm: "168", weightKg: "64", ...over });
/** The plan, without the answers it was built from (which carry the question’s own value). */
const planOf = (a) => {
  const r = buildOnboardingResult(a, today, START);
  return JSON.stringify({ ...r, answers: { ...r.answers, runningLevel: null } });
};

describe("I don’t train yet", () => {
  it("is 3 days a week on the recommended split, and the beginner level when experience is not answered", () => {
    expect(NOT_TRAINING_YET_DAYS).toBe(3);
    expect(answerNotTrainingYet({ experience: null })).toEqual({ notTrainingYet: true, trainingDays: 3, split: "auto", experience: "beginner" });
    // An answer already given is kept.
    expect(answerNotTrainingYet({ experience: "advanced" })).toEqual({ notTrainingYet: true, trainingDays: 3, split: "auto" });
  });

  it("gives exactly the plan that picking 3 days gives", () => {
    for (const goal of ["build", "maintain", "lose", "perform", "lean", null]) {
      const three = answers({ goal, experience: "beginner", trainingDays: 3, split: "auto" });
      const none = { ...answers({ goal, experience: null }), ...answerNotTrainingYet({ experience: null }) };
      expect(buildOnboardingResult(none, today, START)).toEqual(buildOnboardingResult(three, today, START));
    }
  }, 30_000);

  it("can continue, and is not a starter plan", () => {
    const a = { ...answers(), ...answerNotTrainingYet(answers()) };
    expect(canContinue("training", a)).toBe(true);
    expect(buildOnboardingResult(a, today, START).starter).toBe(false);
  });

  it("picking a number, or Skip, clears it", () => {
    expect(chooseTrainingDays(5, { split: "auto" })).toEqual({ trainingDays: 5, notTrainingYet: false });
    // A split that does not fit the new days goes back to auto.
    expect(chooseTrainingDays(2, { split: "ppl2" })).toEqual({ trainingDays: 2, notTrainingYet: false, split: "auto" });
    expect(skipStep("training", { skipped: [] }).notTrainingYet).toBe(false);
  });

  it("hides the split choice, which stays on Recommended for me", () => {
    expect(splitChoiceShown({ notTrainingYet: true })).toBe(false);
    expect(splitChoiceShown({ notTrainingYet: false })).toBe(true);
  });

  it("survives a restart, but not with days that are not 3", () => {
    expect(restoreOnboardingAnswers({ notTrainingYet: true, trainingDays: 3 }).notTrainingYet).toBe(true);
    expect(restoreOnboardingAnswers({ notTrainingYet: true, trainingDays: 5 }).notTrainingYet).toBe(false);
    expect(restoreOnboardingAnswers({}).notTrainingYet).toBe(false);
  });
});

describe("How much do you run now? only where the plan runs", () => {
  it("is asked for Run, and for every plan for sport or an event", () => {
    for (const cardio of CARDIO_CHOICES) {
      expect(asksRunningLevel({ goal: "build", cardio })).toBe(cardio === "run");
      expect(asksRunningLevel({ goal: "perform", cardio })).toBe(true);
      expect(asksRunningLevel({ goal: "event", cardio })).toBe(true);
      expect(asksRunningLevel({ goal: null, cardio })).toBe(cardio === "run");
    }
  });

  it("Walk with no running answer can continue", () => {
    expect(canContinue("cardio", answers({ cardio: "walk", runningLevel: null }))).toBe(true);
    expect(canContinue("cardio", answers({ cardio: "run", runningLevel: null }))).toBe(false);
    expect(canContinue("cardio", answers({ goal: "perform", cardio: "walk", runningLevel: null }))).toBe(false);
  });

  it("where it is not asked, no running answer changes the plan", () => {
    for (const goal of ["build", "maintain", "lean", "lose", null]) {
      for (const cardio of CARDIO_CHOICES.filter((c) => c !== "run")) {
        for (const days of [2, 4, 6]) {
          const plans = new Set([null, ...RUNNING_LEVELS].map((runningLevel) => planOf(answers({ goal, cardio, trainingDays: days, runningLevel }))));
          expect(plans.size).toBe(1);
        }
      }
    }
  }, 30_000);

  it("says why it is asked when the member picked something else", () => {
    expect(runningLevelNote({ goal: "perform", cardio: "swim" })).toBe("Your plan for sport has some running in it.");
    expect(runningLevelNote({ goal: "event", cardio: "cycle" })).toBe("Your event plan has some running in it.");
    expect(runningLevelNote({ goal: "perform", cardio: "run" })).toBeNull();
    expect(runningLevelNote({ goal: "build", cardio: "walk" })).toBeNull();
  });
});

describe("Know your best lifts? for a beginner", () => {
  it("opens on one plain line for New to it, and on the form for everyone else", () => {
    expect(liftsFormShown({ experience: "beginner", goal: "build", event: null })).toBe(false);
    expect(liftsFormShown({ experience: "intermediate", goal: "build", event: null })).toBe(true);
    expect(liftsFormShown({ experience: null, goal: "build", event: null })).toBe(true);
  });

  it("a lifting competition always asks", () => {
    const event = { id: "powerlifting", date: { d: "10", m: "04", y: "2027" }, level: {} };
    expect(liftsFormShown({ experience: "beginner", goal: "event", event })).toBe(true);
  });

  it("Continue without lifts is Skip, which gives the same plan as no lifts", () => {
    const a = answers({ experience: "beginner" });
    const skipped = { ...a, ...skipStep("lifts", a) };
    expect(buildOnboardingResult(skipped, today, START)?.engine).toEqual(buildOnboardingResult(a, today, START)?.engine);
    expect(canSkip("lifts")).toBe(true);
  });
});

describe("birthday boxes move on by themselves", () => {
  const type = (before, part, t) => {
    const after = typeIntoDob({ d: "", m: "", y: "", [part]: before }, part, t)[part];
    return { after, to: dobFocusAfter(part, before, after) };
  };
  it("a full day or month moves on, the year does not", () => {
    expect(type("1", "d", "14")).toEqual({ after: "14", to: 1 });
    expect(type("0", "m", "03")).toEqual({ after: "03", to: 2 });
    expect(type("", "d", "1").to).toBe(null);
    expect(type("200", "y", "2000").to).toBe(null);
  });
  it("never on a delete, and a box keeps only digits it can hold", () => {
    expect(type("14", "d", "1").to).toBe(null);
    expect(type("14", "d", "145")).toEqual({ after: "14", to: null });
    expect(type("", "d", "1a4").after).toBe("14");
    expect(type("199", "y", "19985").after).toBe("1998");
  });
});

describe("one unit system for height and weight", () => {
  it("follows the phone's weight unit", () => {
    expect(onboardingBodyUnits({ weight: "kg" })).toEqual({ height: "cm", weight: "kg" });
    expect(onboardingBodyUnits({ weight: "lb" })).toEqual({ height: "ft-in", weight: "lb" });
  });
  it("switches both together", () => {
    expect(otherBodyUnits({ height: "cm", weight: "kg" })).toEqual({ height: "ft-in", weight: "lb" });
    expect(otherBodyUnits({ height: "ft-in", weight: "lb" })).toEqual({ height: "cm", weight: "kg" });
  });
});

describe("plain words", () => {
  const JARGON = /surplus|deficit|conditioning|maintenance|readiness|\bmeet\b|structured|main lifts|finisher/i;

  it("goals, levels and split lines use words a beginner knows", () => {
    for (const g of GOAL_OPTIONS) expect(`${g.label} ${g.desc}`).not.toMatch(JARGON);
    for (const o of EXPERIENCE_OPTIONS) expect(`${o.label} ${o.desc}`).not.toMatch(JARGON);
    for (const s of SPLITS) expect(SPLIT_PLAIN[s.id]()).not.toMatch(JARGON);
  });

  it("every split a member can pick has a plain line", () => {
    for (const days of [2, 3, 4, 5, 6]) for (const s of availableSplits(days)) expect(SPLIT_PLAIN[s.id]().length).toBeGreaterThan(10);
  });

  it("the plan reveal explains kcal, names the cans and says what the morning check is", () => {
    const r = buildOnboardingResult(answers(), today, START);
    const words = r.cores.map((c) => `${c.target} ${c.detail}`).join(" ");
    expect(words).toContain("Calories");
    expect(words).toContain("4Core cans");
    expect(words).toContain("how you slept");
    expect(words).not.toMatch(JARGON);
  });

  it("under 18s never see deficit, cutting or weight-loss words", () => {
    const young = goalOptionsFor({ d: "14", m: "03", y: "2009" }, today);
    for (const g of young) expect(`${g.label} ${g.desc}`).not.toMatch(/deficit|cut|lose|loss|less than you use/i);
    const r = buildOnboardingResult(answers({ dob: { d: "14", m: "03", y: "2009" }, goal: "lose" }), today, START);
    expect(`${r.intro} ${r.cores.map((c) => c.detail).join(" ")}`).not.toMatch(/deficit|cut|losing|loss/i);
  });

  it("still says Step n of 7, and the welcome line is unchanged", () => {
    expect(stepLabel("training", { goal: "build" })).toBe("Step 3 of 7");
    expect(stepLabel("lifts", { goal: "build" })).toBe("Step 7 of 7");
    expect(FREE_LINE()).toBe("Free to use. No card needed.");
  });
});
