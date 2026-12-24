import { describe, expect, it } from "bun:test";
import todayBriefStrings from "../languages/en-GB/todayBrief.json" with { type: "json" };
import { canFluidMl } from "../src/cores.ts";
import { fuelDay } from "../src/fuel.ts";
import { sessionSummary } from "../src/next-up.ts";
import { YOUTH_MAX_MINUTES } from "../src/plan-engine.ts";
import { energyLeft, energyValue, KJ_PER_KCAL } from "../src/units.ts";
import { BRIEF_GLASS_ML, BRIEF_MAX_ITEMS, CORES_HINT, expectedWaterShare, nextMealSlot, todayBrief, UNDER_18_SESSION_CAP_MIN } from "../src/today-brief.ts";

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";
const at = (hour) => new Date(2026, 11, 22, hour, 0, 0);
const NUTRIENTS = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 };
const food = (over = {}) => ({ id: `f${Math.random()}`, date: TODAY, time: "08:00", meal: "breakfast", kind: "food", name: "Porridge", servingLabel: "1 bowl", qty: 1, nutrients: { ...NUTRIENTS, kcal: 400, protein: 20 }, source: "search", pts: 0, ...over });
const day = (over = {}) => ({ id: "day-a", dayLabel: "Tue", title: "Full body A", estMinutes: 45, load: "moderate", exercises: [{ id: "x1", name: "Squat", sets: 3, reps: "8", targetRpe: 7, restSec: 90, isLower: true, alternatives: [] }], ...over });
const nextUp = (over = {}) => ({ day: day(), when: "Today", isToday: true, doneThisWeek: 1, sessionsThisWeek: 3, todayDone: false, ...over });
const restNext = nextUp({ when: "Thursday", isToday: false, day: day({ id: "day-b", title: "Full body B" }) });
const startsTomorrow = nextUp({ when: "Tomorrow", isToday: false, doneThisWeek: 0, sessionsThisWeek: 0 });
const doneNext = nextUp({ when: "Thursday", isToday: false, todayDone: true, doneThisWeek: 2, day: day({ id: "day-b", title: "Full body B" }) });

const input = (over = {}) => ({
  now: at(13),
  today: TODAY,
  age: 30,
  joinedOn: "2026-11-01",
  plan: { name: "Starter", next: nextUp() },
  live: null,
  log: [],
  waterMl: 0,
  targets: { kcal: 2400, protein: 140, waterMl: 2500 },
  sleepLogged: true,
  workedOutToday: false,
  waterEverLogged: true,
  energyUnit: "kcal",
  hideNumbers: false,
  formatLiquid: (ml) => `${ml} ml`,
  ...over,
});

const allText = (b) => [b.heading, b.line, ...b.items.flatMap((i) => [i.title, i.line, i.detail ?? "", i.actionLabel ?? "", i.alt?.label ?? ""]), ...(b.suggestion ? [b.suggestion.text, b.suggestion.actionLabel] : [])].join(" \n ");
const ids = (b) => b.items.map((i) => i.id);
const full = [food({ nutrients: { ...NUTRIENTS, kcal: 2400, protein: 140 } })];
const strings = (o) => (typeof o === "string" ? [o] : Object.values(o).flatMap(strings));
const ALL_STRINGS = strings(todayBriefStrings).join(" \n ");

// Every kind of day the brief can meet, for the rules that must hold in all of them.
const MATRIX = (() => {
  const plans = [null, nextUp(), restNext, startsTomorrow, doneNext, nextUp({ when: "Catch up", isToday: false }), nextUp({ when: "Next week", isToday: false })];
  const out = [];
  for (const next of plans)
    for (const hour of [6, 9, 13, 19, 23])
      for (const extra of [{}, { log: full, waterMl: 2500 }, { live: { kind: "gps", title: "Run" } }, { joinedOn: TODAY }, { targets: null }, { sleepLogged: false }, { log: full, waterMl: 2500, sleepLogged: false }, { hideNumbers: true, log: [food()] }, { waterEverLogged: false }, { log: [food({ date: YESTERDAY, meal: "lunch" })] }])
        out.push(input({ plan: next === null ? null : { name: "Starter", next }, now: at(hour), ...extra }));
  return out;
})();

