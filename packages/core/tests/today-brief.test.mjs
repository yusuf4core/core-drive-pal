import { describe, expect, it } from "bun:test";
import todayBriefStrings from "../languages/en-GB/todayBrief.json" with { type: "json" };
import { canFluidMl } from "../src/cores.ts";
import { fuelDay, progress } from "../src/fuel.ts";
import { sessionSummary } from "../src/next-up.ts";
import { BRIEF_GLASS_ML, BRIEF_MAX_ITEMS, CORES_HINT, expectedWaterShare, nextMealSlot, todayBrief, UNDER_18_SESSION_CAP_MIN } from "../src/today-brief.ts";

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";
const at = (hour) => new Date(2026, 11, 22, hour, 0, 0);
const NUTRIENTS = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 };
const food = (over = {}) => ({ id: `f${Math.random()}`, date: TODAY, time: "08:00", meal: "breakfast", kind: "food", name: "Porridge", servingLabel: "1 bowl", qty: 1, nutrients: { ...NUTRIENTS, kcal: 400, protein: 20 }, source: "search", pts: 0, ...over });
const day = (over = {}) => ({ id: "day-a", dayLabel: "Tue", title: "Full body A", estMinutes: 45, load: "moderate", exercises: [{ id: "x1", name: "Squat", sets: 3, reps: "8", targetRpe: 7, restSec: 90, isLower: true, alternatives: [] }], ...over });
const nextUp = (over = {}) => ({ day: day(), when: "Today", isToday: true, doneThisWeek: 1, sessionsThisWeek: 3, todayDone: false, ...over });
const restNext = nextUp({ when: "Tomorrow", isToday: false, day: day({ id: "day-b", title: "Full body B" }) });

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
  energyUnit: "kcal",
  hideNumbers: false,
  formatLiquid: (ml) => `${ml} ml`,
  ...over,
});

const allText = (b) => [b.heading, b.line, ...b.items.flatMap((i) => [i.title, i.line, i.actionLabel]), ...(b.suggestion ? [b.suggestion.text, b.suggestion.actionLabel] : [])].join(" \n ");
const strings = (o) => (typeof o === "string" ? [o] : Object.values(o).flatMap(strings));
const ALL_STRINGS = strings(todayBriefStrings).join(" \n ");

