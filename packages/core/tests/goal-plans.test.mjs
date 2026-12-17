import { describe, expect, it } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { exerciseById, EXERCISES } from "../src/exercises.ts";
import { adjustmentText, addDays, eventDateError, eventIn, layOutWeeks, mondayOf, phaseBlocks, phaseLine, planWeeks, splitPhases, weekMissed } from "../src/goal-phases.ts";
import { benchmarkIds, cleanConfig, daysRange, defaultKit, EVENT_GOALS, EVENT_GOAL_INFO, goalPlanId, goalPlanState, goalPlanRules, goalWeek, KIT, KIT_FOR, readGoalConfig, sessionCap, sessionWeekdays, stationSwaps, STATIONS, weekRecords } from "../src/goal-plans.ts";
import { generateTrainingPlan, DEFAULT_PLAN_PREFS } from "../src/training-plan.ts";

const START = "2026-12-14"; // a Monday
const prefs = { experience: "intermediate", equipment: "gym", minutes: 75, injuries: [] };
const config = (over = {}) => ({ goal: "hybrid-race", eventDate: "2027-02-27", startDate: START, days: 4, kit: [...KIT], ownDays: [], preferences: prefs, age: 30, ...over });
const FULL = { planned: 4, done: 4 };
const NONE = { planned: 4, done: 0 };
const phases = (weeks) => weeks.map((w) => w.phase).join(" ");
const week = (over = {}) => ({ week: 1, monday: START, phase: "build", step: 0, light: false, missedBefore: 0, volume: 1, missed: false, ...over });
const ids = (p) => p.days.map((d) => d.id);

describe("event dates", () => {
  it("needs a real date, 2 weeks to a year away", () => {
    expect(eventDateError("2026-02-30", START)).toBe("Enter a full date.");
    expect(eventDateError("soon", START)).toBe("Enter a full date.");
    expect(eventDateError(addDays(START, 13), START)).toContain("2 weeks");
    expect(eventDateError(addDays(START, 14), START)).toBeNull();
    expect(eventDateError(addDays(START, 364), START)).toBeNull();
    expect(eventDateError(addDays(START, 365), START)).toContain("within a year");
  });
  it("counts calendar weeks, whatever the weekdays", () => {
    expect(planWeeks(START, "2027-02-27")).toBe(11);
    expect(planWeeks("2026-12-20", "2027-02-22")).toBe(11);
    expect(planWeeks(START, START)).toBe(1);
    expect(mondayOf("2026-12-20")).toBe(START);
    expect(mondayOf(START)).toBe(START);
  });
});

describe("phase split", () => {
  it("adds up for every length, always with a taper", () => {
    for (let n = 1; n <= 53; n++) {
      const s = splitPhases(n);
      expect(s.base + s.build + s.peak + s.taper).toBe(n);
      expect(s.taper).toBeGreaterThanOrEqual(1);
      expect(Math.min(s.base, s.build, s.peak)).toBeGreaterThanOrEqual(0);
      expect(s.build).toBeLessThanOrEqual(8);
      if (n >= 4) expect(Math.min(s.base, s.build, s.peak)).toBeGreaterThanOrEqual(1);
    }
  });
  it("is what we say for common lengths", () => {
    expect(splitPhases(3)).toEqual({ base: 0, build: 1, peak: 1, taper: 1 });
    expect(splitPhases(6)).toEqual({ base: 2, build: 2, peak: 1, taper: 1 });
    expect(splitPhases(11)).toEqual({ base: 3, build: 4, peak: 2, taper: 2 });
    expect(splitPhases(26)).toEqual({ base: 13, build: 8, peak: 3, taper: 2 });
  });
  it("runs base, build, peak, taper, with the event in the last week", () => {
    const w = layOutWeeks(START, "2027-02-27");
    expect(phases(w)).toBe("base base base build build build build peak peak taper taper");
    expect(w.at(-1).monday).toBe("2027-02-22");
    expect(phaseBlocks(w, "2027-02-27").at(-1)).toEqual({ phase: "taper", weeks: 2, left: 2, from: "2027-02-15", to: "2027-02-27" });
  });
  it("lightens the week after 3 full ones, and cuts the taper", () => {
    const w = layOutWeeks(START, "2027-02-27");
    expect(w.filter((x) => x.light).map((x) => x.week)).toEqual([4]);
    expect(w[3].volume).toBe(0.65);
    expect(w.slice(-2).map((x) => x.volume)).toEqual([0.7, 0.5]);
  });
  it("says the phase and weeks to go", () => {
    expect(phaseLine("build", 6)).toBe("Build, 6 weeks to go");
    expect(phaseLine("taper", 2)).toBe("Taper, 2 weeks to go");
    expect(phaseLine("taper", 1)).toBe("Taper, event week");
  });
});