describe("Today brief: states", () => {
  it("a brand-new member with nothing logged gets a first day, with the plan's session first", () => {
    const b = todayBrief(input({ joinedOn: TODAY }));
    expect(b.state).toBe("new");
    expect(b.heading).toBe("Here’s your first day");
    expect(ids(b)).toEqual(["session", "food", "water"]);
  });

  it("a training day before the session: the session, then food, then water", () => {
    const b = todayBrief(input());
    expect(b.state).toBe("before");
    expect(ids(b)).toEqual(["session", "food", "water"]);
    expect(b.items[0].action).toEqual({ kind: "startSession", dayId: "day-a" });
    expect(b.items[0].actionLabel).toBe("Start");
    expect(b.items[0].detail).toBe("Starter. 1 of 3 done this week.");
  });

  it("a session in progress comes first, with Resume, for a workout or a GPS session", () => {
    const b = todayBrief(input({ live: { kind: "workout", title: "Full body A" } }));
    expect(b.state).toBe("inProgress");
    expect(b.items[0]).toMatchObject({ id: "resume", actionLabel: "Resume", action: { kind: "resumeWorkout" } });
    expect(todayBrief(input({ live: { kind: "gps", title: "Run" } })).items[0].action).toEqual({ kind: "resumeGps" });
  });

  it("the plan's session done: food and water, then what comes next, and “refuel” said once", () => {
    const b = todayBrief(input({ plan: { name: "Starter", next: doneNext } }));
    expect(b.state).toBe("trained");
    expect(ids(b)).toEqual(["food", "water", "trained"]);
    expect(b.items[2]).toMatchObject({ line: "Next session: Thursday, Full body B.", detail: "Starter. 2 of 3 done this week.", action: null, actionLabel: null });
    expect(allText(b).match(/refuel/gi)).toHaveLength(1);
  });

  it("a workout that is not the plan's day does not count as the session done, as Next up on main", () => {
    const b = todayBrief(input({ workedOutToday: true }));
    expect(b.state).toBe("before");
    expect(b.items[0].actionLabel).toBe("Start");
  });

  it("a rest day: food and water first, then the rest day with the next session and the week, and no button", () => {
    const b = todayBrief(input({ plan: { name: "Starter", next: restNext } }));
    expect(b.state).toBe("rest");
    expect(ids(b)).toEqual(["food", "water", "rest"]);
    expect(b.items[2]).toMatchObject({ title: "Rest day", line: "Next session: Thursday, Full body B.", detail: "Starter. 1 of 3 done this week.", action: null, actionLabel: null, area: "week" });
    expect(b.items.some((i) => i.action?.kind === "startSession")).toBe(false);
  });

  it("the rest row says “tomorrow” and “next week” in plain words", () => {
    const tomorrow = todayBrief(input({ plan: { name: "S", next: nextUp({ when: "Tomorrow", isToday: false }) } }));
    expect(tomorrow.items.at(-1).line).toBe("Next session: tomorrow, Full body A.");
    const later = todayBrief(input({ plan: { name: "S", next: nextUp({ when: "Next week", isToday: false, sessionsThisWeek: 2 }) } }));
    expect(later.items.at(-1).line).toBe("Next session: next week, Full body A.");
  });

  it("a rest day never asks them to train, even with a missed session to catch up on", () => {
    const b = todayBrief(input({ plan: { name: "Starter", next: nextUp({ when: "Catch up", isToday: false }) } }));
    expect(b.state).toBe("rest");
    expect(b.items.some((i) => i.action?.kind === "startSession")).toBe(false);
    expect(allText(b)).not.toMatch(/\b(train now|catch up|start)\b/i);
    expect(b.items.at(-1).line).toBe("Starter. 1 of 3 done this week.");
  });

  it("a brand-new member whose plan starts tomorrow is told so, with the first session, never “Rest day”", () => {
    const b = todayBrief(input({ joinedOn: TODAY, plan: { name: "Starter", next: startsTomorrow } }));
    expect(b.state).toBe("new");
    expect(ids(b)).toEqual(["food", "water", "starts"]);
    expect(b.items[2]).toMatchObject({ title: "Your plan starts tomorrow", line: "First session: Full body A.", action: null });
    expect(allText(b)).not.toMatch(/rest day/i);
    const later = todayBrief(input({ plan: { name: "Starter", next: startsTomorrow } }));
    expect(later.state).toBe("startsSoon");
    expect(later.line).toBe("No session today. Your plan starts soon.");
    expect(todayBrief(input({ plan: { name: "S", next: { ...startsTomorrow, when: "Next week" } } })).items.at(-1).title).toBe("Your plan starts next week");
  });

  it("a day with no plan offers to get one first", () => {
    const b = todayBrief(input({ plan: null }));
    expect(b.state).toBe("noPlan");
    expect(b.items[0]).toMatchObject({ id: "plan", action: { kind: "openPlan" } });
  });

  it("the plan done: “That’s today’s plan done”, with nothing left to do and no tip", () => {
    const b = todayBrief(input({ log: full, waterMl: 2500, plan: { name: "Starter", next: doneNext }, now: at(15) }));
    expect(b.state).toBe("allDone");
    expect(b.heading).toBe("That’s today’s plan done");
    expect(ids(b)).toEqual(["trained"]);
    expect(b.suggestion).toBeNull();
  });

  it("the plan done with last night's sleep not logged: says how to fill Recovery, at any hour", () => {
    const b = todayBrief(input({ log: full, waterMl: 2500, plan: { name: "Starter", next: doneNext }, now: at(19), sleepLogged: false }));
    expect(b.state).toBe("allDone");
    expect(ids(b)).toEqual(["sleep", "trained"]);
  });

  it("a rest day with food and water done is done too, and still says what comes next", () => {
    const b = todayBrief(input({ log: [food({ nutrients: { ...NUTRIENTS, kcal: 2500, protein: 100 } })], waterMl: 3000, plan: { name: "Starter", next: restNext } }));
    expect(b.state).toBe("allDone");
    expect(b.line).toBe("You ate and drank well on your rest day.");
    expect(ids(b)).toEqual(["rest"]);
  });

  it("is never done while today's session waits", () => {
    const b = todayBrief(input({ log: full, waterMl: 3000 }));
    expect(b.state).toBe("before");
    expect(ids(b)).toEqual(["session"]);
  });

  it("with no targets set, says so in one line with the way to set them", () => {
    for (const targets of [null, { kcal: 0, protein: 0, waterMl: 0 }]) {
      const b = todayBrief(input({ targets }));
      expect(ids(b)).toEqual(["session", "targets"]);
      expect(b.items[1]).toMatchObject({ title: "Set your daily targets", actionLabel: "Set targets", action: { kind: "setTargets" } });
      expect(b.numbers).toBeNull();
    }
  });
});

