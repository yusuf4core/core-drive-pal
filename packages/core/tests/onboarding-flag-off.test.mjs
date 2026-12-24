// Onboarding in plain words (PR 121) is behind the app's onboardingPlainWords flag, off. With it off, onboarding and
// every screen the proposal touched must read and behave exactly as main did at f237fc4, when the flag was added.
//
// onboarding-words-main.json pins main's text at f237fc4 for every key in the sections those screens read:
// plan:onboardingFlow, screens:onboarding, screens:plan.answer, screens:plan.fineTune, screens:settings.planAnswers,
// screens:settings.body, common:gettingStarted, train:bodyResponse and train:muscleMap. It was written once from
// `git show f237fc4:packages/core/languages/en-GB/<namespace>.json`. If main later changes one of those words on
// purpose, update the snapshot in the same change.
//
// Then the core functions are called the way the app calls them with the flag off (no `plain`), and what they return
// is checked against those pinned words and main's rules. The plain path has its own tests in
// onboarding-plain-words.test.mjs and onboarding-polish.test.mjs.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildOnboardingResult,
  canContinue,
  checkBodyStats,
  defaultOnboardingAnswers,
  EQUIPMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  goalOptionsFor,
  STARTER_LINE,
} from "../src/onboarding-flow.ts";
import { BODY_RESPONSES } from "../src/body-response.ts";
import { gettingStarted } from "../src/getting-started.ts";

const MAIN = JSON.parse(readFileSync(join(import.meta.dir, "onboarding-words-main.json"), "utf8"));
const LANGUAGES = join(import.meta.dir, "..", "languages", "en-GB");
const files = {};
/** The text a key holds in today's language files, or undefined. */
const now = (key) => {
  const [ns, path] = key.split(":");
  files[ns] ??= JSON.parse(readFileSync(join(LANGUAGES, `${ns}.json`), "utf8"));
  return path.split(".").reduce((node, part) => (node && typeof node === "object" ? node[part] : undefined), files[ns]);
};
/** Main's text for a key, with {{slots}} filled in. */
const main = (key, slots = {}) => {
  expect(MAIN[key]).toBeString();
  return MAIN[key].replace(/\{\{(\w+)\}\}/g, (_, k) => String(slots[k]));
};

const today = new Date(2026, 11, 9);
const answers = (over = {}) => ({ ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "2000" }, goal: "build", experience: "intermediate", equipment: "gym", sex: "male", injuryAnswer: "no", heightCm: "182", weightKg: "84", ...over });
const event = { id: "marathon", date: { d: "18", m: "04", y: "2027" }, level: {} };

