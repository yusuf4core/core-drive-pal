// Grids of plan answers, built through the same core paths the app uses, for under-18-sessions.test.mjs. Each grid
// calls `visit(label, plan)` for every plan it builds. The answers are every value the onboarding and Plan answers
// screens allow, not a sample.
import { createHash } from "node:crypto";
import { buildOnboardingResult, defaultOnboardingAnswers } from "../src/onboarding-flow.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, EVENT_SIZES, EVENTS, HIKE_LEVELS, RIDE_LEVELS, RUNNING_LEVELS, SWIM_LEVELS } from "../src/plan-engine.ts";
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

// ---------------------------------------------------------------- Each event's own level
//
// The grids above leave the event's level empty (“Not sure”). The longest sessions come from the level: a 70.3 or
// full-distance swimmer over 1,500 m, a long open-water swim, a long sportive. These grids give every event every answer
// to each level question it asks (`EVENTS[id].asks`), “Not sure” included.

/** A recent race, for the race-time question: it names the run in km, and must not change its minutes. */
const RACE_TIMES = [null, { km: 5, seconds: 25 * 60 }, { km: 10, seconds: 65 * 60 }];
const LEVEL_ANSWERS = { ride: [null, ...RIDE_LEVELS], swim: [null, ...SWIM_LEVELS], hike: [null, ...HIKE_LEVELS], size: [null, ...EVENT_SIZES] };

/**
 * The longest answer to every level question, asked or not. Onboarding clears the level when the event changes, so an
 * event only holds what it asks; this stands for a saved level that does not match its event (a 70.3 with a long
 * distance band reached 104 minutes before the fix).
 */
export const STRAY_LEVEL = { ride: "over-2", swim: "over-1500", hike: "full-day", size: "long" };

/**
 * Every combination of the event's ride, swim, hike and distance-band answers, and the stray level. When running is
 * the only level the event asks, every weekly distance is a combination too; otherwise the weekly distance (and any
 * race time) turns through the other cells, so each one meets every level and week.
 */
export function eventLevels(id) {
  const asks = EVENTS[id].asks;
  let combos = [{}];
  for (const q of ["ride", "swim", "hike", "size"]) if (asks.includes(q)) combos = combos.flatMap((c) => LEVEL_ANSWERS[q].map((v) => ({ ...c, [q]: v })));
  const runningOnly = combos.length === 1 && asks.includes("running");
  return { combos: [...(runningOnly ? RUNNING_LEVELS.map((running) => ({ running })) : combos), STRAY_LEVEL], raceTimes: asks.includes("race-time") };
}

const levelOf = (combo, raceTime) => {
  const { running: _running, ...level } = combo;
  return raceTime ? { ...level, raceTime } : level;
};

/**
 * Every event, every answer to its level questions, every week of a 20-week plan, 2 to 6 days and every session length
 * offered under 18 (30, 45, 60). Age (16 or 17), weekly distance and race time turn from one run of 21 weeks to the
 * next, so every week meets each of them.
 */
export function eventLevelsGrid(visit) {
  const eventDate = addDays(PLAN_START, 7 * 20 + 5);
  let run = 0;
  for (const id of EVENT_IDS) {
    const { combos, raceTimes } = eventLevels(id);
    for (const combo of combos) for (const days of TRAINING_DAYS) for (const minutes of [30, 45, 60]) for (let w = 0, r = run++; w <= 20; w++) {
      const age = 16 + (r % 2);
      const running = combo.running ?? RUNNING_LEVELS[(r + w) % RUNNING_LEVELS.length];
      const level = levelOf(combo, raceTimes ? RACE_TIMES[(r + w) % RACE_TIMES.length] : null);
      const answers = { ...defaultPlanAnswers(), age, goal: "event", event: { id, date: eventDate, level }, days, runningLevel: running, sessionMinutes: minutes };
      visit({ age, goal: id, level: JSON.stringify(level), days, running, minutes, week: w + 1 }, buildEnginePlan(answers, { today: addDays(PLAN_START, w * 7), startDate: PLAN_START }));
    }
  }
}

/**
 * How a week that did not go to plan went: missed (none done), partly done (1 session: under half for 3 days or more,
 * so it counts as missed) or mostly done (all but one: counts as done).
 */
const PAST = {
  missed: () => 0,
  partly: () => 1,
  mostly: (days) => Math.max(1, days - 1),
};

/**
 * The weekly rebuild with each event's every level answer, in every week 2 to 21 of a 20-week plan, after weeks that
 * did not go to plan: missed, partly done or mostly done. How many such weeks (1 to 4, as many as there have been),
 * whether they came first or were the latest, days, session length (30, 45, 60), weekly distance, race time and age
 * (16 or 17) turn through the cells.
 */
export function eventLevelsPastGrid(visit) {
  const eventDate = addDays(PLAN_START, 7 * 20 + 5);
  let i = 0;
  for (const id of EVENT_IDS) {
    const { combos, raceTimes } = eventLevels(id);
    for (const combo of combos) for (const [how, done] of Object.entries(PAST)) for (let w = 1; w <= 20; w++) {
      i++;
      const k = 1 + (i % Math.min(4, w));
      const latest = Math.floor(i / 4) % 2 === 1;
      const age = 16 + (i % 2);
      const days = TRAINING_DAYS[i % TRAINING_DAYS.length];
      const minutes = [30, 45, 60][i % 3];
      const running = combo.running ?? RUNNING_LEVELS[(i * 2) % RUNNING_LEVELS.length];
      const off = (j) => (latest ? j >= w - k : j < k);
      const past = Array.from({ length: w }, (_, j) => ({ planned: days, done: off(j) ? done(days) : days }));
      const level = levelOf(combo, raceTimes ? RACE_TIMES[i % RACE_TIMES.length] : null);
      const answers = { ...defaultPlanAnswers(), age, goal: "event", event: { id, date: eventDate, level }, days, runningLevel: running, sessionMinutes: minutes };
      visit({ age, goal: id, level: JSON.stringify(level), days, running, minutes, week: w + 1, past: `${k} ${how} ${latest ? "latest" : "first"}` }, buildEnginePlan(answers, { today: addDays(PLAN_START, w * 7), startDate: PLAN_START, past }));
    }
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