describe("Today brief: the 4 Cores never disagree with it", () => {
  it("no word says closing all 4 Cores is the end of the day, so “done” can never sit above a hint that says otherwise", () => {
    expect(ALL_STRINGS).not.toMatch(/close all|all 4 (closed|cores closed)|day is done|done for (the|to)day/i);
    expect(CORES_HINT.body).not.toMatch(/done|finish/i);
  });

  it("“done” speaks only for the coach's plan, in every state", () => {
    for (const i of MATRIX) {
      const b = todayBrief(i);
      if (b.state === "allDone") expect(b.heading).toBe("That’s today’s plan done");
      expect(`${b.heading} ${b.line}`).not.toMatch(/day is done|done for today|all 4/i);
    }
  });

  it("a rest day is never told something it cannot do: no training, no Performance, nothing to close", () => {
    for (const i of MATRIX) {
      const b = todayBrief(i);
      if (b.state !== "rest" && b.state !== "startsSoon" && !(b.state === "allDone" && !i.plan?.next?.todayDone)) continue;
      expect(b.items.some((x) => x.action?.kind === "startSession")).toBe(false);
      expect(allText(b)).not.toMatch(/performance|\bclose|train now|start (your|a) session/i);
    }
  });

  it("the hint says what fills each Core", () => {
    expect(CORES_HINT.body).toBe("Food fills Energy, training fills Performance, water fills Hydration and sleep fills Recovery. Fill them through the day.");
  });
});