describe("missed weeks", () => {
  const event = "2027-02-27";
  it("is missed below half the sessions", () => {
    expect(weekMissed({ planned: 4, done: 1 })).toBe(true);
    expect(weekMissed({ planned: 4, done: 2 })).toBe(false);
    expect(weekMissed({ planned: 3, done: 1 })).toBe(true);
    expect(weekMissed({ planned: 0, done: 0 })).toBe(false);
  });
  it("repeats the phase week and takes the lost one off the longest phase ahead", () => {
    const w = layOutWeeks(START, event, [FULL, NONE]);
    expect(phases(w)).toBe("base base base base build build build peak peak taper taper");
    expect(w[2]).toMatchObject({ phase: "base", step: 1, missedBefore: 1, volume: 0.85 });
    // What was done: 3 base, 3 build, 2 peak.
    expect(w.filter((x) => x.phase === "base" && !x.missed).length).toBe(3);
  });
  it("never moves the taper, however many are missed", () => {
    for (let missed = 0; missed <= 9; missed++) {
      const w = layOutWeeks(START, event, Array(missed).fill(NONE));
      expect(w.slice(-2).map((x) => x.phase)).toEqual(["taper", "taper"]);
      expect(w.slice(0, -2).some((x) => x.phase === "taper")).toBe(false);
      expect(w.length).toBe(11);
    }
  });
  it("keeps a week of build and of peak for as long as there is room", () => {
    const w = layOutWeeks(START, event, Array(7).fill(NONE));
    expect(phases(w.slice(7))).toBe("build peak taper taper");
  });
  it("eases back in more after two weeks off", () => {
    const w = layOutWeeks(START, event, [FULL, NONE, NONE]);
    expect(w[3]).toMatchObject({ missedBefore: 2, volume: 0.7, light: false });
  });
  it("goes back to normal the week after", () => {
    const w = layOutWeeks(START, event, [FULL, NONE, FULL]);
    expect(w[3]).toMatchObject({ missedBefore: 0, volume: 1, light: false });
  });
  it("does not add a planned lighter week straight after a missed one", () => {
    const w = layOutWeeks(START, event, [FULL, FULL, NONE, FULL]);
    expect(w.filter((x) => x.light).map((x) => x.week)).toEqual([7]);
  });
  it("never goes backwards through the phases", () => {
    const order = ["base", "build", "peak", "taper"];
    for (let mask = 0; mask < 512; mask++) {
      const past = Array.from({ length: 9 }, (_, i) => (mask & (1 << i) ? NONE : FULL));
      const w = layOutWeeks(START, event, past);
      for (let i = 1; i < w.length; i++) expect(order.indexOf(w[i].phase)).toBeGreaterThanOrEqual(order.indexOf(w[i - 1].phase));
    }
  });
  it("explains the change, and stays quiet when there is none", () => {
    const w = layOutWeeks(START, event, [FULL, NONE]);
    expect(adjustmentText(w, w[2], event)).toBe("You missed most of last week. This one picks up where you left off, a little lighter. Base is now 4 weeks, not 3. Build is now 3 weeks, not 4. Your taper still starts 15 Feb.");
    expect(adjustmentText(w, w[0], event)).toBeNull();
    const two = layOutWeeks(START, event, [NONE, NONE]);
    expect(adjustmentText(two, two[2], event)).toContain("You missed 2 weeks.");
    const late = layOutWeeks(START, event, [...Array(8).fill(FULL), NONE]);
    expect(adjustmentText(late, late[9], event)).toContain("Arrive fresh");
  });
});