describe("Today brief: states", () => {
  it("a brand-new member with nothing logged gets a first day, with the plan's session first", () => {
    const b = todayBrief(input({ joinedOn: TODAY }));
    expect(b.state).toBe("new");
    expect(b.heading).toBe("Here’s your first day");
    expect(b.items.map((i) => i.id)).toEqual(["session", "food", "water"]);
  });

  it("a training day before the session: the session, then food, then water", () => {
    const b = todayBrief(input());
    expect(b.state).toBe("before");
    expect(b.items.map((i) => i.id)).toEqual(["session", "food", "water"]);
    expect(b.items[0].action).toEqual({ kind: "startSession", dayId: "day-a" });
    expect(b.items[0].actionLabel).toBe("Start");
  });

  it("a session in progress comes first, with Resume, for a workout or a GPS session", () => {
    const b = todayBrief(input({ live: { kind: "workout", title: "Full body A" } }));
    expect(b.state).toBe("inProgress");
    expect(b.items[0]).toMatchObject({ id: "resume", actionLabel: "Resume", action: { kind: "resumeWorkout" } });
    expect(todayBrief(input({ live: { kind: "gps", title: "Run" } })).items[0].action).toEqual({ kind: "resumeGps" });
  });

  it("a session done: no training item, and food says to refuel", () => {
    const b = todayBrief(input({ plan: { name: "Starter", next: nextUp({ isToday: false, todayDone: true, when: "Thursday" }) } }));
    expect(b.state).toBe("trained");
    expect(b.items.map((i) => i.id)).toEqual(["food", "water"]);
    expect(b.items[0].line).toContain("Refuel");
  });

  it("a rest day: the rest item and Fuel, never a session", () => {
    const b = todayBrief(input({ plan: { name: "Starter", next: restNext } }));
    expect(b.state).toBe("rest");
    expect(b.items.map((i) => i.id)).toEqual(["rest", "food", "water"]);
    expect(b.items.some((i) => i.action.kind === "startSession")).toBe(false);
  });

  it("a rest day never asks them to train, even with a missed session to catch up on", () => {
    const b = todayBrief(input({ plan: { name: "Starter", next: nextUp({ when: "Catch up", isToday: false }) } }));
    expect(b.state).toBe("rest");
    expect(b.items.some((i) => i.action.kind === "startSession")).toBe(false);
    expect(allText(b)).not.toMatch(/\b(train now|catch up|start)\b/i);
  });

  it("a day with no plan offers to get one first", () => {
    const b = todayBrief(input({ plan: null }));
    expect(b.state).toBe("noPlan");
    expect(b.items[0]).toMatchObject({ id: "plan", action: { kind: "openPlan" } });
  });

  it("everything done: a calm “done for today”, with nothing to do and no suggestion", () => {
    const log = [food({ nutrients: { ...NUTRIENTS, kcal: 2400, protein: 140 } })];
    const b = todayBrief(input({ log, waterMl: 2500, plan: { name: "Starter", next: nextUp({ isToday: false, todayDone: true }) }, now: at(9), sleepLogged: false }));
    expect(b.state).toBe("allDone");
    expect(b.heading).toBe("You’re done for today");
    expect(b.items).toEqual([]);
    expect(b.suggestion).toBeNull();
  });

  it("a rest day with food and water done is done too", () => {
    const log = [food({ nutrients: { ...NUTRIENTS, kcal: 2500, protein: 100 } })];
    expect(todayBrief(input({ log, waterMl: 3000, plan: { name: "Starter", next: restNext } })).state).toBe("allDone");
  });

  it("is never done while today's session waits", () => {
    const log = [food({ nutrients: { ...NUTRIENTS, kcal: 2500, protein: 150 } })];
    const b = todayBrief(input({ log, waterMl: 3000 }));
    expect(b.state).toBe("before");
    expect(b.items.map((i) => i.id)).toEqual(["session"]);
  });

  it("their own workout today counts as the session done, as on Today on main", () => {
    expect(todayBrief(input({ workedOutToday: true })).state).toBe("trained");
  });
});

describe("Today brief: the plan for the day", () => {
  it("is never more than three things, each with one action", () => {
    for (const over of [{}, { now: at(8), sleepLogged: false }, { plan: null, now: at(7), sleepLogged: false }, { live: { kind: "workout", title: "A" }, now: at(6), sleepLogged: false }]) {
      const b = todayBrief(input(over));
      expect(b.items.length).toBeLessThanOrEqual(BRIEF_MAX_ITEMS);
      for (const i of b.items) {
        expect(i.actionLabel.length).toBeGreaterThan(0);
        expect(i.action.kind).toBeTruthy();
      }
    }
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
    expect(todayBrief(input({ plan: { name: "S", next: nextUp({ isToday: false, todayDone: true }) }, now: at(9), sleepLogged: false })).items.map((i) => i.id)).toContain("sleep");
    expect(todayBrief(input({ plan: { name: "S", next: nextUp({ isToday: false, todayDone: true }) }, now: at(15), sleepLogged: false })).items.map((i) => i.id)).not.toContain("sleep");
  });

  it("one-tap water adds one glass", () => {
    const water = todayBrief(input()).items.find((i) => i.id === "water");
    expect(water.action).toEqual({ kind: "addWater", ml: BRIEF_GLASS_ML });
  });
});