describe("Today brief: the plan for the day", () => {
  it("is never more than three things, and every row that can be pressed has a label, the sleep row included", () => {
    let sawSleep = false;
    for (const i of MATRIX) {
      const b = todayBrief(i);
      expect(b.items.length).toBeLessThanOrEqual(BRIEF_MAX_ITEMS);
      for (const item of b.items) {
        if (item.id === "sleep") sawSleep = true;
        if (["rest", "trained", "starts"].includes(item.id)) expect(item.action).toBeNull();
        else {
          expect(item.action?.kind).toBeTruthy();
          expect(item.actionLabel?.length ?? 0).toBeGreaterThan(0);
        }
      }
      if (b.suggestion) expect(b.suggestion.actionLabel.length).toBeGreaterThan(0);
    }
    expect(sawSleep).toBe(true);
    const sleep = todayBrief(input({ plan: { name: "S", next: doneNext }, log: full, waterMl: 2500, now: at(8), sleepLogged: false })).items.find((x) => x.id === "sleep");
    expect(sleep).toMatchObject({ actionLabel: "Log sleep", action: { kind: "logSleep" } });
  });

  it("offers the meal that comes next by the clock, moving on once it is logged", () => {
    expect(nextMealSlot(8, () => false)).toBe("breakfast");
    expect(nextMealSlot(13, () => false)).toBe("lunch");
    expect(nextMealSlot(13, (s) => s === "lunch")).toBe("dinner");
    expect(nextMealSlot(16, () => false)).toBe("dinner");
    expect(nextMealSlot(23, () => false)).toBe("snacks");
    const b = todayBrief(input({ log: [food({ meal: "lunch", time: "12:30" })] }));
    expect(b.items.find((i) => i.id === "food")).toMatchObject({ actionLabel: "Log dinner", action: { kind: "logMeal", slot: "dinner" } });
  });

  it("asks about sleep only in the morning, and only when it is not logged", () => {
    const fed = { plan: null, log: full, waterMl: 2500 };
    expect(ids(todayBrief(input({ ...fed, now: at(9), sleepLogged: false })))).toEqual(["plan", "sleep"]);
    expect(ids(todayBrief(input({ ...fed, now: at(15), sleepLogged: false })))).toEqual(["plan"]);
    expect(ids(todayBrief(input({ ...fed, now: at(9), sleepLogged: true })))).toEqual(["plan"]);
  });

  it("keeps the plan's week over the sleep question, which becomes the tip", () => {
    const b = todayBrief(input({ plan: { name: "S", next: restNext }, now: at(9), sleepLogged: false }));
    expect(ids(b)).toEqual(["food", "water", "rest"]);
    expect(b.suggestion).toMatchObject({ id: "sleep", actionLabel: "Log sleep", action: { kind: "logSleep" } });
  });

  it("one-tap water adds one glass", () => {
    const water = todayBrief(input()).items.find((i) => i.id === "water");
    expect(water.action).toEqual({ kind: "addWater", ml: BRIEF_GLASS_ML });
  });

  it("the first glass ever says it starts their streak; after that it only nudges when behind", () => {
    expect(todayBrief(input({ joinedOn: TODAY, waterEverLogged: false })).items.find((i) => i.id === "water").line).toBe("Your first glass starts your streak.");
    expect(todayBrief(input({ waterMl: 0 })).items.find((i) => i.id === "water").line).toBe("Have your first glass now.");
    // Noon expects 5/14 of the day's water: 1000 of 2500 ml is on pace, 400 is behind.
    expect(todayBrief(input({ now: at(12), waterMl: 1000 })).items.find((i) => i.id === "water").line).toBe("Keep sipping through the day.");
    expect(todayBrief(input({ now: at(12), waterMl: 400 })).items.find((i) => i.id === "water").line).toBe("Have another glass now.");
    expect(expectedWaterShare(6)).toBe(0);
    expect(expectedWaterShare(14)).toBe(0.5);
    expect(expectedWaterShare(21)).toBe(1);
  });

  it("says the water as “0.8 L of 2.5 L drunk”, or what to drink before the first glass", () => {
    const f = (ml) => `${ml / 1000} L`;
    expect(todayBrief(input({ waterMl: 800, formatLiquid: f })).items.find((i) => i.id === "water").title).toBe("0.8 L of 2.5 L drunk");
    expect(todayBrief(input({ waterMl: 0, formatLiquid: f })).items.find((i) => i.id === "water").title).toBe("2.5 L of water to drink");
  });
});

