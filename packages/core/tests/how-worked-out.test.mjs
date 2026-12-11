import { describe, expect, it } from "bun:test";
import { CAN_FLUID_ML } from "../src/cores.ts";
import { liveCores } from "../src/fuel.ts";
import { FREEZE_EVERY_DAYS, LEAGUE_TIERS, levelFromXp, rankedLeague, XP_RULES } from "../src/game.ts";
import { replayGame } from "../src/game-replay.ts";
import { computeTargets, JAKE_PROFILE } from "../src/goals.ts";
import { HOW_TOPICS, howWorkedOut } from "../src/how-worked-out.ts";
import { standardFor, STANDARD_LIFTS } from "../src/strength-standards.ts";
import { workoutCredit } from "../src/workout-credit.ts";

const me = { targets: computeTargets(JAKE_PROFILE, 32, true), xp: 640, strength: { sex: "male", age: 32, bodyweightKg: 84 } };
const all = (t, m = me) => { const s = howWorkedOut(t, m); return [s.about, ...s.lines, ...s.tables.flatMap((x) => [x.title ?? "", ...(x.head ?? []), ...x.rows.flat()]), ...s.notes].join("\n"); };
const rows = (t) => howWorkedOut(t, me).tables.flatMap((x) => x.rows);

const DATE = "2026-12-14";
const at = (time, date = DATE) => Date.parse(`${date}T${time}:00`);
const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [], nowMs: at("21:00") };
const meal = (o = {}) => ({ id: "f", date: DATE, meal: "lunch", kind: "food", protein: 10, qty: 1, recordedAt: at("12:00"), ...o });

