// Onboarding in plain words: the beginner answer, the running question only when the member picked Run (or the plan
// is for sport or an event), best lifts for beginners, the birthday box, why Continue waits, what each screen shows,
// and the words a first-time member reads.
// The proposal is behind the app's onboardingPlainWords flag, so every rule and word here is the plain path: the helpers
// below pass { plain: true }, and the _PLAIN option lists stand in for main's. Main's own path (the flag off) is in
// onboarding-flow.test.mjs and onboarding-flag-off.test.mjs.
import { describe, expect, it } from "bun:test";
import {
  answerNotTrainingYet,
  answersFromProfile,
  asksRunningLevel,
  bodyOnContinue,
  bodyResponseAsked,
  buildOnboardingResult as buildOnboardingResultCore,
  canContinue as canContinueCore,
  canSkip,
  cardioShown,
  checkBirthday,
  checkBodyStats as checkBodyStatsCore,
  heightRangeFtIn,
  chooseTrainingDays,
  continueHint,
  defaultOnboardingAnswers,
  dobDigits,
  dobFromDigits,
  dobProblem,
  dobText,
  EXPERIENCE_OPTIONS_PLAIN as EXPERIENCE_OPTIONS,
  goalOptionsFor as goalOptionsForCore,
  GOAL_OPTIONS_PLAIN as GOAL_OPTIONS,
  liftsFormShown,
  NOT_TRAINING_YET_DAYS,
  planRuns,
  restoreOnboardingAnswers,
  runningLevelMissing,
  runningLevelNote,
  runningLevelRequired,
  skipStep,
  SPLIT_PLAIN,
  splitChoiceShown,
  stepLabel,
  stepQuestions,
  timeSlotQuestion,
  typeDob,
} from "../src/onboarding-flow.ts";
import { gettingStarted as gettingStartedCore, readGettingStartedState } from "../src/getting-started.ts";
import { BODY_RESPONSES_PLAIN as BODY_RESPONSES } from "../src/body-response.ts";
import { availableSplits, SPLITS } from "../src/training-plan.ts";
import { CARDIO_CHOICES, RUNNING_LEVELS } from "../src/plan-engine.ts";
import { FREE_LINE } from "../src/onboarding-flow.ts";
import { ftInToCm } from "../src/units.ts";

/** The plain path of each rule that differs from main's (FEATURES.onboardingPlainWords on). */
const canContinue = (step, a, opts = {}) => canContinueCore(step, a, { ...opts, plain: true });
const buildOnboardingResult = (a, when, opts = {}) => buildOnboardingResultCore(a, when, { ...opts, plain: true });
const checkBodyStats = (a, units = {}) => checkBodyStatsCore(a, units, { plain: true });
const goalOptionsFor = (dob, when) => goalOptionsForCore(dob, when, { plain: true });
const gettingStarted = (input) => gettingStartedCore({ ...input, plain: true });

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
    // Not asked of anyone in onboarding: it never changes the plan (onboarding-split.test.mjs).
    expect(splitChoiceShown({ notTrainingYet: false })).toBe(false);
    // Left as it starts, it saves Recommended for me, the split Skip saves.
    expect(buildOnboardingResult(answers(), today, START).preferences.split).toBe("auto");
    expect(skipStep("training", { skipped: [] }).split).toBe("auto");
  });

  it("survives a restart, but not with days that are not 3", () => {
    expect(restoreOnboardingAnswers({ notTrainingYet: true, trainingDays: 3 }).notTrainingYet).toBe(true);
    expect(restoreOnboardingAnswers({ notTrainingYet: true, trainingDays: 5 }).notTrainingYet).toBe(false);
    expect(restoreOnboardingAnswers({}).notTrainingYet).toBe(false);
  });
});