describe("plan state", () => {
  const c = config();
  const id = goalPlanId(c);
  const log = (...dates) => dates.map((date) => ({ programmeId: id, date }));
  it("starts in base with all the weeks ahead", () => {
    const s = goalPlanState(c, [], START);
    expect(s.line).toBe("Base, 11 weeks to go");
    expect(s.adjustment).toBeNull();
    expect(s.programme.days).toHaveLength(4);
  });
  it("moves on when weeks are trained", () => {
    const dates = [0, 1, 2, 3].flatMap((w) => [0, 1, 3, 5].map((d) => addDays(START, w * 7 + d)));
    const s = goalPlanState(c, log(...dates), addDays(START, 28));
    expect(s.line).toBe("Build, 7 weeks to go");
    expect(s.week.step).toBe(1);
  });
  it("adjusts after a missed week, counting only this plan’s workouts", () => {
    const first = log(...[0, 1, 3].map((d) => addDays(START, d)));
    const other = [8, 9, 10].map((d) => ({ programmeId: "tailored-upper-lower", date: addDays(START, d) }));
    const s = goalPlanState(c, [...first, ...other], addDays(START, 14));
    expect(s.week.missedBefore).toBe(1);
    expect(s.adjustment).toContain("missed");
    expect(goalPlanState(c, first, addDays(START, 7)).stamp).not.toBe(s.stamp);
  });
  it("keeps the same stamp all week", () => {
    const a = goalPlanState(c, log(START), START).stamp;
    expect(goalPlanState(c, log(START, addDays(START, 2)), addDays(START, 6)).stamp).toBe(a);
  });
  it("never counts a first week with one day left as missed", () => {
    const late = config({ startDate: "2026-12-18" }); // Friday: only Saturday is left
    expect(weekRecords(late, [], "2026-12-21")).toEqual([{ planned: 0, done: 0 }]);
    expect(goalPlanState(late, [], "2026-12-21").adjustment).toBeNull();
  });
  it("counts extra own sessions towards the week", () => {
    const box = config({ goal: "boxing-camp", days: 2, ownDays: [2, 4] });
    const done = [1, 3].map((d) => ({ programmeId: goalPlanId(box), date: addDays(START, d) }));
    expect(weekRecords(box, done, addDays(START, 7))).toEqual([{ planned: 4, done: 2 }]);
  });
  it("finishes after the event", () => {
    const s = goalPlanState(c, [], "2027-03-01");
    expect(s.finished).toBe(true);
    expect(s.line).toBe("Event done");
    expect(s.adjustment).toBeNull();
    expect(goalPlanState(c, [], "2027-02-27").finished).toBe(false);
  });
  it("the bar adds up to the plan, and weeks to go are the weeks left in it, on every day of every plan", () => {
    const sum = (blocks, key) => blocks.reduce((n, b) => n + b[key], 0);
    const holds = (cfg, workouts, today) => {
      const s = goalPlanState(cfg, workouts, today);
      const at = `${cfg.startDate} to ${cfg.eventDate}, on ${today}`;
      expect([at, sum(s.blocks, "weeks"), sum(s.blocks, "left")]).toEqual([at, s.totalWeeks, s.weeksToGo]);
      expect(s.totalWeeks).toBe(planWeeks(cfg.startDate, cfg.eventDate));
      expect(new Set(s.blocks.map((b) => b.phase)).size).toBe(s.blocks.length);
      if (s.finished) expect([s.line, s.weeksToGo]).toEqual(["Event done", 0]);
      else expect(s.line).toContain(s.weeksToGo === 1 ? "event week" : `${s.weeksToGo} weeks to go`);
      return s;
    };
    for (const goal of EVENT_GOALS)
      for (const startDate of [START, "2026-12-16", "2026-12-20"])
        for (const length of [14, 20, 41, 70, 112, 364]) {
          const cfg = config({ goal, startDate, eventDate: addDays(startDate, length) });
          const gid = goalPlanId(cfg);
          // Backdated: today runs from the day it began to past the event. Nothing done, all done, and every third week missed.
          for (let d = 0; d <= length + 3; d += 3) {
            const today = addDays(startDate, d);
            const trained = (skip) => Array.from({ length: d }, (_, i) => i).filter((i) => !skip(Math.floor(i / 7))).map((i) => ({ programmeId: gid, date: addDays(startDate, i) }));
            for (const skip of [() => true, () => false, (w) => w % 3 === 1]) holds(cfg, trained(skip), today);
          }
        }
  }, 30_000); // Every day of every plan: slow by design.
  it("a plan begun weeks ago counts down from its own start", () => {
    const s = goalPlanState(config({ startDate: "2026-11-23" }), [], START);
    expect([s.totalWeeks, s.week.week, s.weeksToGo, s.line]).toEqual([14, 4, 11, "Base, 11 weeks to go"]);
    expect(s.blocks.map((b) => [b.phase, b.weeks, b.left])).toEqual(s.blocks.map((b) => [b.phase, b.weeks, b.phase === "base" ? b.weeks - 3 : b.weeks]));
  });
  it("a missed week moves weeks between phases without changing the total", () => {
    const before = goalPlanState(c, [], START).blocks.map((b) => [b.phase, b.weeks]);
    const s = goalPlanState(c, log(...[0, 1, 3].map((d) => addDays(START, d))), addDays(START, 14));
    expect(before).toEqual([["base", 3], ["build", 4], ["peak", 2], ["taper", 2]]);
    expect(s.blocks.map((b) => [b.phase, b.weeks, b.left])).toEqual([["base", 4, 2], ["build", 3, 3], ["peak", 2, 2], ["taper", 2, 2]]);
    expect(s.line).toBe("Base, 9 weeks to go");
    expect(s.adjustment).toContain("Base is now 4 weeks, not 3. Build is now 3 weeks, not 4.");
  });
  it("picking 10 weeks makes a 10 week plan, whatever day it is", () => {
    for (let d = 0; d < 7; d++)
      for (const n of [8, 10, 12, 16]) {
        const today = addDays(START, d);
        const date = eventIn(n, today);
        expect(eventDateError(date, today)).toBeNull();
        expect(goalPlanState(config({ startDate: today, eventDate: date }), [], today).weeksToGo).toBe(n);
      }
  });
  it("stops the sessions two days before the event", () => {
    const s = goalPlanState(c, [], "2027-02-23");
    expect(s.line).toBe("Taper, event week");
    expect(s.programme.days.map((d) => d.dayLabel)).toEqual(["Mon", "Tue", "Thu"]);
    expect(goalPlanState(config({ eventDate: "2027-02-23" }), [], "2027-02-22").programme.days).toEqual([]);
  });
});

