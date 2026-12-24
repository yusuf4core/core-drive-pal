// Grids of plan answers, built through the same core paths the app uses, for under-18-sessions.test.mjs. Each grid
// calls `visit(label, plan)` for every plan it builds. The answers are every value the onboarding and Plan answers
// screens allow, not a sample.
import { createHash } from "node:crypto";
import { buildOnboardingResult, defaultOnboardingAnswers } from "../src/onboarding-flow.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, RUNNING_LEVELS } from "../src/plan-engine.ts";
import { goalPlanId, goalPlanState, KIT } from "../src/goal-plans.ts";

export const TODAY = new Date("2026-12-24T12:00:00Z");
export const PLAN_START = "2026-12-28";
const DAY_MS = 864e5;
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export const NON_EVENT_GOALS_UNDER_18 = ["build", "perform", "maintain", "lean"];
export const NON_EVENT_GOALS_ADULT = ["build", "perform", "maintain", "lean", "lose"];
export const EXPERIENCES = ["beginner", "intermediate", "advanced"];
export const EQUIPMENT = ["gym", "dumbbells", "bodyweight"];
export const TRAINING_DAYS = [2, 3, 4, 5, 6];
/** Session lengths offered under 18 (fineTuneSessionLengths), and null for “not chosen” (from the goal). */
export const UNDER_18_LENGTHS = [30, 45, 60, null];
export const ADULT_LENGTHS = [30, 45, 60, 75, 90];
/** An event date six months out, as the onboarding date fields hold it. */
const EVENT_DOB = { d: "20", m: "6", y: "2027" };

const dobFor = (age) => ({ d: "1", m: "6", y: String(TODAY.getUTCFullYear() - age) });

/** Onboarding answers for one cell of the grid. `goal` is a goal or an event id. */
export function onboardingAnswers({ age, goal, experience, equipment, days, running, length }) {
  const isEvent = EVENT_IDS.includes(goal);
  return {
    ...defaultOnboardingAnswers(),
    dob: dobFor(age),
    goal: isEvent ? "event" : goal,
    event: isEvent ? { id: goal, date: EVENT_DOB, level: {} } : null,
    experience,
    equipment,
    trainingDays: days,
    runningLevel: running,
    sessionMinutes: length ?? 60,
    sessionMinutesChosen: length !== null,
  };
}

/**
 * The onboarding result (and so `regeneratePlanFromProfile`, `fineTunePlan` and `answerSkippedStep`, which all build
 * through buildOnboardingResult with the saved answers changed): every goal and event, experience, equipment, days and
 * weekly distance, with the session length from the goal.
 */
export function onboardingGrid(ages, goals, visit) {
  for (const age of ages) for (const goal of [...goals, ...EVENT_IDS]) for (const experience of EXPERIENCES) for (const equipment of EQUIPMENT) for (const days of TRAINING_DAYS) for (const running of RUNNING_LEVELS) {
    const cell = { age, goal, experience, equipment, days, running, length: null };
    visit(cell, buildOnboardingResult(onboardingAnswers(cell), TODAY));
  }
}

/** Every session length the member can pick on Fine-tune your plan, for every goal and event, days and weekly distance. */
export function lengthGrid(ages, goals, lengths, visit) {
  for (const age of ages) for (const goal of [...goals, ...EVENT_IDS]) for (const length of lengths) for (const days of TRAINING_DAYS) for (const running of RUNNING_LEVELS) {
    const cell = { age, goal, experience: "intermediate", equipment: "gym", days, running, length };
    visit(cell, buildOnboardingResult(onboardingAnswers(cell), TODAY));
  }
}

/** Every week of a 20-week event plan (every phase, the growth through it and the taper), for every event. */
export function eventWeeksGrid(ages, daysList, runningList, visit, minutes = 60) {
  const eventDate = addDays(PLAN_START, 7 * 20 + 5);
  for (const age of ages) for (const id of EVENT_IDS) for (const days of daysList) for (const running of runningList) for (let w = 0; w <= 20; w++) {
    const answers = { ...defaultPlanAnswers(), age, goal: "event", event: { id, date: eventDate, level: {} }, days, runningLevel: running, sessionMinutes: minutes };
    visit({ age, goal: id, days, running, week: w + 1 }, buildEnginePlan(answers, { today: addDays(PLAN_START, w * 7), startDate: PLAN_START }));
  }
}

/**
 * One hash of every adult plan in the grids: 30 year olds through onboarding and every session length, 18 year olds
 * (the first adult age) through every week of every event plan, and the goal plans. Pinned in under-18-sessions.test.mjs
 * from main before the under-18 fix, so the fix is shown to leave adults' plans byte for byte as they were.
 */
export function adultGridHash() {
  const hash = createHash("sha256");
  let plans = 0;
  const add = (cell, plan) => {
    plans++;
    hash.update(JSON.stringify(cell));
    hash.update(JSON.stringify(plan));
  };
  onboardingGrid([30], NON_EVENT_GOALS_ADULT, add);
  lengthGrid([30], NON_EVENT_GOALS_ADULT, ADULT_LENGTHS, add);
  eventWeeksGrid([18], [3, 5], RUNNING_LEVELS, add, 90);
  goalPlanGrid([30], add);
  return { plans, hash: hash.digest("hex") };
}

/** Missed weeks: the weekly rebuild after 1 to 4 missed weeks in a row, then every week to the end. */
export function missedWeeksGrid(ages, visit) {
  const eventDate = addDays(PLAN_START, 7 * 20 + 5);
  for (const age of ages) for (const id of EVENT_IDS) for (const days of [3, 6]) for (const running of ["10-25", "40-plus"]) for (const missed of [1, 2, 3, 4]) for (let w = missed; w <= 20; w++) {
    const past = Array.from({ length: w }, (_, i) => ({ planned: days, done: i < missed ? 0 : days }));
    const answers = { ...defaultPlanAnswers(), age, goal: "event", event: { id, date: eventDate, level: {} }, days, runningLevel: running, sessionMinutes: 60 };
    visit({ age, goal: id, days, running, week: w + 1, missed }, buildEnginePlan(answers, { today: addDays(PLAN_START, w * 7), startDate: PLAN_START, past }));
  }
}

/**
 * The event plans in goal-plans.ts as `apply_goal_week` saves them (useGoalPlanSync): every week to the event, with no
 * session done (every week missed) and with every session done, for each goal, days, kit and length.
 */
export function goalPlanGrid(ages, visit) {
  const eventDate = addDays(PLAN_START, 7 * 16 + 5);
  // What the plan engine passes: a gym's whole kit, weights only, or nothing.
  const kits = [[...KIT], ["weights"], []];
  for (const age of ages) for (const goal of ["hybrid-race", "functional-fitness", "boxing-camp"]) for (const days of [2, 3, 4, 5]) for (const kit of kits) for (const minutes of [30, 45, 60]) for (const done of [false, true]) for (let w = 0; w <= 16; w++) {
    const config = { goal, eventDate, startDate: PLAN_START, days, kit, ownDays: [], preferences: { experience: "intermediate", equipment: kit.length > 1 ? "gym" : kit.length ? "dumbbells" : "bodyweight", minutes, injuries: [] }, age };
    const id = goalPlanId(config);
    const workouts = done ? Array.from({ length: w * 7 }, (_, i) => ({ programmeId: id, date: addDays(PLAN_START, i) })) : [];
    visit({ age, goal, days, kit: kit.length, minutes, done, week: w + 1 }, goalPlanState(config, workouts, addDays(PLAN_START, w * 7)).programme);
  }
}
