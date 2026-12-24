import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ageOn } from "../src/game-replay.ts";
import { HOW_TOPICS, howWorkedOut } from "../src/how-worked-out.ts";
import { knownLiftsFromForm, LIFT_SWAPS, ONBOARDING_LIFTS } from "../src/muscle-map.ts";
import { buildOnboardingResult, defaultOnboardingAnswers, GOAL_OPTIONS } from "../src/onboarding-flow.ts";
import { STANDARD_LIFTS, standardFor } from "../src/strength-standards.ts";
import {
  bestLiftMinRepsForAge, bestLiftsFormForAge, bestLiftsHeld, bestLiftsYouthNote, checkBestLiftsForAge, muscleSheetForAge, planAnswerGoalOffered, planAnswerGoalOptions,
  onboardingLiftsAge, planAnswerGoalShown, YOUTH_SET_MIN_REPS,
} from "../src/under-18-rules.ts";

// A small seeded generator, so the comparisons over generated inputs are the same on every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
const WEIGHTS = ["", "0", "0.5", "1", "20", "62.5", "100", "140.3", "499", "500", "501", "abc", " 80 ", "-5"];
const REPS = ["", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "x", " 6 ", "5.5"];
function randomForm(r) {
  const form = {};
  for (const lift of ONBOARDING_LIFTS) {
    if (r() < 0.2) continue;
    const swap = r() < 0.3 ? pick(r, LIFT_SWAPS[lift]).exerciseId : undefined;
    form[lift] = { weight: pick(r, WEIGHTS), reps: pick(r, REPS), ...(swap ? { exerciseId: swap } : {}) };
  }
  return form;
}
const ALL_SOURCES = [
  "https://doi.org/10.1016/j.jsams.2024.07.005",
  "https://doi.org/10.2165/00007256-200232100-00002",
  "https://doi.org/10.1007/s40279-023-01962-6",
  "https://doi.org/10.1136/bjsports-2013-092952",
];
const ADULT_AGES = [18, 19, 21, 25, 30, 40, 55, 70, 90, 110];

describe("onboarding’s best lifts step follows the same rule", () => {
  const today = new Date(2026, 11, 23);
  const dob = (y, m = "06", d = "15") => ({ dob: { d, m, y } });
  it("reads the age from the birthday already given", () => {
    expect(onboardingLiftsAge(dob("2010"), today)).toBe(16);
    expect(onboardingLiftsAge(dob("2009"), today)).toBe(17);
    expect(onboardingLiftsAge(dob("2008", "12", "23"), today)).toBe(18);
    expect(onboardingLiftsAge(dob("1996"), today)).toBe(30);
    // No birthday that checks out: null, which keeps the rule from 18 (onboarding cannot reach this step without one).
    expect(onboardingLiftsAge(dob(""), today)).toBeNull();
  });
  it("a 16 or 17 year old cannot give a 1-rep best in onboarding; an adult still can", () => {
    const single = { squat: { weight: "100", reps: "1" } };
    for (const y of ["2010", "2009"]) {
      const age = onboardingLiftsAge(dob(y), today);
      expect(bestLiftMinRepsForAge(age)).toBe(6);
      expect(checkBestLiftsForAge(single, age)).toEqual({ lifts: [], errors: {}, repsErrors: { squat: "Enter 6 to 10 reps." } });
      expect(checkBestLiftsForAge({ squat: { weight: "60", reps: "8" } }, age).lifts).toEqual([{ lift: "squat", weightKg: 60, reps: 8 }]);
      expect(bestLiftsYouthNote(age)).toBe("At your age we ask for a set of 6 to 10 reps, not your heaviest lift.");
    }
    const adult = onboardingLiftsAge(dob("2008", "12", "23"), today);
    expect(bestLiftMinRepsForAge(adult)).toBe(1);
    expect(checkBestLiftsForAge(single, adult)).toEqual({ ...knownLiftsFromForm(single), repsErrors: {} });
    expect(bestLiftsYouthNote(adult)).toBeNull();
  });
});