describe("every plan", () => {
  const each = (fn) => {
    for (const goal of EVENT_GOALS)
      for (const days of [2, 3, 4, 5, 6])
        for (const phase of ["base", "build", "peak", "taper"])
          for (const equipment of ["gym", "dumbbells", "bodyweight"])
            for (const [experience, age] of [["beginner", 30], ["advanced", 30], ["intermediate", 16]])
              for (const n of [1, 2, 3, 4]) {
                const c = cleanConfig(config({ goal, days, kit: defaultKit(goal, equipment), preferences: { ...prefs, equipment, experience }, age }));
                fn(goalWeek(c, week({ phase, week: n, step: n - 1 })), c, phase);
              }
  };
  it("gives the days asked for, on different weekdays, with real exercises", () => {
    each((p, c) => {
      expect(p.days).toHaveLength(c.days);
      expect(new Set(p.days.map((d) => d.dayLabel)).size).toBe(c.days);
      expect(new Set(ids(p)).size).toBe(c.days);
      for (const d of p.days) {
        expect(d.exercises.length).toBeGreaterThan(0);
        for (const e of d.exercises) {
          expect(exerciseById(e.id)).toBeDefined();
          expect(e.sets).toBeGreaterThanOrEqual(1);
          expect(e.sets).toBeLessThanOrEqual(10);
          expect(e.targetRpe).toBeGreaterThanOrEqual(1);
          expect(e.restSec).toBeLessThanOrEqual(600);
          expect(e.reps).not.toMatch(/NaN|undefined/);
        }
      }
    });
  }, 30_000); // Every plan and choice: slow by design.
  it("stays inside the session limit", () => {
    each((p, c) => {
      for (const d of p.days) expect({ day: d.id, over: d.estMinutes > sessionCap(c) }).toEqual({ day: d.id, over: false });
    });
  });
  it("keeps under 18s to 60 minutes and 2 reps in reserve, with no advanced lifts", () => {
    each((p, c) => {
      if (c.age >= 18) return;
      for (const d of p.days) {
        expect(d.estMinutes).toBeLessThanOrEqual(60);
        for (const e of d.exercises) {
          expect(e.targetRpe).toBeLessThanOrEqual(8);
          expect(exerciseById(e.id).difficulty).not.toBe("advanced");
        }
      }
    });
  });
  it("never needs kit the member does not have", () => {
    each((p, c) => {
      const kitOf = { "sled-push-distance": "sled", "sled-pull-distance": "sled", "row-distance": "rower", "row-calories": "rower", "ski-distance": "ski-erg", "bike-calories": "air-bike", "sandbag-lunge": "sandbag", "wall-ball": "wall-ball", "box-jump-over": "box", "bench-row-10": "rower", "bench-bike-5": "air-bike", "med-ball-slam": "med-ball", "med-ball-rotation": "med-ball", "farmers-carry-distance": "weights" };
      for (const d of p.days)
        for (const e of d.exercises) {
          const need = kitOf[e.id];
          if (need) expect({ id: e.id, has: c.kit.includes(need) }).toEqual({ id: e.id, has: true });
          if (c.preferences.equipment !== "gym") expect(["barbell", "machine", "cable"].includes(exerciseById(e.id).equipment) && !need).toBe(false);
        }
    });
  });
  it("works around an injury", () => {
    for (const goal of EVENT_GOALS)
      for (const injury of ["knee", "shoulder", "lower-back"])
        for (const phase of ["base", "build", "peak", "taper"]) {
          const p = goalWeek(config({ goal, preferences: { ...prefs, injuries: [injury] } }), week({ phase }));
          expect(p.days.length).toBeGreaterThan(1);
          for (const e of p.days.flatMap((d) => d.exercises)) {
            const ex = exerciseById(e.id);
            if (injury === "knee") expect(["squat", "lunge"]).not.toContain(ex.movementPattern);
            if (injury === "lower-back") expect(ex.name).not.toMatch(/deadlift|clean/i);
          }
        }
  });
  it("cuts the taper well below build", () => {
    for (const goal of EVENT_GOALS) {
      const sets = (phase, volume) => goalWeek(config({ goal }), week({ phase, volume })).days.flatMap((d) => d.exercises).filter((e) => !e.id.startsWith("sport-")).reduce((n, e) => n + e.sets, 0);
      expect(sets("taper", 0.5)).toBeLessThan(sets("build", 1) * 0.75);
    }
  });
});