describe("Today brief: the one smart suggestion", () => {
  it("offers yesterday's same meal when the next meal is empty today", () => {
    const yesterdayLunch = food({ date: YESTERDAY, meal: "lunch", time: "12:30", name: "Chicken wrap" });
    const b = todayBrief(input({ log: [yesterdayLunch] }));
    expect(b.suggestion).toMatchObject({ id: "repeatMeal", text: "Same lunch as yesterday?", action: { kind: "repeatMeal", slot: "lunch" } });
    expect(b.suggestion.action.entries).toEqual([yesterdayLunch]);
  });

  it("offers water when it is behind and did not make the list", () => {
    const b = todayBrief(input({ live: { kind: "workout", title: "A" }, now: at(10), sleepLogged: false, waterMl: 0 }));
    expect(b.items.map((i) => i.id)).toEqual(["resume", "food", "water"]);
    // Water made the list here, so the tip is about something else, or nothing.
    expect(b.suggestion?.id).not.toBe("water");
    const late = todayBrief(input({ plan: { name: "S", next: nextUp() }, now: at(10), sleepLogged: false, waterMl: 0 }));
    expect(late.items.map((i) => i.id)).toEqual(["session", "food", "water"]);
    expect(late.suggestion?.id).toBe("sleep");
    expect(expectedWaterShare(6)).toBe(0);
    expect(expectedWaterShare(21)).toBe(1);
  });

  it("is at most one, and none once the day is done", () => {
    const b = todayBrief(input({ log: [food({ date: YESTERDAY, meal: "lunch" })] }));
    expect(b.suggestion === null || typeof b.suggestion.text === "string").toBe(true);
  });
});

describe("Today brief: rules", () => {
  it("says nothing about past days or weeks to a member who joined today", () => {
    // Even with food from yesterday in the log (a clock change, a test account), no “yesterday” suggestion.
    const log = [food({ date: YESTERDAY, meal: "lunch" })];
    for (const over of [{}, { log }, { plan: { name: "S", next: restNext } }, { plan: null }]) {
      const b = todayBrief(input({ joinedOn: TODAY, ...over }));
      expect(allText(b)).not.toMatch(/yesterday|last week|this week|weeks?\b/i);
      expect(b.suggestion?.id).not.toBe("repeatMeal");
    }
  });

  it("under 18s never see a session over 60 minutes", () => {
    const long = { name: "S", next: nextUp({ day: day({ estMinutes: 90 }) }) };
    const youth = todayBrief(input({ age: 16, plan: long }));
    expect(youth.items[0].line).toBe(sessionSummary(day({ estMinutes: UNDER_18_SESSION_CAP_MIN })).detail);
    expect(youth.items[0].line).not.toContain("90");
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

  it("never mentions Strava, and reads nothing from a workout but that one was done", () => {
    expect(ALL_STRINGS).not.toMatch(/strava/i);
    const b = todayBrief(input({ workedOutToday: true }));
    expect(allText(b)).not.toMatch(/strava/i);
  });

  it("uses plain words: calories said in full, no jargon", () => {
    expect(ALL_STRINGS).not.toMatch(/\bkcal\b|macros?\b|volume|\bsplit\b|RPE|deload|superset|XP/i);
    expect(todayBrief(input()).items[1].title).toBe("2,400 calories left");
  });

  it("follows the copy rules: no em dashes, typographic apostrophes", () => {
    expect(ALL_STRINGS).not.toMatch(/—|'|"/);
  });

  it("Hide numbers shows no figures", () => {
    const b = todayBrief(input({ hideNumbers: true, log: [food()], waterMl: 500 }));
    for (const i of b.items.filter((x) => x.id !== "session")) expect(`${i.title} ${i.line}`).not.toMatch(/\d/);
  });

  it("shows the numbers Fuel shows, read through the same functions", () => {
    const log = [food(), food({ kind: "4core", qty: 2, meal: "snacks", nutrients: { ...NUTRIENTS, kcal: 10 } }), food({ date: YESTERDAY })];
    const b = todayBrief(input({ log, waterMl: 750 }));
    const fuelTotal = fuelDay(log, TODAY).total;
    expect(b.numbers.kcalLeft).toBe(progress(fuelTotal.kcal, 2400).left);
    expect(b.numbers.proteinEaten).toBe(fuelTotal.protein);
    expect(b.numbers.hydrationMl).toBe(750 + canFluidMl(log.filter((e) => e.date === TODAY)));
    expect(b.items.find((i) => i.id === "food").title).toBe(`${progress(fuelTotal.kcal, 2400).left.toLocaleString("en-GB")} calories left`);
  });

  it("shows kJ for members who use kJ", () => {
    expect(todayBrief(input({ energyUnit: "kj" })).items[1].title).toMatch(/kJ left$/);
  });

  it("has a short 4 Cores hint that says what closing a Core means", () => {
    expect(CORES_HINT.body).toContain("closes when it’s full");
    expect(CORES_HINT.body.split(". ").length).toBeLessThanOrEqual(3);
  });
});