describe("under 18s and best lifts", () => {
  it("asks 1 rep from 18 and 6 reps at 16 and 17", () => {
    expect([16, 17, 18, 30].map(bestLiftMinRepsForAge)).toEqual([6, 6, 1, 1]);
    expect(YOUTH_SET_MIN_REPS).toBe(6);
    // Not known yet (the profile still loading): as before, so nothing changes for an adult while it loads.
    expect(bestLiftMinRepsForAge(null)).toBe(1);
    // An unreadable age fails safe.
    expect(bestLiftMinRepsForAge(0)).toBe(6);
    expect(bestLiftMinRepsForAge(Number.NaN)).toBe(6);
  });

  it("says why in plain words, only under 18", () => {
    expect(bestLiftsYouthNote(16)).toBe("At your age we ask for a set of 6 to 10 reps, not your heaviest lift.");
    expect(bestLiftsYouthNote(17)).toBe(bestLiftsYouthNote(16));
    expect(bestLiftsYouthNote(18)).toBeNull();
    expect(bestLiftsYouthNote(null)).toBeNull();
  });

  it("refuses 1 to 5 reps at 16 and 17 with the range said, and takes 6 to 10", () => {
    for (const age of [16, 17]) {
      for (let reps = 0; reps <= 12; reps++) {
        const { lifts, errors, repsErrors } = checkBestLiftsForAge({ squat: { weight: "60", reps: String(reps) } }, age);
        const ok = reps >= 6 && reps <= 10;
        expect(lifts.length).toBe(ok ? 1 : 0);
        // A reps mistake goes under the reps box, never the weight box.
        expect(errors.squat).toBeUndefined();
        if (!ok) expect(repsErrors.squat).toBe("Enter 6 to 10 reps.");
        else expect(repsErrors.squat).toBeUndefined();
      }
    }
    // At 18 a single is a best, as before.
    expect(checkBestLiftsForAge({ squat: { weight: "60", reps: "1" } }, 18).lifts).toEqual([{ lift: "squat", weightKg: 60, reps: 1 }]);
  });

  it("says a weight mistake first, as from 18, and keeps the other rows", () => {
    const { lifts, errors, repsErrors } = checkBestLiftsForAge({ squat: { weight: "", reps: "1" }, bench: { weight: "50", reps: "8" }, deadlift: { weight: "90", reps: "3" } }, 16);
    expect(errors).toEqual({ squat: "Enter a weight in kg." });
    expect(repsErrors).toEqual({ deadlift: "Enter 6 to 10 reps." });
    expect(lifts).toEqual([{ lift: "bench", weightKg: 50, reps: 8 }]);
  });

  it("goes by the UK date on the 18th birthday", () => {
    const was = process.env.TZ;
    process.env.TZ = "Europe/London";
    try {
      const dob = "2008-06-15";
      // 23:30 on 14 June in the UK (22:30 UTC): still 17.
      const eve = ageOn(dob, Date.UTC(2026, 5, 14, 22, 30));
      // 00:30 on 15 June in the UK, still 14 June in UTC: 18.
      const day = ageOn(dob, Date.UTC(2026, 5, 14, 23, 30));
      expect([eve, day]).toEqual([17, 18]);
      expect(bestLiftMinRepsForAge(eve)).toBe(6);
      expect(bestLiftMinRepsForAge(day)).toBe(1);
      expect(checkBestLiftsForAge({ bench: { weight: "70", reps: "1" } }, eve).repsErrors.bench).toBe("Enter 6 to 10 reps.");
      expect(checkBestLiftsForAge({ bench: { weight: "70", reps: "1" } }, day).lifts).toHaveLength(1);
      // 16th birthday: 15 and 16 are both under 18.
      expect(bestLiftMinRepsForAge(ageOn("2010-06-15", Date.UTC(2026, 5, 14, 23, 30)))).toBe(6);
    } finally {
      if (was === undefined) delete process.env.TZ;
      else process.env.TZ = was;
    }
  });

  it("opens a saved best under 6 reps empty for an under 18, keeping the exercise, and changes nothing saved", () => {
    const saved = { squat: { weight: "120", reps: "1" }, bench: { weight: "60", reps: "8" }, deadlift: { weight: "140", reps: "5", exerciseId: "trap-bar-deadlift" } };
    const copy = structuredClone(saved);
    const shown = bestLiftsFormForAge(saved, 16);
    expect(shown).toEqual({ squat: { weight: "", reps: "" }, bench: { weight: "60", reps: "8" }, deadlift: { weight: "", reps: "", exerciseId: "trap-bar-deadlift" } });
    expect(saved).toEqual(copy);
    // An empty row is not saved, so the saved best stays where it is.
    expect(checkBestLiftsForAge(shown, 16)).toEqual({ lifts: [{ lift: "bench", weightKg: 60, reps: 8 }], errors: {}, repsErrors: {} });
    expect(bestLiftsFormForAge(saved, 17)).toEqual(shown);
    expect(bestLiftsFormForAge(saved, 18)).toBe(saved);
  });

  it("names the saved bests that open empty, so fine-tune can say a rebuild leaves them out", () => {
    const saved = { squat: { weight: "120", reps: "1" }, bench: { weight: "60", reps: "8" }, deadlift: { weight: "140", reps: "5" }, row: { weight: "", reps: "" } };
    expect(bestLiftsHeld(saved, 16)).toEqual(["squat", "deadlift"]);
    expect(bestLiftsHeld(saved, 17)).toEqual(["squat", "deadlift"]);
    expect(bestLiftsHeld(saved, 18)).toEqual([]);
    expect(bestLiftsHeld(saved, null)).toEqual([]);
    expect(bestLiftsHeld({ bench: { weight: "60", reps: "8" } }, 16)).toEqual([]);
    // Exactly the rows bestLiftsFormForAge empties.
    const r = rng(7);
    for (let i = 0; i < 2000; i++) {
      const form = randomForm(r);
      const age = pick(r, [16, 17]);
      const shown = bestLiftsFormForAge(form, age);
      const emptied = Object.keys(form).filter((k) => form[k].reps !== shown[k].reps || form[k].weight !== shown[k].weight);
      expect(bestLiftsHeld(form, age).sort()).toEqual(emptied.sort());
    }
  });
});