describe("How much do you run now? only when the member asked for it", () => {
  it("is asked once the member picks Run, and on every plan for sport or an event", () => {
    for (const cardio of CARDIO_CHOICES) {
      expect(asksRunningLevel({ goal: "build", cardio, cardioPicked: true })).toBe(cardio === "run");
      expect(asksRunningLevel({ goal: "perform", cardio, cardioPicked: true })).toBe(true);
      expect(asksRunningLevel({ goal: "event", cardio, cardioPicked: true })).toBe(true);
      expect(asksRunningLevel({ goal: null, cardio, cardioPicked: true })).toBe(cardio === "run");
    }
  });

  it("is not asked for the Run default nobody picked, which shows as nothing picked", () => {
    const untouched = answers();
    expect(untouched.cardio).toBe("run");
    expect(untouched.cardioPicked).toBe(false);
    expect(cardioShown(untouched)).toBeNull();
    for (const goal of ["build", "maintain", "lean", "lose", null]) expect(asksRunningLevel(answers({ goal }))).toBe(false);
    expect(stepQuestions("cardio", untouched)).toEqual(["cardio"]);
  });

  it("an untouched screen can continue and saves what main saves for it: Run, no level", () => {
    for (const goal of ["build", "perform", "event", null]) {
      const a = answers({ goal });
      expect(canContinue("cardio", a)).toBe(true);
      expect(a.cardio).toBe("run");
      expect(a.runningLevel).toBeNull();
    }
  });

  it("waits only for a level the member asked for by picking Run", () => {
    expect(runningLevelRequired(answers({ cardio: "run", cardioPicked: true }))).toBe(true);
    expect(canContinue("cardio", answers({ cardio: "run", cardioPicked: true, runningLevel: null }))).toBe(false);
    expect(canContinue("cardio", answers({ cardio: "run", cardioPicked: true, runningLevel: "under-10" }))).toBe(true);
    expect(canContinue("cardio", answers({ cardio: "walk", cardioPicked: true, runningLevel: null }))).toBe(true);
    // Sport and event plans ask, with a line saying why, but do not wait.
    expect(canContinue("cardio", answers({ goal: "perform", cardio: "walk", cardioPicked: true, runningLevel: null }))).toBe(true);
    expect(canContinue("cardio", answers({ goal: "event", runningLevel: null }))).toBe(true);
  });

  it("where the plan does not run, no running answer changes the plan", () => {
    for (const goal of ["build", "maintain", "lean", "lose", null]) {
      for (const cardio of CARDIO_CHOICES.filter((c) => c !== "run")) {
        expect(planRuns({ goal, cardio })).toBe(false);
        for (const days of [2, 4, 6]) {
          const plans = new Set([null, ...RUNNING_LEVELS].map((runningLevel) => planOf(answers({ goal, cardio, trainingDays: days, runningLevel }))));
          expect(plans.size).toBe(1);
        }
      }
    }
  }, 30_000);

  it("says why it is asked when the member did not pick Run", () => {
    expect(runningLevelNote({ goal: "perform", cardio: "swim", cardioPicked: true })).toBe("Your plan for sport has some running in it.");
    expect(runningLevelNote({ goal: "event", cardio: "cycle", cardioPicked: true })).toBe("Your event plan has some running in it.");
    expect(runningLevelNote({ goal: "perform", cardio: "run", cardioPicked: false })).toBe("Your plan for sport has some running in it.");
    expect(runningLevelNote({ goal: "perform", cardio: "run", cardioPicked: true })).toBeNull();
    expect(runningLevelNote({ goal: "build", cardio: "walk", cardioPicked: true })).toBeNull();
  });

  it("knows a cardio picked before this was kept, and Skip clears it", () => {
    expect(restoreOnboardingAnswers({ cardio: "walk" }).cardioPicked).toBe(true);
    expect(restoreOnboardingAnswers({ cardio: "run", runningLevel: "10-25" }).cardioPicked).toBe(true);
    expect(restoreOnboardingAnswers({ cardio: "run" }).cardioPicked).toBe(false);
    expect(restoreOnboardingAnswers({ cardio: "run", cardioPicked: true }).cardioPicked).toBe(true);
    expect(skipStep("cardio", { skipped: [] }).cardioPicked).toBe(false);
  });

  it("answers rebuilt from the profile count cardio as picked unless it was skipped", () => {
    const profile = { date_of_birth: "2000-03-14", goal: "build", experience: "intermediate", equipment: "gym", training_days: 4, sex: "female", activity: null, height_cm: null, weight_kg: null };
    expect(answersFromProfile(profile, "evening", { cardio: "run", runningLevel: null, skipped: [] }).cardioPicked).toBe(true);
    expect(answersFromProfile(profile, "evening", { cardio: "run", runningLevel: null, skipped: ["cardio"] }).cardioPicked).toBe(false);
  });
});

describe("a running level that goes missing is asked later", () => {
  it("a walker who switches to a sport goal is missing a level; anyone whose plan does not run is not", () => {
    expect(runningLevelMissing({ goal: "build", cardio: "walk", runningLevel: null, skipped: [] })).toBe(false);
    expect(runningLevelMissing({ goal: "perform", cardio: "walk", runningLevel: null, skipped: [] })).toBe(true);
    expect(runningLevelMissing({ goal: "perform", cardio: "walk", runningLevel: "under-10", skipped: [] })).toBe(false);
    expect(runningLevelMissing({ goal: "build", cardio: "run", runningLevel: null, skipped: [] })).toBe(true);
    // A skipped cardio is on the card already, as Favourite cardio.
    expect(runningLevelMissing({ goal: "perform", cardio: "walk", runningLevel: null, skipped: ["cardio"] })).toBe(false);
  });

  it("Getting started lists it, and it can be dismissed like the rest", () => {
    const base = { goal: "perform", cardio: "walk", runningLevel: null, skipped: [], sessionMinutes: 60, sessionMinutesChosen: true };
    const card = gettingStarted({ answers: base, age: 30, plannedMinutes: 50, waterLogged: true, state: { dismissed: [], usernameLater: false } });
    expect(card.items.map((i) => i.id)).toEqual(["running"]);
    expect(card.items[0].label).toBe("How much do you run now?");
    expect(readGettingStartedState({ dismissed: ["running"] }).dismissed).toEqual(["running"]);
    const answered = gettingStarted({ answers: { ...base, runningLevel: "10-25" }, age: 30, plannedMinutes: 50, waterLogged: true, state: { dismissed: [], usernameLater: false } });
    expect(answered.items).toEqual([]);
  });
});