describe("hybrid race", () => {
  it("runs between stations, and reaches every station over the weeks", () => {
    const seen = new Set();
    for (let n = 1; n <= 8; n++) {
      const d = goalWeek(config(), week({ week: n })).days.find((x) => x.id === "run-stations");
      d.exercises.forEach((e, i) => expect(e.id === "run-distance").toBe(i % 2 === 0));
      d.exercises.filter((_, i) => i % 2).forEach((e) => seen.add(e.id));
    }
    expect([...seen].sort()).toEqual(STATIONS.map((s) => s.options[0].ex).sort());
  });
  it("swaps the sled for what the gym has", () => {
    const noSled = config({ kit: KIT_FOR["hybrid-race"].filter((k) => k !== "sled") });
    expect(stationSwaps(config())).toEqual([]);
    expect(stationSwaps(noSled)).toEqual([{ station: "Sled push", swap: "45-degree leg press" }, { station: "Sled pull", swap: "Seated cable row" }]);
    for (let n = 1; n <= 8; n++) expect(goalWeek(noSled, week({ week: n })).days.flatMap((d) => d.exercises).some((e) => e.id.startsWith("sled"))).toBe(false);
  });
  it("trains with nothing but a body and a road", () => {
    const bare = config({ kit: [], preferences: { ...prefs, equipment: "bodyweight" } });
    expect(stationSwaps(bare).every((s) => s.swap)).toBe(true);
    for (const d of goalWeek(bare, week()).days) for (const e of d.exercises) expect(["bodyweight", "other"]).toContain(exerciseById(e.id).equipment);
  });
  it("runs further as the race gets closer", () => {
    const metres = (phase) => Number(goalWeek(config(), week({ phase })).days.find((d) => d.id === "run-stations").exercises[0].reps);
    expect(metres("base")).toBeLessThan(metres("build"));
    expect(metres("build")).toBeLessThan(metres("peak"));
    expect(metres("taper")).toBeLessThan(metres("peak"));
  });
  it("keeps strength and running in 3 days", () => {
    const p = goalWeek(config({ days: 3 }), week());
    expect(ids(p)).toEqual(["strength-a", "intervals", "run-stations"]);
  });
});

describe("functional fitness", () => {
  it("repeats each benchmark every 4 weeks", () => {
    const c = config({ goal: "functional-fitness" });
    expect(benchmarkIds(c, 1)).toEqual(["bench-rounds-12", "bench-row-10"]);
    expect(benchmarkIds(c, 2)).toEqual([]);
    expect(benchmarkIds(c, 3)).toEqual(["bench-thruster-8", "bench-bike-5"]);
    expect(benchmarkIds(c, 5)).toEqual(benchmarkIds(c, 1));
  });
  it("leaves the benchmarks out of light, returning and taper weeks", () => {
    const has = (w) => goalWeek(config({ goal: "functional-fitness" }), week(w)).days.some((d) => d.exercises.some((e) => e.id.startsWith("bench-") && e.id !== "bench-press"));
    expect(has({})).toBe(true);
    expect(has({ light: true })).toBe(false);
    expect(has({ missedBefore: 1 })).toBe(false);
    expect(has({ phase: "taper" })).toBe(false);
  });
  it("has strength, gymnastics and conditioning", () => {
    expect(ids(goalWeek(config({ goal: "functional-fitness" }), week({ week: 2 }))).sort()).toEqual(["conditioning", "gymnastics", "strength-a", "strength-b"]);
  });
});