describe("from 18, exactly as before (generated inputs)", () => {
  it("checks the form as knownLiftsFromForm did", () => {
    const r = rng(1618);
    for (let i = 0; i < 3000; i++) {
      const form = randomForm(r);
      const age = pick(r, [...ADULT_AGES, null]);
      // Every mistake under the weight box, as on main, and none under the reps box.
      expect(checkBestLiftsForAge(form, age)).toEqual({ ...knownLiftsFromForm(form), repsErrors: {} });
      expect(bestLiftsFormForAge(form, age)).toEqual(form);
    }
  });

  it("under 18, every lift kept is one 18s would keep, with 6 reps or more", () => {
    const r = rng(1617);
    for (let i = 0; i < 3000; i++) {
      const form = randomForm(r);
      const age = pick(r, [16, 17]);
      const adult = knownLiftsFromForm(form);
      const youth = checkBestLiftsForAge(form, age);
      expect(youth.lifts).toEqual(adult.lifts.filter((l) => l.reps >= 6));
      const repsMistake = "Enter 1 to 10 reps.";
      for (const lift of ONBOARDING_LIFTS) {
        expect(Boolean(youth.errors[lift] || youth.repsErrors[lift])).toBe(Boolean(adult.errors[lift]) || adult.lifts.some((l) => l.lift === lift && l.reps < 6));
        // Weight mistakes are main's, under the weight box; reps mistakes only under the reps box.
        expect(youth.errors[lift]).toBe(adult.errors[lift] === repsMistake ? undefined : adult.errors[lift]);
        if (youth.repsErrors[lift]) expect(youth.repsErrors[lift]).toBe("Enter 6 to 10 reps.");
        expect(Boolean(youth.errors[lift] && youth.repsErrors[lift])).toBe(false);
      }
      for (const l of checkBestLiftsForAge(bestLiftsFormForAge(form, age), age).lifts) expect(l.reps).toBeGreaterThanOrEqual(6);
    }
  });

  it("lists the same plan goals and ticks the same one", () => {
    const before = GOAL_OPTIONS.filter((g) => g.id !== "event");
    for (const age of ADULT_AGES) {
      expect(planAnswerGoalOptions(age)).toEqual(before);
      for (const g of [...GOAL_OPTIONS.map((x) => x.id), null]) expect(planAnswerGoalShown(g, age)).toBe(g);
    }
  });

  it("shows the same muscles sheet", () => {
    const r = rng(42);
    for (let i = 0; i < 200; i++) {
      const age = pick(r, ADULT_AGES.filter((a) => a <= 99));
      const sex = pick(r, ["male", "female"]);
      const bodyweightKg = 40 + Math.floor(r() * 100);
      const withAge = pick(r, [true, false]);
      const s = howWorkedOut("muscles", { strength: { sex, age, bodyweightKg }, ...(withAge ? { age } : {}) });
      expect(s.notes).toContain("Your best is an estimated one-rep max, from sets of 10 reps or fewer.");
      expect(s.lines[0]).toBe("A muscle’s level is your best lift for it in the last 90 days, next to your bodyweight, set against your sex and age.");
      expect(s.sources.map((x) => x.url)).toEqual(ALL_SOURCES);
      const rows = STANDARD_LIFTS.flatMap((lift) => (standardFor(lift, sex, age, bodyweightKg) ? [lift] : []));
      expect(s.tables[0].rows).toHaveLength(rows.length);
    }
    // No profile yet: as before.
    expect(howWorkedOut("muscles").notes).toContain("Your best is an estimated one-rep max, from sets of 10 reps or fewer.");
    expect(howWorkedOut("muscles", { age: null }).notes).toEqual(howWorkedOut("muscles").notes);
    // The other sheets do not look at the age.
    for (const topic of HOW_TOPICS.filter((x) => x !== "muscles")) expect(howWorkedOut(topic, { age: 16 })).toEqual(howWorkedOut(topic, { age: 30 }));
  });
});