describe("Know your best lifts? for a beginner", () => {
  it("opens on one plain line for New to it, and on the form for everyone else", () => {
    expect(liftsFormShown({ experience: "beginner", goal: "build", event: null })).toBe(false);
    expect(liftsFormShown({ experience: "intermediate", goal: "build", event: null })).toBe(true);
    // Experience skipped: the plain screen too (polish round after the first-time-member test).
    expect(liftsFormShown({ experience: null, goal: "build", event: null })).toBe(false);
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

describe("the birthday box never loses a digit", () => {
  const EMPTY = { d: "", m: "", y: "" };
  /** Every way to cut a string into pieces, in order: each piece arrives as one change (a key, a burst or a paste). */
  const cuts = (str) => {
    if (str.length <= 1) return [[str]];
    const out = [];
    for (const rest of cuts(str.slice(1))) {
      out.push([str[0], ...rest]);
      out.push([str[0] + rest[0], ...rest.slice(1)]);
    }
    return out;
  };
  /** Slow: the box shows each answer before the next key. Fast: keys land before the box is redrawn. */
  const typeSlow = (pieces) => pieces.reduce((dob, p) => typeDob(dob, dobText(dob) + p), EMPTY);
  const typeFast = (pieces) => {
    let dob = EMPTY;
    let native = "";
    for (const p of pieces) {
      native += p;
      dob = typeDob(dob, native);
    }
    return dob;
  };

  it("every cut of a typed or pasted date, fast and slow, gives the date", () => {
    for (const [typed, want] of [
      ["14031990", { d: "14", m: "03", y: "1990" }],
      ["23122010", { d: "23", m: "12", y: "2010" }],
      ["01012000", { d: "01", m: "01", y: "2000" }],
      ["31121999", { d: "31", m: "12", y: "1999" }],
    ]) {
      const all = cuts(typed);
      expect(all.length).toBe(128);
      for (const pieces of all) {
        expect(typeSlow(pieces)).toEqual(want);
        expect(typeFast(pieces)).toEqual(want);
      }
    }
  });

  it("shows the date as 14/03/1990, with a slash only once a digit follows", () => {
    expect(dobText(EMPTY)).toBe("");
    expect(dobText({ d: "1", m: "", y: "" })).toBe("1");
    expect(dobText({ d: "14", m: "", y: "" })).toBe("14");
    expect(dobText({ d: "14", m: "0", y: "" })).toBe("14/0");
    expect(dobText({ d: "14", m: "03", y: "1990" })).toBe("14/03/1990");
    // A save from the three boxes, with one-digit day and month.
    expect(dobText({ d: "4", m: "3", y: "1990" })).toBe("04/03/1990");
    expect(dobDigits({ d: "4", m: "3", y: "1990" })).toBe("04031990");
  });

  it("a day of 4 to 9 or a month of 2 to 9 gets its 0, so 7 3 1990 is 07/03/1990", () => {
    expect(typeFast(["7", "3", "1", "9", "9", "0"])).toEqual({ d: "07", m: "03", y: "1990" });
    expect(typeSlow(["1", "4", "3", "1990"])).toEqual({ d: "14", m: "03", y: "1990" });
    // 1 can start 10 to 12, so it waits.
    expect(typeSlow(["1", "4", "1"])).toEqual({ d: "14", m: "1", y: "" });
  });

  it("pasting with slashes or spaces works, and digits past the year are dropped", () => {
    expect(typeDob(EMPTY, "14/03/1990")).toEqual({ d: "14", m: "03", y: "1990" });
    expect(typeDob(EMPTY, "14 03 1990")).toEqual({ d: "14", m: "03", y: "1990" });
    expect(typeDob({ d: "14", m: "03", y: "1990" }, "14/03/19905")).toEqual({ d: "14", m: "03", y: "1990" });
  });

  it("Delete takes one digit off at a time, even after a slash", () => {
    let dob = { d: "14", m: "03", y: "1990" };
    const seen = [];
    while (dobText(dob)) {
      dob = typeDob(dob, dobText(dob).slice(0, -1));
      seen.push(dobText(dob));
    }
    expect(seen).toEqual(["14/03/199", "14/03/19", "14/03/1", "14/03", "14/0", "14", "1", ""]);
    // Deleting a slash in the middle takes the digit in front of it, and the date is typed again from there.
    expect(typeDob({ d: "14", m: "03", y: "1990" }, "1403/1990")).toEqual({ d: "1", m: "", y: "" });
    expect(typeDob({ d: "14", m: "03", y: "1990" }, "14/031990")).toEqual({ d: "14", m: "0", y: "" });
  });

  it("a tap selects the whole date, so the first key starts it again", () => {
    expect(typeDob({ d: "14", m: "03", y: "1990" }, "2")).toEqual({ d: "2", m: "", y: "" });
  });

  it("says plainly when a date cannot be", () => {
    expect(dobProblem({ d: "23", m: "22", y: "" })).toBe("Check the month: 1 to 12.");
    expect(dobProblem({ d: "00", m: "", y: "" })).toBe("Check the day: 1 to 31.");
    expect(dobProblem({ d: "31", m: "04", y: "" })).toBe("That date doesn’t exist. Check the day.");
    expect(dobProblem({ d: "29", m: "02", y: "2001" })).toBe("That date doesn’t exist. Check the day.");
    expect(dobProblem({ d: "29", m: "02", y: "2000" })).toBeNull();
    expect(dobProblem({ d: "29", m: "02", y: "" })).toBeNull();
    expect(dobProblem({ d: "14", m: "03", y: "1890" })).toBe("Check the year.");
    expect(dobProblem({ d: "14", m: "1", y: "" })).toBeNull();
    expect(canContinue("birthday", answers({ dob: { d: "31", m: "04", y: "2000" } }))).toBe(false);
    expect(continueHint("birthday", answers({ dob: { d: "31", m: "04", y: "2000" } }))).toBe("That date doesn’t exist. Check the day.");
  });

  it("the under 16 refusal and the 16th birthday are as before", () => {
    const typed = (s) => typeDob(EMPTY, s);
    // today is 9 December 2026.
    expect(checkBirthday(typed("09122010"), today)).toMatchObject({ ok: true, age: 16 });
    expect(checkBirthday(typed("10122010"), today)).toMatchObject({ ok: false, underAge: true });
    expect(checkBirthday(typed("29022008"), today)).toMatchObject({ ok: true, age: 18 });
    expect(checkBirthday({ d: "9", m: "12", y: "2010" }, today)).toMatchObject({ ok: true, age: 16 });
  });
});

describe("an edit in the middle of the birthday never makes a different date", () => {
  const EMPTY = { d: "", m: "", y: "" };
  const at = (dob) => dobText(dob);
  const ready = (dob) => canContinue("birthday", answers({ dob }));
  /** The box’s text with `start` to `end` replaced by `text`, as the phone sends it after the edit. */
  const edit = (dob, start, end, text) => {
    const s = at(dob);
    return typeDob(dob, s.slice(0, start) + text + s.slice(end));
  };
  const DATES = [
    { d: "23", m: "12", y: "1985" },
    { d: "14", m: "03", y: "1990" },
    { d: "01", m: "01", y: "2000" },
    { d: "31", m: "12", y: "1999" },
    { d: "29", m: "02", y: "2000" },
    { d: "10", m: "11", y: "1987" },
    { d: "11", m: "11", y: "1911" },
  ];

  it("the reviewers’ cases: a slash deleted, a digit typed or deleted in the middle", () => {
    const born = { d: "23", m: "12", y: "1985" };
    // Cursor after 23/, Delete: the slash goes with the 3 in front of it, and the rest is typed again.
    const once = edit(born, 2, 3, "");
    expect(once).toEqual({ d: "2", m: "", y: "" });
    expect(ready(once)).toBe(false);
    // Again: the box empties, never 21/02/198.
    const twice = typeDob(once, at(once).slice(0, -1));
    expect(twice).toEqual(EMPTY);
    // Cursor after 23/, typing 1: a full box takes no more digits, never 23/11/2198.
    expect(edit(born, 3, 3, "1")).toEqual(born);
    // 14/03/1990 without the 4, or without the first 1: unfinished, never 10/03/1990 or 04/03/1990.
    const fourteenth = { d: "14", m: "03", y: "1990" };
    expect(edit(fourteenth, 1, 2, "")).toEqual({ d: "1", m: "", y: "" });
    expect(edit(fourteenth, 0, 1, "")).toEqual(EMPTY);
    // Deleting the second slash takes the 3 in front of it.
    expect(edit(fourteenth, 5, 6, "")).toEqual({ d: "14", m: "0", y: "" });
  });

  it("a selected part typed over with fewer digits leaves the date unfinished, to type on from there", () => {
    const fourteenth = { d: "14", m: "03", y: "1990" };
    // The month (14/03/1990 → 14/1/1990), never 14/11/990.
    const month = edit(fourteenth, 3, 5, "1");
    expect(month).toEqual({ d: "14", m: "1", y: "" });
    expect(ready(month)).toBe(false);
    expect(typeDob(month, `${at(month)}1`)).toEqual({ d: "14", m: "11", y: "" });
    // The day, and the year.
    expect(edit(fourteenth, 0, 2, "2")).toEqual({ d: "2", m: "", y: "" });
    expect(edit(fourteenth, 6, 10, "2")).toEqual({ d: "14", m: "03", y: "2" });
  });

  it("a digit typed over a selected digit takes its place, and nothing else moves", () => {
    for (const dob of DATES) {
      const s = at(dob);
      for (let i = 0; i < s.length; i++) {
        if (s[i] === "/") continue;
        for (const k of "0123456789") {
          const got = at(edit(dob, i, i + 1, k));
          expect(got).toBe(s.slice(0, i) + k + s.slice(i + 1));
        }
      }
    }
  });

  it("no single delete, digit typed in the middle, or part typed over gives a different date that can continue", () => {
    let checked = 0;
    for (const dob of DATES) {
      const s = at(dob);
      const outcomes = [];
      for (let i = 0; i < s.length; i++) outcomes.push(edit(dob, i, i + 1, ""));
      for (let i = 0; i < s.length; i++) for (const k of "0123456789") outcomes.push(edit(dob, i, i, k));
      for (const [start, end] of [[0, 2], [3, 5], [6, 10]]) for (const k of "0123456789") outcomes.push(edit(dob, start, end, k));
      for (const got of outcomes) {
        checked++;
        expect(at(got) === s || !ready(got)).toBe(true);
      }
    }
    expect(checked).toBe(DATES.length * (10 + 100 + 30));
  });

  it("a drag across both slashes typed over never makes a different date (14/03/1990, 4/03/ typed as 12 is not 11/02/1990)", () => {
    const fourteenth = { d: "14", m: "03", y: "1990" };
    for (const [start, end, text] of [[1, 6, "12"], [0, 6, "99"], [1, 6, "99"], [2, 6, "4"]]) {
      const got = edit(fourteenth, start, end, text);
      expect(ready(got)).toBe(false);
    }
  });

  it("no one edit anywhere (any selection, 1 to 8 digits or a paste) gives a different date that can continue, unless it is exactly what was typed or the whole box was replaced", () => {
    // Every selection range of each date, typed over with every 1 and 2 digit string, a spread of 3 to 8 digit
    // strings, and pastes with and without slashes.
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const texts = [];
    for (let k = 0; k < 10; k++) texts.push(String(k));
    for (let k = 0; k < 100; k++) texts.push(String(k).padStart(2, "0"));
    for (let len = 3; len <= 8; len++) for (let k = 0; k < 15; k++) texts.push(Array.from({ length: len }, () => Math.floor(rand() * 10)).join(""));
    for (const p of DATES) texts.push(at(p), dobDigits(p), at(p).slice(0, 5), at(p).slice(3), "3/", "/1", "/");
    texts.push("");
    let checked = 0;
    let bad = [];
    for (const dob of DATES) {
      const s = at(dob);
      for (let start = 0; start <= s.length; start++) {
        for (let end = start; end <= s.length; end++) {
          for (const text of texts) {
            const typed = s.slice(0, start) + text + s.slice(end);
            const got = typeDob(dob, typed);
            checked++;
            const whole = start === 0 && end === s.length;
            // Exactly what the edit says: the digits of the box in the places they were typed (any past the 8th
            // dropped), a whole date pasted in, or everything from the cursor to the end typed again (read as typing).
            const digits = typed.replace(/\D/g, "").slice(0, 8);
            const asTyped =
              dobDigits(got) === digits ||
              dobDigits(got) === text.replace(/\D/g, "") ||
              (end === s.length && at(got) === at(dobFromDigits(digits)));
            if (ready(got) && at(got) !== s && !whole && !asTyped) bad.push(`${s} [${start},${end}) "${text}" → ${at(got)}`);
          }
        }
      }
    }
    expect(bad.slice(0, 10)).toEqual([]);
    expect(checked).toBeGreaterThan(100000);
  });

  it("two edits in a row, and edits on an unfinished box, never give a different date that can continue", () => {
    const keys = ["", ..."0123456789", "/"];
    for (const dob of DATES) {
      const s = at(dob);
      // Every one-key edit (delete or a key at any place), then every one-key edit of what it left.
      const once = (d) => {
        const t0 = at(d);
        const out = [];
        for (let i = 0; i <= t0.length; i++) for (const k of keys) {
          if (k === "" && i === t0.length) continue;
          out.push(typeDob(d, k === "" ? t0.slice(0, i) + t0.slice(i + 1) : t0.slice(0, i) + k + t0.slice(i)));
        }
        return out;
      };
      for (const first of once(dob)) {
        const firstOk = at(first) === s || !ready(first);
        expect(firstOk).toBe(true);
        if (ready(first)) continue;
        for (const second of once(first)) {
          // From an unfinished box, one key can finish a date only by typing its last digit at the end.
          if (ready(second) && at(second) !== s) expect(at(second).startsWith(at(first))).toBe(true);
        }
      }
    }
  });

  it("is never a trap: any box empties with Delete at the end, and typing on finishes it", () => {
    for (const dob of DATES) {
      const s = at(dob);
      for (let i = 0; i < s.length; i++) {
        let got = edit(dob, i, i + 1, "");
        let guard = 0;
        while (at(got) && guard++ < 20) got = typeDob(got, at(got).slice(0, -1));
        expect(at(got)).toBe("");
        const typed = dobDigits(dob).split("").reduce((d, k) => typeDob(d, at(d) + k), got);
        expect(at(typed)).toBe(s);
      }
    }
  });

  it("the line by Continue says what the birthday still needs", () => {
    const hint = (dob) => continueHint("birthday", answers({ dob }));
    expect(hint({ d: "", m: "", y: "" })).toBe("Type your birthday: day, month and year.");
    expect(hint({ d: "2", m: "", y: "" })).toBe("Use two digits for the day, such as 02.");
    expect(hint({ d: "23", m: "", y: "" })).toBe("Now type the month and year.");
    expect(hint({ d: "23", m: "1", y: "" })).toBe("Use two digits for the month, such as 01.");
    expect(hint({ d: "23", m: "12", y: "" })).toBe("Now type the year.");
    expect(hint({ d: "23", m: "12", y: "19" })).toBe("Now type the year.");
    expect(hint({ d: "23", m: "12", y: "1985" })).toBeNull();
    // A date that cannot be one still says why.
    expect(hint({ d: "35", m: "", y: "" })).toBe("Check the day: 1 to 31.");
    // 23/12/1985 with the 2 of the month deleted leaves 23/1: the line says the month needs two digits.
    expect(hint(edit({ d: "23", m: "12", y: "1985" }, 5, 6, ""))).toBe("Use two digits for the month, such as 01.");
  });

  it("keeps what works: typing through, deleting from the end, a tap that selects all, pasting", () => {
    const fourteenth = { d: "14", m: "03", y: "1990" };
    expect(typeDob(fourteenth, "1")).toEqual({ d: "1", m: "", y: "" });
    expect(typeDob(fourteenth, "0")).toEqual({ d: "0", m: "", y: "" });
    expect(typeDob(fourteenth, "05061985")).toEqual({ d: "05", m: "06", y: "1985" });
    expect(typeDob(fourteenth, "01/01/1985")).toEqual({ d: "01", m: "01", y: "1985" });
    expect(typeDob({ d: "23", m: "12", y: "1985" }, "01/01/1985")).toEqual({ d: "01", m: "01", y: "1985" });
    expect(typeDob(fourteenth, "14031990")).toEqual(fourteenth);
    expect(typeDob(EMPTY, "431990")).toEqual({ d: "04", m: "03", y: "1990" });
  });

  it("a year after this one, or a date after today, says “Check the year.”, never the under 16 screen", () => {
    expect(dobProblem({ d: "23", m: "11", y: "2198" }, today)).toBe("Check the year.");
    expect(dobProblem({ d: "10", m: "12", y: "2026" }, today)).toBe("Check the year.");
    expect(dobProblem({ d: "09", m: "12", y: "2026" }, today)).toBeNull();
    expect(dobProblem({ d: "01", m: "01", y: "2027" }, today)).toBe("Check the year.");
    const future = answers({ dob: { d: "23", m: "11", y: "2198" } });
    expect(canContinue("birthday", future)).toBe(false);
    expect(continueHint("birthday", future)).toBe("Check the year.");
  });

  it("29 February 1900 is refused (not a leap year), 2000 is not", () => {
    expect(dobProblem({ d: "29", m: "02", y: "1900" }, today)).toBe("That date doesn’t exist. Check the day.");
    expect(dobProblem({ d: "28", m: "02", y: "1900" }, today)).toBeNull();
    expect(dobProblem({ d: "29", m: "02", y: "2000" }, today)).toBeNull();
  });

  it("a lone 2 or 3 for the month gets its 0, as 4 to 9 do", () => {
    const typeSlow = (pieces) => pieces.reduce((dob, p) => typeDob(dob, dobText(dob) + p), EMPTY);
    expect(typeSlow(["1", "4", "2"])).toEqual({ d: "14", m: "02", y: "" });
    expect(typeSlow(["1", "4", "3"])).toEqual({ d: "14", m: "03", y: "" });
    expect(typeSlow(["1", "4", "2", "2", "0", "0", "0"])).toEqual({ d: "14", m: "02", y: "2000" });
    expect(typeSlow(["1", "4", "1"])).toEqual({ d: "14", m: "1", y: "" });
  });
});

describe("answering the running question from Getting started", () => {
  const walker = (over = {}) => answers({ goal: "perform", cardio: "walk", cardioPicked: true, runningLevel: null, ...over });

  it("with no Skip, a running question that shows must be answered", () => {
    expect(canContinue("cardio", walker(), { canSkip: false })).toBe(false);
    expect(continueHint("cardio", walker(), { canSkip: false })).toBe("Pick how much you run to carry on.");
    expect(canContinue("cardio", walker({ runningLevel: "none" }), { canSkip: false })).toBe(true);
  });

  it("in onboarding, with Skip, it still does not wait for sport or event plans", () => {
    expect(canContinue("cardio", walker())).toBe(true);
    expect(continueHint("cardio", walker(), { canSkip: true })).toBeNull();
  });

  it("a plan that does not run asks nothing and waits for nothing", () => {
    expect(canContinue("cardio", walker({ goal: "build" }), { canSkip: false })).toBe(true);
  });
});

describe("height and weight mistakes in the member’s units", () => {
  const stats = (over) => ({ sex: "male", heightCm: "", weightKg: "", ...over });

  it("feet and inches: inches over 11 have their own line", () => {
    const v = checkBodyStats(stats({ heightCm: String(Math.round(ftInToCm(5, 66))) }), { height: "ft-in", ftIn: { ft: "5", in: "66" } });
    expect(v.ok).toBe(false);
    expect(v.errors.heightCm).toBe("Inches go from 0 to 11.");
    // In range in cm, but not a way to write a height.
    expect(checkBodyStats(stats({ heightCm: String(Math.round(ftInToCm(4, 14))) }), { height: "ft-in", ftIn: { ft: "4", in: "14" } }).errors.heightCm).toBe("Inches go from 0 to 11.");
    expect(checkBodyStats(stats({ heightCm: String(Math.round(ftInToCm(5, 11))) }), { height: "ft-in", ftIn: { ft: "5", in: "11" } }).ok).toBe(true);
  });

  it("feet and inches out of range speak feet and inches; cm speaks cm", () => {
    expect(checkBodyStats(stats({ heightCm: String(Math.round(ftInToCm(2, 0))) }), { height: "ft-in", ftIn: { ft: "2", in: "0" } }).errors.heightCm).toBe("Enter a height from 3 ft 4 in to 8 ft 2 in.");
    expect(checkBodyStats(stats({ heightCm: "60" })).errors.heightCm).toBe("Enter a height from 100 to 250 cm.");
    // Every height the ft and in range allows is in range in cm.
    const r = heightRangeFtIn();
    for (const [ft, inch] of [[r.from.ft, r.from.in], [r.to.ft, r.to.in]]) {
      expect(checkBodyStats(stats({ heightCm: String(Math.round(ftInToCm(ft, inch))) }), { height: "ft-in", ftIn: { ft: String(ft), in: String(inch) } }).ok).toBe(true);
    }
  });

  it("pounds speak pounds", () => {
    expect(checkBodyStats(stats({ weightKg: "9" }), { weight: "lb" }).errors.weightKg).toBe("Enter a weight from 67 to 661 lb.");
    expect(checkBodyStats(stats({ weightKg: "9" })).errors.weightKg).toBe("Enter a weight from 30 to 300 kg.");
  });
});

describe("Continue says what is missing", () => {
  it("names the first thing missing, top to bottom, and where Skip is", () => {
    const empty = defaultOnboardingAnswers();
    expect(continueHint("birthday", empty)).toBe("Type your birthday: day, month and year.");
    expect(continueHint("goal", empty, { canSkip: true })).toBe("Pick a goal to carry on. Or tap Skip.");
    expect(continueHint("goal", empty)).toBe("Pick a goal to carry on.");
    expect(continueHint("experience", empty)).toBe("Pick how long you’ve trained to carry on.");
    expect(continueHint("experience", { ...empty, experience: "beginner" })).toBe("Pick what you can train with to carry on.");
    expect(continueHint("experience", { ...empty, experience: "beginner", equipment: "gym" })).toBe("Answer “Any injuries or pain?” to carry on.");
    expect(continueHint("body", empty)).toBe("Pick female or male to carry on.");
    expect(continueHint("cardio", { ...empty, cardioPicked: true })).toBe("Pick how much you run to carry on.");
  });

  it("says nothing once Continue can be used", () => {
    expect(continueHint("experience", answers())).toBeNull();
    expect(continueHint("body", answers())).toBeNull();
    expect(continueHint("cardio", answers())).toBeNull();
    expect(continueHint("training", answers())).toBeNull();
  });

  it("only the birthday and the account are required: every other question has Skip", () => {
    for (const step of ["goal", "event", "training", "experience", "cardio", "body", "lifts"]) expect(canSkip(step)).toBe(true);
    expect(canSkip("birthday")).toBe(false);
  });
});

describe("what each screen shows", () => {
  it("Training: days and time; the split is not asked", () => {
    expect(stepQuestions("training", answers())).toEqual(["days", "time"]);
    expect(stepQuestions("training", { ...answers(), ...answerNotTrainingYet({ experience: null }) })).toEqual(["days", "time"]);
  });

  it("Experience: all three, always", () => {
    expect(stepQuestions("experience", answers())).toEqual(["experience", "equipment", "injuries"]);
  });

  it("Cardio: running after Run is picked, or for sport and event plans", () => {
    expect(stepQuestions("cardio", answers())).toEqual(["cardio"]);
    expect(stepQuestions("cardio", answers({ cardioPicked: true }))).toEqual(["cardio", "running"]);
    expect(stepQuestions("cardio", answers({ cardio: "walk", cardioPicked: true }))).toEqual(["cardio"]);
    expect(stepQuestions("cardio", answers({ goal: "perform", cardio: "walk", cardioPicked: true }))).toEqual(["cardio", "running"]);
  });

  it("About you: the body question from 18 only", () => {
    expect(stepQuestions("body", answers(), today)).toEqual(["sex", "units", "height", "weight", "activity", "bodyResponse"]);
    for (const y of ["2009", "2010"]) expect(stepQuestions("body", answers({ dob: { d: "14", m: "03", y } }), today)).toEqual(["sex", "units", "height", "weight", "activity"]);
  });

  it("Lifts: the starting weights line for New to it, the form for everyone else or once filled", () => {
    expect(stepQuestions("lifts", answers({ experience: "beginner" }))).toEqual(["startingWeights"]);
    expect(stepQuestions("lifts", answers({ experience: "advanced" }))).toEqual(["bestLifts"]);
    expect(stepQuestions("lifts", answers({ experience: "beginner", bestLifts: { squat: { weight: "60", reps: "5" } } }))).toEqual(["bestLifts"]);
  });
});

describe("16 and 17 year olds are not asked how their body responds", () => {
  it("is asked from 18, and not until the birthday is real", () => {
    expect(bodyResponseAsked({ d: "14", m: "03", y: "2000" }, today)).toBe(true);
    expect(bodyResponseAsked({ d: "14", m: "03", y: "2009" }, today)).toBe(false);
    expect(bodyResponseAsked({ d: "09", m: "12", y: "2010" }, today)).toBe(false);
    expect(bodyResponseAsked({ d: "", m: "", y: "" }, today)).toBe(false);
  });

  it("an answer left from before is cleared on Continue, giving the plan an unanswered question gives", () => {
    for (const y of ["2009", "2010"]) {
      for (const goal of ["build", "maintain", "lean", "perform", null]) {
        for (const r of BODY_RESPONSES) {
          const a = answers({ dob: { d: "14", m: "03", y }, goal, bodyResponse: r.id });
          const cont = { ...a, ...bodyOnContinue(a, today) };
          expect(cont.bodyResponse).toBeNull();
          expect(buildOnboardingResult(cont, today, START)).toEqual(buildOnboardingResult({ ...a, bodyResponse: null }, today, START));
        }
      }
    }
    // Adults keep theirs.
    expect(bodyOnContinue(answers({ bodyResponse: "hard-gain" }), today)).toEqual({});
  }, 30_000);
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

  it("the plan reveal says the goal once, the Starter line in two sentences, and minutes to the nearest 5", () => {
    expect(buildOnboardingResult(answers(), today, START).intro).toBe("4 days a week, built to help you build muscle.");
    expect(buildOnboardingResult(answers({ goal: "maintain" }), today, START).intro).toBe("4 days a week, built to give you more energy.");
    expect(buildOnboardingResult(answers({ goal: null, skipped: ["goal"] }), today, START).intro).toBe("Starter plan. Finish setting up to make it yours.");
    for (const goal of ["build", "perform", "maintain", "lean", "lose"]) {
      for (const trainingDays of [2, 3, 4, 5, 6]) {
        const r = buildOnboardingResult(answers({ goal, trainingDays }), today, START);
        const min = Number(/About (\d+) min each/.exec(r.cores.find((c) => c.id === "performance").detail)[1]);
        expect(min % 5).toBe(0);
      }
    }
  });

  it("the plan reveal explains kcal, names the cans and says what the morning check is", () => {
    const r = buildOnboardingResult(answers(), today, START);
    const words = r.cores.map((c) => `${c.target} ${c.detail}`).join(" ");
    expect(words).toContain("A day’s eating on training days");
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

  it("asks when they would like to train after I don’t train yet", () => {
    expect(timeSlotQuestion({ notTrainingYet: true })).toBe("When would you like to train?");
    expect(timeSlotQuestion({ notTrainingYet: false })).toBe("When do you usually train?");
  });

  it("the body question has no body-type names", () => {
    for (const r of BODY_RESPONSES) expect(r.label).not.toMatch(/morph|fat/i);
  });

  it("still says Step n of 7, and the welcome line is unchanged", () => {
    expect(stepLabel("training", { goal: "build" })).toBe("Step 3 of 7");
    expect(stepLabel("lifts", { goal: "build" })).toBe("Step 7 of 7");
    expect(FREE_LINE()).toBe("Free to use. No card needed.");
  });
});

describe("main’s onboarding-flow cases, in plain words", () => {
  // The cases in onboarding-flow.test.mjs whose words or rule the proposal changed, as it had them at 0d694f6. With the
  // flag off, onboarding-flow.test.mjs keeps main’s.
  const male = (over = {}) => answers({ sex: "male", heightCm: "182", weightKg: "84", ...over });
  const event = { id: "marathon", date: { d: "18", m: "04", y: "2027" }, level: {} };
  it("needs sex, and says it sets the calorie estimate", () => {
    expect(checkBodyStats({ sex: null, heightCm: "", weightKg: "" })).toEqual({ ok: false, errors: { sex: "Choose one. It sets your calorie estimate." } });
  });
  it("the reveal says the days first, then what the plan is for", () => {
    expect(buildOnboardingResult(male({ trainingDays: 4 }), today).intro).toBe("4 days a week, built to help you build muscle.");
    expect(buildOnboardingResult(male({ goal: "event", event, runningLevel: "10-25" }), today).intro).toBe("4 days a week, built for your marathon.");
    expect(buildOnboardingResult(male({ goal: null, skipped: ["goal"] }), today).intro).toBe("Starter plan. Finish setting up to make it yours.");
  });
  it("Run left as it was does not wait; Run picked by the member waits for a running level", () => {
    const empty = { ...defaultOnboardingAnswers(), goal: null };
    expect(canContinue("cardio", empty)).toBe(true);
    expect(canContinue("cardio", { ...empty, cardioPicked: true })).toBe(false);
    expect(canContinue("cardio", { ...empty, cardioPicked: true, runningLevel: "none" })).toBe(true);
  });
});