describe("how this is worked out", () => {
  it("is short, with a table or a number in every sheet, and works before anything has loaded", () => {
    for (const topic of HOW_TOPICS) {
      const s = howWorkedOut(topic, me);
      expect([topic, s.lines.length >= 1 && s.lines.length <= 3]).toEqual([topic, true]);
      expect(s.tables.length).toBeGreaterThan(0);
      for (const table of s.tables) for (const r of table.rows) expect(r.length).toBe(table.head?.length ?? table.rows[0].length);
      const bare = all(topic, {});
      for (const text of [all(topic), bare]) expect(/undefined|NaN|null|—/.test(text)).toBe(false);
    }
  });

  it("the cores say what the cores do", () => {
    const day = (o) => liveCores({ profile: JAKE_PROFILE, age: 32, entries: [], waterMl: 0, trainingDay: true, workoutLoggedToday: false, ...o });
    expect(rows("energy")).toEqual([["Calories", `${me.targets.kcal.toLocaleString("en-GB")} kcal`], ["Protein", `${me.targets.protein} g`]]);
    expect(all("hydration")).toContain(`${CAN_FLUID_ML} ml`);
    const can = { kind: "4core", qty: 1, nutrients: {} };
    expect(day({ waterMl: me.targets.waterMl - CAN_FLUID_ML, entries: [can] }).hydration).toBe(100);
    expect(day({ waterMl: me.targets.waterMl - CAN_FLUID_ML - 1, entries: [can] }).hydration).toBeLessThan(100);
    for (const [planned, closes] of howWorkedOut("performance").tables[0].rows) {
      const n = parseInt(closes);
      expect([workoutCredit(parseInt(planned), n).closes, workoutCredit(parseInt(planned), n - 1).closes]).toEqual([true, false]);
    }
    const recovery = (quality, hours = 8) => day({ sleep: { hours, quality } }).recovery === 100;
    expect([1, 2, 3, 4, 5, null].map((q) => recovery(q))).toEqual(rows("recovery").map(([, readiness]) => Number(readiness) >= 60));
    expect(recovery(5, 7.9)).toBe(false);
  });

  it("the XP table is what a day really earns", () => {
    const text = all("xp");
    expect(text).toContain("You have 640 XP. Level 5 starts at 1,000.");
    const foods = ["breakfast", "lunch", "dinner", "snacks", "snacks"].map((slot, i) => meal({ id: `f${i}`, meal: slot, protein: 60, recordedAt: at(`1${i}:00`) }));
    const snap = replayGame({ ...base, foods, water: [{ id: "w", date: DATE, ml: 5000, recordedAt: at("13:00") }], workouts: [{ id: "k", date: DATE, prs: 5, volumeKg: 1, recordedAt: at("18:00"), plannedSets: 10, workingSets: 10 }] });
    const earned = (type) => snap.ledger.filter((e) => e.type === type);
    const sheet = Object.fromEntries(rows("xp"));
    expect(sheet["Meal logged"]).toBe(`${earned("meal_logged")[0].xp}, up to ${earned("meal_logged").length} a day`);
    expect(sheet["Three meals in a day"]).toBe(`${earned("food_log_complete")[0].xp} a day`);
    expect(sheet["Protein target hit"]).toBe(`${earned("protein_target_hit")[0].xp} a day`);
    expect(sheet["Water target hit"]).toBe(`${earned("water_target_hit")[0].xp} a day`);
    expect(sheet["Workout finished"]).toBe(`Up to ${earned("workout_finished")[0].xp}, up to ${XP_RULES.workout_finished.limit} a day`);
    expect(sheet["Personal best"]).toBe(`${earned("new_pr")[0].xp}, up to ${earned("new_pr").length} a workout`);
    for (const [label, xp] of howWorkedOut("xp").tables[1].rows) expect(levelFromXp(Number(xp.replace(",", ""))).level).toBe(parseInt(label));
  });

  it("the streak sheet’s lists of what counts are what the streak does", () => {
    const day = (o) => replayGame({ ...base, ...o }).streakDays;
    const water = (ml) => ({ water: [{ id: "w", date: DATE, ml, recordedAt: at("13:00") }] });
    const tests = {
      "Logging a meal today": day({ foods: [meal()] }),
      "Hitting your water target today": day(water(5000)),
      "Finishing a workout today": day({ workouts: [{ id: "k", date: DATE, prs: 0, volumeKg: 0, recordedAt: at("18:00") }] }),
      "Logging for an earlier day": day({ foods: [meal({ date: "2026-12-12" })] }),
      "A 4Core can on its own": day({ foods: [meal({ kind: "4core" })] }),
      "Water below your target": day(water(300)),
      // Sleep is not part of the replay at all.
      "Logging sleep": 0,
    };
    const [keeps, not] = howWorkedOut("streak").tables;
    expect(keeps.rows.map(([x]) => [x, tests[x]])).toEqual(keeps.rows.map(([x]) => [x, 1]));
    expect(not.rows.map(([x]) => [x, tests[x]])).toEqual(not.rows.map(([x]) => [x, 0]));

    const date = (i) => `2026-11-${String(i + 1).padStart(2, "0")}`;
    const run = (days, until) => replayGame({ ...base, foods: Array.from({ length: days }, (_, i) => meal({ id: `m${i}`, date: date(i), recordedAt: at("12:00", date(i)) })), nowMs: at("12:00", date(until)) });
    expect(run(FREEZE_EVERY_DAYS, FREEZE_EVERY_DAYS - 1).freezes).toBe(1);
    expect(run(FREEZE_EVERY_DAYS, FREEZE_EVERY_DAYS + 1).streakDays).toBe(FREEZE_EVERY_DAYS);
    expect(run(FREEZE_EVERY_DAYS, FREEZE_EVERY_DAYS + 2).streakDays).toBe(0);
    expect(run(21, 20).freezes).toBe(2);
  });

  it("the league sheet matches who moves and what counts", () => {
    const zones = rankedLeague(Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, name: `${i}`, initials: "", weeklyXp: 100 - i }))).map((m) => m.zone);
    expect(all("leagues")).toContain(`The top ${zones.filter((z) => z === "promote").length} move up a league and the bottom ${zones.filter((z) => z === "demote").length} move down.`);
    const [counts, tiers] = howWorkedOut("leagues").tables;
    expect(counts.rows.map(([x, y]) => `${x}: ${y}`)).toEqual(["Meals and targets: Yes", "Cores closed: Yes", "Workouts finished: Yes", "Your personal bests: Yes", "Streak milestones: Yes", "Muscle levels: No"]);
    expect(tiers.rows.flat()).toEqual(LEAGUE_TIERS);
  });

  it("the strength table is the member’s own, with its sources", () => {
    const s = howWorkedOut("muscles", me);
    const table = s.tables[0];
    expect(table.rows).toHaveLength(STANDARD_LIFTS.length);
    const bench = standardFor("bench", "male", 32, 84);
    expect(table.rows.find(([x]) => x === "Bench press")).toEqual(["Bench press", `${bench.intermediate}x`, `${bench.advanced}x`, `${bench.elite}x`]);
    expect(table.rows.find(([x]) => x === "Barbell curl *")).toBeDefined();
    expect(s.sources.length).toBeGreaterThanOrEqual(4);
    for (const x of s.sources) expect(x.url).toStartWith("https://doi.org/10.");
    // Under 13s have no strength levels, so no table.
    expect(howWorkedOut("muscles", { strength: { ...me.strength, age: 12 } }).tables).toHaveLength(1);
  });

  it("this week counts a helping muscle as half a set", () => expect(rows("week")).toContainEqual(["A helping muscle", "Half a set"]));
});