describe("under 18s never see a one-rep max on the muscles sheet", () => {
  it("has no bodyweight multiples and no one-rep max at 16 and 17", () => {
    for (const age of [16, 17]) {
      for (const me of [{ strength: { sex: "female", age, bodyweightKg: 55 } }, { age }, { strength: { sex: "male", age, bodyweightKg: 70 }, age }]) {
        const s = howWorkedOut("muscles", me);
        const text = [s.about, ...s.lines, ...s.tables.flatMap((x) => [x.title ?? "", ...(x.head ?? []), ...x.rows.flat()]), ...s.notes].join("\n");
        expect(text).not.toMatch(/one-rep|1RM|times bodyweight|heaviest/i);
        expect(s.tables).toHaveLength(1);
        expect(s.notes).toEqual([
          "Your level comes from your best sets of up to 10 reps.",
          "The levels are our own steps, built on the studies below.",
        ]);
      }
    }
    expect(muscleSheetForAge(18, 90).strengthTable).toBe(true);
    expect(muscleSheetForAge(17, 90).strengthTable).toBe(false);
  });

  it("says what an under 18 is shown, and leaves out the studies behind the table they do not see", () => {
    for (const age of [16, 17]) {
      for (const me of [{ strength: { sex: "female", age, bodyweightKg: 55 } }, { age }]) {
        const s = howWorkedOut("muscles", me);
        expect(s.lines[0]).toBe("A muscle’s level is your best set for it in the last 90 days, for your size, sex and age.");
        expect(s.lines.join(" ")).not.toMatch(/bodyweight|best lift/i);
        // Age and under-18 studies stay; competition lifts and bodyweight go.
        expect(s.sources.map((x) => x.url)).toEqual(ALL_SOURCES.slice(2));
        expect(s.sources.map((x) => x.label).join(" ")).not.toMatch(/squat|bodyweight/i);
      }
    }
  });
});

describe("under 18s and Lose fat in Plan answers", () => {
  it("is not listed at 16 and 17, and is from 18", () => {
    expect(planAnswerGoalOptions(16).map((g) => g.id)).toEqual(["build", "perform", "maintain", "lean"]);
    expect(planAnswerGoalOptions(17).map((g) => g.id)).toEqual(["build", "perform", "maintain", "lean"]);
    expect(planAnswerGoalOptions(18).map((g) => g.id)).toEqual(["build", "perform", "maintain", "lean", "lose"]);
    expect(planAnswerGoalOffered("event", 30)).toBe(false);
  });

  it("ticks More energy for an under 18 with Lose fat saved, as that is the plan they have", () => {
    expect(planAnswerGoalShown("lose", 16)).toBe("maintain");
    expect(planAnswerGoalShown("lose", 17)).toBe("maintain");
    expect(planAnswerGoalShown("lose", 18)).toBe("lose");
    expect(planAnswerGoalShown("build", 16)).toBe("build");
  });

  it("Lose fat already builds exactly the More energy plan and targets under 18 (so this was the label only)", () => {
    const today = new Date(2026, 11, 23, 12);
    for (const y of ["2010", "2009"]) for (const days of [2, 3, 4, 5, 6]) for (const cardio of ["run", "walk", "bike", "mixed"]) for (const sex of ["male", "female"]) for (const bodyResponse of [null, "hard-gain", "easy-gain"]) {
      const a = { ...defaultOnboardingAnswers(), dob: { d: "15", m: "06", y }, trainingDays: days, cardio, runningLevel: "under-10", sex, heightCm: "170", weightKg: "60", experience: "beginner", equipment: "gym", injuryAnswer: "no", healthConsent: true, bodyResponse };
      expect(buildOnboardingResult({ ...a, goal: "lose" }, today)).toEqual(buildOnboardingResult({ ...a, goal: "maintain" }, today));
    }
  });
});