describe("boxing fight camp", () => {
  const box = (over = {}) => config({ goal: "boxing-camp", days: 3, ownDays: [2, 4], ...over });
  it("fits around the member’s own sessions", () => {
    const p = goalWeek(box(), week());
    expect(p.days.filter((d) => d.id.startsWith("own-")).map((d) => d.dayLabel)).toEqual(["Tue", "Thu"]);
    expect(p.days).toHaveLength(5);
    expect(new Set(p.days.map((d) => d.dayLabel)).size).toBe(5);
    expect(p.daysPerWeek).toBe(5);
  });
  it("always leaves a rest day", () => {
    expect(daysRange("boxing-camp", 4)).toEqual([2, 2]);
    expect(cleanConfig(box({ days: 4, ownDays: [1, 2, 3, 4] })).days).toBe(2);
    expect(cleanConfig(config({ ownDays: [2] })).ownDays).toEqual([]);
  });
  it("has power, rounds, strength and road work", () => {
    expect(ids(goalWeek(box({ days: 4, ownDays: [] }), week())).sort()).toEqual(["power", "road-work", "rounds", "strength-a"]);
  });
  it("gives no technique coaching and no bodyweight advice", () => {
    const words = /weight cut|cut(ting)? weight|make weight|making weight|weigh.?in|dehydrat|sauna|jab|uppercut|left hook|right hook|slip and|footwork|head movement|spar(ring)?\b|guard up|calorie deficit/i;
    const strings = [JSON.stringify(EVENT_GOAL_INFO["boxing-camp"]), ...goalPlanRules(box())];
    for (const phase of ["base", "build", "peak", "taper"]) {
      const p = goalWeek(box({ days: 4, ownDays: [2] }), week({ phase }));
      strings.push(JSON.stringify(p));
      for (const e of p.days.flatMap((d) => d.exercises)) strings.push(JSON.stringify(exerciseById(e.id)));
    }
    for (const s of strings) expect(s).not.toMatch(words);
  });
});

describe("names, days and saved configs", () => {
  it("uses generic names, never a brand, in core and the app", () => {
    const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
    const root = new URL("../../../", import.meta.url).pathname;
    for (const f of [...files(`${root}packages/core/src`), ...files(`${root}apps/mobile/src`)]) expect({ f, hit: /hyrox|crossfit/i.test(readFileSync(f, "utf8")) }).toEqual({ f, hit: false });
  });
  it("spreads sessions, and moves them off the member’s own days", () => {
    expect(sessionWeekdays(3)).toEqual([1, 3, 6]);
    expect(sessionWeekdays(2, [1, 4])).toEqual([2, 5]);
    expect(sessionWeekdays(3, [2, 4])).not.toContain(2);
    for (let n = 1; n <= 4; n++) expect(new Set(sessionWeekdays(n, [1, 4])).size).toBe(n);
  });
  it("reads a saved config back, and refuses anything else", () => {
    const c = cleanConfig(config());
    expect(readGoalConfig(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(readGoalConfig(null)).toBeNull();
    expect(readGoalConfig({ goal: "marathon", eventDate: "2027-01-01", startDate: START, days: 3 })).toBeNull();
    expect(readGoalConfig({ goal: "hybrid-race", eventDate: "2027-01-01", startDate: START, days: 99 }).days).toBe(6);
  });
  it("keeps the id for the same goal and date, so logged work still counts", () => {
    expect(goalPlanId(config({ days: 3 }))).toBe(goalPlanId(config({ days: 5 })));
    expect(goalPlanId(config())).not.toBe(goalPlanId(config({ eventDate: "2027-03-06" })));
  });
  it("never puts event exercises in the recommended plan", () => {
    const plan = generateTrainingPlan({ days: 4, goal: "perform", age: 30, preferences: { ...DEFAULT_PLAN_PREFS, experience: "advanced" } });
    for (const e of plan.days.flatMap((d) => d.exercises)) expect(exerciseById(e.id).event).toBeUndefined();
    expect(EXERCISES.filter((e) => e.event).length).toBeGreaterThan(30);
  });
});