describe("flag off: the words are main’s", () => {
  it("every word main’s onboarding screens read is still there, unchanged", () => {
    const keys = Object.keys(MAIN);
    expect(keys.length).toBeGreaterThan(300);
    const changed = keys.filter((k) => now(k) !== MAIN[k]);
    expect(changed).toEqual([]);
  });

  it("the proposal’s words live under their own keys, never in place of main’s", () => {
    // Each key whose text the proposal changed has a Plain sibling with the proposal’s text.
    for (const key of [
      "plan:onboardingFlow.barbellsMachinesAndCables",
      "plan:onboardingFlow.chooseOneItSetsYour",
      "plan:onboardingFlow.builtForDaysAWeek",
      "plan:onboardingFlow.balancedTrainingDailyStepsAnd",
      "plan:onboardingFlow.starterLine",
      "screens:onboarding.steps.optionalItSetsYourPaces",
      "screens:onboarding.steps.pickAnyThatHurtWhen",
      "screens:onboarding.steps.setsYourEnergyProteinAnd",
      "screens:onboarding.steps.optionalARecentBestFills",
      "train:bodyResponse.iFindItHardTo",
      "train:bodyResponse.somewhereInBetweenMesomorph",
      "train:bodyResponse.iGainFatEasilyEndomorph",
    ]) {
      expect(now(key)).toBe(MAIN[key]);
      expect(now(`${key}Plain`)).toBeString();
      expect(now(`${key}Plain`)).not.toBe(MAIN[key]);
    }
  });

  it("the option lists say what main said", () => {
    expect(EXPERIENCE_OPTIONS.map((o) => o.desc)).toEqual([
      main("plan:onboardingFlow.underAYearOfRegular"),
      main("plan:onboardingFlow.oneToThreeYearsComfortable"),
      main("plan:onboardingFlow.threeYearsOrMoreOf"),
    ]);
    expect(EQUIPMENT_OPTIONS[0].desc).toBe(main("plan:onboardingFlow.barbellsMachinesAndCables"));
    const goals = [
      main("plan:onboardingFlow.liftToGrowWithA"),
      main("plan:onboardingFlow.strengthPowerAndConditioningFuelled"),
      main("plan:onboardingFlow.balancedTrainingDailyStepsAnd"),
      main("plan:onboardingFlow.easierTrainingSleepFirstEating"),
      main("plan:onboardingFlow.aGentleDeficitThatKeeps"),
      main("plan:onboardingFlow.aRaceAMeetA"),
    ];
    expect(GOAL_OPTIONS.map((g) => g.desc)).toEqual(goals);
    expect(goalOptionsFor({ d: "14", m: "03", y: "1990" }, today).map((g) => g.desc)).toEqual(goals);
    expect(BODY_RESPONSES.map((r) => r.label)).toEqual([
      main("train:bodyResponse.iFindItHardTo"),
      main("train:bodyResponse.somewhereInBetweenMesomorph"),
      main("train:bodyResponse.iGainFatEasilyEndomorph"),
      main("train:bodyResponse.notSure"),
    ]);
  });

  it("the Starter line and the sex error say what main said", () => {
    expect(STARTER_LINE()).toBe(main("plan:onboardingFlow.starterLine"));
    expect(checkBodyStats({ sex: null, heightCm: "", weightKg: "" })).toEqual({ ok: false, errors: { sex: main("plan:onboardingFlow.chooseOneItSetsYour") } });
  });

  it("the plan reveal says what main said, with main’s unrounded minutes", () => {
    const r = buildOnboardingResult(answers({ trainingDays: 4 }), today);
    expect(r.intro).toBe(main("plan:onboardingFlow.builtForDaysAWeek", { what: main("plan:onboardingFlow.buildingMuscle"), days: 4 }));
    const minutes = Math.round(r.week.reduce((n, w) => n + w.minutes, 0) / r.week.length);
    expect(r.cores.map((c) => c.detail)).toEqual([
      main("plan:onboardingFlow.gProteinOnTrainingDays", { protein: r.targets.protein }),
      main("plan:onboardingFlow.aboutMinEach", { sessionMinutes: minutes, steps: r.engine.steps ? `, plus ${r.engine.steps.toLocaleString("en-GB")} steps a day` : "" }),
      main("plan:onboardingFlow.waterAndCansBothCount"),
      main("plan:onboardingFlow.plusADailyReadinessCheck"),
    ]);
    const ev = buildOnboardingResult(answers({ goal: "event", event, runningLevel: "10-25" }), today);
    expect(ev.intro).toBe(main("plan:onboardingFlow.builtForDaysAWeek", { what: main("plan:onboardingFlow.your", { name: "marathon" }), days: ev.plan.days.length }));
    const starter = buildOnboardingResult(answers({ goal: null, skipped: ["goal"] }), today);
    expect(starter.intro).toBe(main("plan:onboardingFlow.starterLineSentence", { line: main("plan:onboardingFlow.starterLine") }));
  });

  it("only the words differ when the flag is on: the plan, targets and week are the same", () => {
    for (const over of [{}, { goal: "maintain", trainingDays: 3 }, { goal: "event", event, runningLevel: "10-25" }, { goal: null, skipped: ["goal"] }]) {
      const off = buildOnboardingResult(answers(over), today);
      const on = buildOnboardingResult(answers(over), today, { plain: true });
      const { intro: _i1, cores: _c1, ...offRest } = off;
      const { intro: _i2, cores: _c2, ...onRest } = on;
      expect(onRest).toEqual(offRest);
      expect(on.intro).not.toBe(off.intro);
    }
  });
});

describe("flag off: the rules are main’s", () => {
  it("cardio waits for a running level, as main did, even when nobody touched the screen", () => {
    expect(canContinue("cardio", answers())).toBe(false);
    expect(canContinue("cardio", answers({ runningLevel: "none" }))).toBe(true);
    expect(canContinue("cardio", answers({ cardio: "walk" }))).toBe(false);
    // Plan answers from Getting started (no Skip) are the same with the flag off.
    expect(canContinue("cardio", answers(), { canSkip: false })).toBe(false);
    // The plain path differs: an untouched screen can carry on.
    expect(canContinue("cardio", answers(), { plain: true })).toBe(true);
  });

  it("the birthday carries on once all three parts are typed, as main did; the date is checked on Continue", () => {
    const april31 = answers({ dob: { d: "31", m: "04", y: "2000" } });
    expect(canContinue("birthday", april31)).toBe(true);
    expect(canContinue("birthday", answers({ dob: { d: "1", m: "4", y: "2000" } }))).toBe(true);
    expect(canContinue("birthday", answers({ dob: { d: "14", m: "03", y: "200" } }))).toBe(false);
    // The plain path waits while dobProblem has a line.
    expect(canContinue("birthday", april31, { plain: true })).toBe(false);
  });

  it("Getting started never lists “How much do you run now?”", () => {
    const base = { ...answers({ goal: "perform", cardio: "walk", runningLevel: null }), skipped: [] };
    const input = { answers: base, age: 30, plannedMinutes: 50, waterLogged: true, state: { dismissed: [], usernameLater: false } };
    expect(gettingStarted(input).items.map((i) => i.id)).not.toContain("running");
    expect(gettingStarted({ ...input, plain: true }).items.map((i) => i.id)).toContain("running");
  });
});