describe("Today brief: the same meal as yesterday", () => {
  it("sits inside the food row, so there is one place to log that meal, and is never a separate tip", () => {
    const yesterdayLunch = food({ date: YESTERDAY, meal: "lunch", time: "12:30", name: "Chicken wrap" });
    const b = todayBrief(input({ log: [yesterdayLunch] }));
    const row = b.items.find((i) => i.id === "food");
    expect(row.alt).toMatchObject({ label: "Same lunch as yesterday", action: { kind: "repeatMeal", slot: "lunch" } });
    expect(row.alt.action.entries).toEqual([yesterdayLunch]);
    expect(b.suggestion).toBeNull();
  });

  it("is not offered for snacks or with nothing logged yesterday", () => {
    expect(todayBrief(input()).items.find((i) => i.id === "food").alt).toBeNull();
    expect(todayBrief(input({ now: at(23), log: [food({ date: YESTERDAY, meal: "snacks" })] })).items.find((i) => i.id === "food").alt).toBeNull();
  });
});

describe("Today brief: rules", () => {
  it("says nothing about past days or weeks to a member who joined today", () => {
    // Even with food from yesterday in the log (a clock change, a test account), no “yesterday” offer.
    const log = [food({ date: YESTERDAY, meal: "lunch" })];
    for (const over of [{}, { log }, { plan: { name: "S", next: restNext } }, { plan: { name: "S", next: doneNext } }, { plan: null }]) {
      const b = todayBrief(input({ joinedOn: TODAY, ...over }));
      expect(allText(b)).not.toMatch(/yesterday|last week|this week/i);
      expect(b.items.some((i) => i.alt)).toBe(false);
    }
  });

  it("under 18s never see a session figure over 60 minutes, at 16 and 17; at 18 they see the plan's own", () => {
    expect(UNDER_18_SESSION_CAP_MIN).toBe(YOUTH_MAX_MINUTES);
    const long = { name: "S", next: nextUp({ day: day({ estMinutes: 90 }) }) };
    for (const age of [16, 17]) {
      const youth = todayBrief(input({ age, plan: long }));
      expect(youth.items[0].line).toBe(sessionSummary(day({ estMinutes: 0 })).detail);
      expect(allText(youth)).not.toMatch(/\b(6[1-9]|[7-9]\d|1\d\d) ?min/);
      // Start opens the plan's own session, the same one.
      expect(youth.items[0].action).toEqual({ kind: "startSession", dayId: "day-a" });
    }
    expect(todayBrief(input({ age: 17, plan: { name: "S", next: nextUp({ day: day({ estMinutes: 60 }) }) } })).items[0].line).toContain("60");
    expect(todayBrief(input({ age: 18, plan: long })).items[0].line).toContain("90");
    expect(todayBrief(input({ age: 30, plan: long })).items[0].line).toContain("90");
  });

  it("has no weight-loss, cutting or diet-culture words anywhere, so under 18s never see them", () => {
    expect(ALL_STRINGS).not.toMatch(/deficit|surplus|cut(ting)?\b|lose weight|weight loss|fat loss|burn fat|slim|diet\b|skinny|lean\b/i);
  });

  it("makes no health claims", () => {
    expect(ALL_STRINGS).not.toMatch(/boost|immun|detox|cure|heal|healthier|metabolism|prevent|disease|energy levels|recovery faster|muscle growth/i);
  });

  it("never mentions Plus, prices or upgrading", () => {
    expect(ALL_STRINGS).not.toMatch(/\bplus\b|upgrade|premium|subscri|£|\$|price|trial|unlock/i);
  });

  it("never mentions Strava", () => {
    expect(ALL_STRINGS).not.toMatch(/strava/i);
  });

  it("uses plain words: calories said in full, no jargon", () => {
    expect(ALL_STRINGS).not.toMatch(/\bkcal\b|macros?\b|volume|\bsplit\b|RPE|deload|superset|XP/i);
    expect(todayBrief(input({ log: [food()] })).items[1].title).toBe("2,000 calories left");
  });

  it("before anything is eaten, says the day's target as the target, not as calories left", () => {
    expect(todayBrief(input()).items[1].title).toBe("2,400 calories for today");
    expect(todayBrief(input({ energyUnit: "kj" })).items[1].title).toBe(`${energyValue(2400, "kj").toLocaleString("en-GB")} kJ for today`);
  });

  it("follows the copy rules: no em dashes, typographic apostrophes", () => {
    expect(ALL_STRINGS).not.toMatch(/—|'|"/);
  });

  it("Hide numbers shows no figures", () => {
    const b = todayBrief(input({ hideNumbers: true, log: [food()], waterMl: 500 }));
    for (const i of b.items.filter((x) => x.id !== "session")) expect(`${i.title} ${i.line} ${i.detail ?? ""}`).not.toMatch(/\d/);
    expect(b.items.find((i) => i.id === "food").detail).toBeNull();
  });

  it("shows the protein line with numbers", () => {
    expect(todayBrief(input({ log: [food()] })).items.find((i) => i.id === "food").detail).toBe("Protein: 20 of 140 g");
  });

  it("shows the numbers Fuel shows, read through the same functions", () => {
    const log = [food(), food({ kind: "4core", qty: 2, meal: "snacks", nutrients: { ...NUTRIENTS, kcal: 10 } }), food({ date: YESTERDAY })];
    const b = todayBrief(input({ log, waterMl: 750 }));
    const fuelTotal = fuelDay(log, TODAY).total;
    expect(b.numbers.energyShown).toBe(energyLeft(fuelTotal.kcal, 2400, "kcal").value);
    expect(b.numbers.proteinEaten).toBe(fuelTotal.protein);
    expect(b.numbers.hydrationMl).toBe(750 + canFluidMl(log.filter((e) => e.date === TODAY)));
  });

  it("calories left are never below zero", () => {
    const b = todayBrief(input({ log: [food({ nutrients: { ...NUTRIENTS, kcal: 3000, protein: 10 } })] }));
    expect(b.numbers.kcalLeft).toBe(0);
    expect(b.numbers.energyReached).toBe(true);
    expect(ids(b)).not.toContain("food");
    expect(allText(b)).not.toMatch(/-\d/);
  });
});

describe("Energy left, as Fuel's ring and Today both show it", () => {
  it("converts to kJ before rounding: 2,400 kcal with 1,234.6 eaten is 4,876 kJ left, on Today and on Fuel", () => {
    expect(energyLeft(1234.6, 2400, "kj")).toEqual({ reached: false, value: 4876 });
    // In the app both read fuelDay's total, which is whole calories (1,235 here), so both show 4,874 kJ for this log.
    const log = [food({ nutrients: { ...NUTRIENTS, kcal: 1234.6, protein: 50 } })];
    const fuelRing = energyLeft(fuelDay(log, TODAY).total.kcal, 2400, "kj").value;
    expect(fuelRing).toBe(4874);
    const b = todayBrief(input({ energyUnit: "kj", log }));
    expect(b.items.find((i) => i.id === "food").title).toBe(`${fuelRing.toLocaleString("en-GB")} kJ left`);
    expect(b.numbers.energyShown).toBe(fuelRing);
  });

  it("uses 4.184 kJ a calorie, and kcal as they are", () => {
    expect(KJ_PER_KCAL).toBe(4.184);
    expect(energyLeft(0, 1000, "kj").value).toBe(4184);
    expect(energyLeft(400, 2400, "kcal").value).toBe(2000);
    expect(energyLeft(1234.6, 2400, "kcal").value).toBe(1165);
  });

  it("shows what was eaten once the target is reached, as Fuel's ring", () => {
    expect(energyLeft(2500, 2400, "kcal")).toEqual({ reached: true, value: 2500 });
    expect(energyLeft(2400, 2400, "kcal").reached).toBe(true);
    expect(energyLeft(10, 0, "kcal").reached).toBe(false);
  });
});
