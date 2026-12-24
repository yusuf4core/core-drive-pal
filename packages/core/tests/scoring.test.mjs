import { describe, expect, test } from "vitest";
import { DAILY_EVERYDAY_XP_CAP, levelFromXp, MAX_FREEZES, STREAK_MILESTONES, XP_RULES } from "../src/game.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { replayGame, replayInputFromRows, settledFromRows } from "../src/game-replay.ts";
import { LEVEL_UP_XP, REGION_KEY_LIFTS, VOLUME_STEPS } from "../src/muscle-map.ts";
import { countsInLeague, currentScoring, SCORING_VERSIONS, scoringRulesAt } from "../src/scoring.ts";
import { STRENGTH_STANDARDS } from "../src/strength-standards.ts";
import { WORKOUT_XP } from "../src/workout-credit.ts";

const at = (date, time = "12:00") => Date.parse(`${date}T${time}:00`);
const day = (base, n) => {
  const d = new Date(at(base));
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [] };
const meal = (id, date, protein = 60, time = "12:00", slot = "lunch") => ({ id, date, meal: slot, kind: "food", protein, qty: 1, recordedAt: at(date, time) });
const fullDay = (date) => [meal(`${date}-b`, date, 60, "08:00", "breakfast"), meal(`${date}-l`, date, 60, "13:00"), meal(`${date}-d`, date, 60, "19:00", "dinner")];
const squat = (date, kg, prs = 0) => ({
  id: `w-${date}`, date, prs, volumeKg: kg * 15, recordedAt: at(date, "18:00"), plannedSets: 3, workingSets: 3,
  sets: [1, 2, 3].map(() => ({ exerciseId: "back-squat", name: "Back squat", weightKg: kg, reps: 5, done: true, setType: "working" })),
});
const START = "2026-11-02";
const squats = (kg) => [0, 3, 7, 10, 14, 17].map((n) => squat(day(START, n), kg));

/** The next sync, with what the last one saved. */
const sync = (snap, input) => replayGame({ ...input, settled: snap.ledger, heldBadges: snap.badges, heldLevel: snap.level });
/** Version 1 until `from`, then the rules in `change`. */
const changed = (from, change) => {
  const v1 = SCORING_VERSIONS[0];
  return [v1, { ...v1, version: 2, from, ...change }];
};

describe("scoring versions", () => {
  test("challenge, 1v1 win and Group leader XP never count in a league, in any version", () => {
    for (const v of SCORING_VERSIONS) {
      expect(countsInLeague({ type: "challenge_finish", scoringVersion: v.version })).toBe(false);
      expect(countsInLeague({ type: "challenge_win", scoringVersion: v.version })).toBe(false);
      expect(countsInLeague({ type: "group_leader", scoringVersion: v.version })).toBe(false);
      expect(countsInLeague({ type: "train_together", scoringVersion: v.version })).toBe(false);
      expect(countsInLeague({ type: "workout_finished", scoringVersion: v.version })).toBe(true);
    }
  });

  // A failure here means a rule or standard changed under a version members have already been scored by.
  // Add a version to SCORING_VERSIONS with the new values, give the older ones the old values, then add it here.
  test("a version’s rules never change once it is out", () => {
    const { xp, dailyCap, milestones, levelUpXp, standards, notInLeague } = currentScoring();
    expect({
      xp: Object.fromEntries(Object.entries(xp).map(([k, r]) => [k, `${r.xp}/${r.limit}/${r.scope}${r.everyday ? "/everyday" : ""}`])),
      dailyCap, workout: WORKOUT_XP, milestones: milestones.map((m) => [m.days, m.xp]), levelUpXp, freezes: MAX_FREEZES, volume: VOLUME_STEPS,
      level10: levelFromXp(4500).level, standards, notInLeague, keyLifts: REGION_KEY_LIFTS,
    }).toMatchSnapshot();
    expect(SCORING_VERSIONS.map((v) => [v.version, new Date(v.from).toISOString().slice(0, 10)])).toEqual([[1, "1970-01-01"], [2, "2026-12-12"], [3, "2026-12-13"], [4, "2026-12-16"], [5, "2026-12-17"], [6, "2026-12-18"], [7, "2026-12-28"]]);
    // A challenge win was listed at 50 XP before version 5, when 1v1s made it earnable at 30.
    // Before version 6 training together was listed at up to 2 a day; before version 5 a 1v1 win at 50.
    const oldTogether = { ...XP_RULES, train_together: { ...XP_RULES.train_together, limit: 2 } };
    const oldWin = { ...oldTogether, challenge_win: { ...XP_RULES.challenge_win, xp: 50 } };
    // Closing a core earned nothing before version 3.
    const noCores = { ...oldWin, core_closed: { ...XP_RULES.core_closed, xp: 0 }, perfect_day: { ...XP_RULES.perfect_day, xp: 0 } };
    for (const v of SCORING_VERSIONS) expect([v.xp, v.dailyCap, v.milestones, v.levelUpXp, v.standards]).toEqual([v.version < 3 ? noCores : v.version < 5 ? oldWin : v.version < 6 ? oldTogether : XP_RULES, DAILY_EVERYDAY_XP_CAP, STREAK_MILESTONES, LEVEL_UP_XP, STRENGTH_STANDARDS]);
  });

  test("a log is scored by the rules in force when it was recorded", () => {
    const [, { from: v2 }, { from: v3 }] = SCORING_VERSIONS;
    expect([0, v2 - 1, v2, v3 - 1, v3].map((t) => scoringRulesAt(t).version)).toEqual([1, 1, 2, 2, 3]);
    const snap = replayGame({ ...base, foods: [meal("a", "2026-12-10"), meal("b", "2026-12-14")], nowMs: at("2026-12-14", "20:00") });
    expect(snap.ledger.map((e) => [e.id, e.scoringVersion])).toEqual([["meal-a", 1], ["meal-b", 3]]);
  });
});

describe("forward-only changes", () => {
  const D1 = "2026-11-10";
  const D2 = "2026-11-12";
  const v = changed(at("2026-11-11", "00:00"), { xp: { ...XP_RULES, meal_logged: { ...XP_RULES.meal_logged, xp: 1 } } });

  test("new rules score only new logs, and nothing earned is lost", () => {
    const before = replayGame({ ...base, foods: fullDay(D1), nowMs: at(D1, "21:00"), versions: [v[0]] });
    const after = sync(before, { ...base, foods: [...fullDay(D1), meal("new", D2)], nowMs: at(D2, "21:00"), versions: v });
    expect(after.ledger.filter((e) => e.date === D1)).toEqual(before.ledger);
    expect(after.ledger.find((e) => e.id === "meal-new")).toMatchObject({ xp: 1, scoringVersion: 2 });
    expect(after.xp).toBe(before.xp + 1);
  });

  test("an old log that had not synced yet still gets the old rules", () => {
    const snap = replayGame({ ...base, foods: [meal("late", D1)], nowMs: at(D2, "21:00"), versions: v });
    expect(snap.ledger[0]).toMatchObject({ id: "meal-late", xp: 10, scoringVersion: 1 });
  });

  test("a rule dropped from the game takes nothing back, and awards nothing more", () => {
    const none = changed(at("2026-11-11", "00:00"), { xp: { ...XP_RULES, protein_target_hit: { ...XP_RULES.protein_target_hit, xp: 0 } } });
    const before = replayGame({ ...base, foods: fullDay(D1), nowMs: at(D1, "21:00"), versions: [none[0]] });
    const after = sync(before, { ...base, foods: [...fullDay(D1), ...fullDay(D2)], nowMs: at(D2, "21:00"), versions: none });
    expect(after.ledger.filter((e) => e.type === "protein_target_hit").map((e) => e.date)).toEqual([D1]);
  });

  test("a new target keeps the XP earned against the old one", () => {
    const before = replayGame({ ...base, foods: fullDay(D1), nowMs: at(D1, "21:00") });
    const input = { ...base, profile: { ...JAKE_PROFILE, weightKg: 140 }, foods: fullDay(D1), nowMs: at(D1, "22:00") };
    expect(replayGame(input).xp).toBeLessThan(before.xp);
    expect(sync(before, input)).toMatchObject({ xp: before.xp, badges: before.badges, level: before.level });
  });

  test("a goal changed later (Plan answers, More energy to Lose fat) keeps every saved event", () => {
    const before = replayGame({ ...base, profile: { ...JAKE_PROFILE, goal: "maintain" }, foods: fullDay(D1), nowMs: at(D1, "21:00") });
    const after = sync(before, { ...base, profile: { ...JAKE_PROFILE, goal: "lose" }, foods: fullDay(D1), nowMs: at(D1, "22:00") });
    expect(before.ledger.length).toBeGreaterThan(0);
    for (const e of before.ledger) expect(after.ledger).toContainEqual(e);
    expect(after).toMatchObject({ xp: before.xp, badges: before.badges, level: before.level });
  });

  test("syncing again and again changes nothing, and daily limits still hold", () => {
    const foods = [...fullDay(D1), meal("fourth", D1, 5, "20:00"), meal("fifth", D1, 5, "20:30")];
    const input = { ...base, foods, nowMs: at(D1, "21:00") };
    const a = replayGame(input);
    expect(a.ledger.filter((e) => e.type === "meal_logged")).toHaveLength(4);
    let s = a;
    for (let i = 0; i < 3; i++) s = sync(s, input);
    expect(s).toEqual(a);
  });

  test("more than 200 events still replay to the same total", () => {
    const foods = Array.from({ length: 60 }, (_, i) => fullDay(day("2026-09-01", i))).flat();
    const input = { ...base, foods, nowMs: at(day("2026-09-01", 59), "21:00") };
    const a = replayGame(input);
    expect(a.ledger.length).toBeGreaterThan(200);
    expect(sync(a, input)).toEqual(a);
  });

  test("a level and a badge are kept even if the formula behind them moves", () => {
    const input = { ...base, foods: fullDay(D1), nowMs: at(D1, "21:00") };
    const s = replayGame({ ...input, heldLevel: 5, heldBadges: ["strength-10", "fuel-water-7"] });
    expect(s.level).toBe(5);
    expect(s.badges).toEqual(expect.arrayContaining(["strength-10", "fuel-water-7"]));
  });

  test("deleting a log takes back its own XP only", () => {
    const foods = fullDay(D1);
    const workouts = [squat(D1, 60, 2)];
    const a = replayGame({ ...base, foods, workouts, nowMs: at(D1, "21:00") });
    const noWorkout = sync(a, { ...base, foods, nowMs: at(D1, "22:00") });
    expect(noWorkout.xp).toBe(a.xp - 50 - 20);
    expect(noWorkout.level).toBe(levelFromXp(noWorkout.xp).level);
    expect(noWorkout.badges).toContain("strength-first");
    const oneMealLess = sync(a, { ...base, foods: foods.slice(1), workouts, nowMs: at(D1, "22:00") });
    expect(oneMealLess.xp).toBe(a.xp - 10);
  });

  test("rows saved before ids were kept are not paid twice", () => {
    const foods = fullDay(D1);
    const workouts = squats(145).map((w, i) => ({ ...w, prs: i ? 0 : 2 }));
    const input = { ...base, foods, workouts, nowMs: at(day(START, 17), "21:00") };
    const a = replayGame(input);
    const rows = a.ledger.map((e) => ({ event_key: null, scoring_version: 1, type: e.type, xp: e.xp, everyday: e.everyday, event_on: e.date, week_key: e.weekKey, month_key: e.monthKey, workout_id: e.workoutId ?? null, label: e.label, occurred_at: new Date(e.at).toISOString() }));
    const foodRows = foods.map((f) => ({ id: f.id, logged_on: f.date, meal: f.meal, kind: f.kind, protein: f.protein, qty: 1, created_at: new Date(f.recordedAt).toISOString() }));
    const settled = settledFromRows(rows, foodRows);
    expect(settled.map((e) => e.id)).toEqual(a.ledger.map((e) => e.id));
    expect(replayGame({ ...input, settled })).toEqual(a);
    expect(replayInputFromRows({ profile: null, foods: foodRows, water: [], workouts: [], xpEvents: rows, badges: ["strength-10"], level: 3 }, input.nowMs)).toMatchObject({ settled, heldBadges: ["strength-10"], heldLevel: 3 });
  });
});

describe("muscle levels move, muscle badges stay", () => {
  const nowMs = at(day(START, 17), "21:00");
  const a = replayGame({ ...base, workouts: squats(145), nowMs });
  const quads = (s) => s.muscleLevels.find((m) => m.region === "quadriceps");

  test("a level drops when the lifts stop, and its XP and badge stay", () => {
    expect(quads(a).level).toBe("advanced");
    // Four months on, only light squats are in the last 90 days.
    const later = day(START, 130);
    const s = sync(a, { ...base, workouts: [...squats(145), squat(later, 40)], nowMs: at(later, "21:00") });
    expect(quads(s).level).toBe("beginner");
    expect(s.badges).toEqual(expect.arrayContaining(["muscle-intermediate", "muscle-advanced"]));
    expect(s.ledger.filter((e) => e.type === "muscle_level_up")).toEqual(a.ledger.filter((e) => e.type === "muscle_level_up"));
  });

  test("a badge stays without its event, even if the workout is deleted", () => {
    expect(replayGame({ ...base, nowMs, heldBadges: ["muscle-advanced"] }).badges).toContain("muscle-advanced");
  });

  test("harder standards lower the level shown, never the XP or badge", () => {
    const harder = changed(nowMs - 1, { standards: { ...STRENGTH_STANDARDS, levelShare: { intermediate: 0.9, advanced: 0.95, elite: 0.99 } } });
    const s = sync(a, { ...base, workouts: squats(145), nowMs, versions: harder });
    expect(quads(s).level).toBe("beginner");
    expect([s.xp, s.level, s.badges]).toEqual([a.xp, a.level, a.badges]);
  });

  test("easier standards pay nothing for old workouts, only for the next one", () => {
    const weak = replayGame({ ...base, workouts: squats(60), nowMs });
    const easier = changed(nowMs - 1, { standards: { ...STRENGTH_STANDARDS, levelShare: { intermediate: 0.1, advanced: 0.12, elite: 0.99 } } });
    const same = sync(weak, { ...base, workouts: squats(60), nowMs, versions: easier });
    expect(quads(same).level).toBe("advanced");
    expect(same.xp).toBe(weak.xp);
    const next = day(START, 19);
    const s = sync(weak, { ...base, workouts: [...squats(60), squat(next, 60)], nowMs: at(next, "21:00"), versions: easier });
    const ups = s.ledger.filter((e) => e.type === "muscle_level_up" && !weak.ledger.some((w) => w.id === e.id));
    expect(ups.length).toBeGreaterThan(0);
    expect(ups.every((e) => e.date === next && e.scoringVersion === 2)).toBe(true);
  });
});

describe("league XP", () => {
  // Monday 14 December 2026 on: version 3, where each session also closes Performance for 10.
  const first = "2026-11-30";
  const train = (kg, prs) => [0, 3, 7, 10, 14, 15].map((n) => ({ ...squat(day(first, n), kg), prs }));
  const nowMs = at(day(first, 15), "21:00");

  test("muscle level XP counts for the member, not the league", () => {
    const s = replayGame({ ...base, workouts: train(145, 0), nowMs });
    const ups = s.ledger.filter((e) => e.type === "muscle_level_up" && e.weekKey === s.weekKey);
    expect(ups.length).toBeGreaterThan(0);
    expect(s.weeklyXp).toBe(120);
    expect(s.xp).toBe(6 * 50 + 2 * 10 + s.ledger.filter((e) => e.type === "muscle_level_up").reduce((n, e) => n + e.xp, 0));
  });

  test("the same sessions and bests earn the same league XP, whatever the weight", () => {
    const league = (kg) => replayGame({ ...base, workouts: train(kg, 1), nowMs }).weeklyXp;
    expect([league(20), league(60), league(145), league(220)]).toEqual([140, 140, 140, 140]);
  });

  test("league XP already earned this week is kept", () => {
    expect(countsInLeague({ type: "muscle_level_up", scoringVersion: 1 })).toBe(true);
    expect(countsInLeague({ type: "muscle_level_up", scoringVersion: 2 })).toBe(false);
    for (const type of ["meal_logged", "workout_finished", "new_pr", "streak_milestone", "core_closed"]) expect(countsInLeague({ type, scoringVersion: 3 })).toBe(true);
  });
});

describe("closing a core", () => {
  const D = "2026-12-15";
  const foods = fullDay(D).map((f) => ({ ...f, kcal: 1300 }));
  const water = [{ id: "w", date: D, ml: 4000, recordedAt: at(D, "14:00") }];
  const workouts = [{ id: "k", date: D, prs: 0, volumeKg: 0, plannedSets: 10, workingSets: 5, recordedAt: at(D, "18:00") }];
  const sleep = [{ date: D, hours: 8, quality: 4, recordedAt: at(D, "07:00") }];
  const nowMs = at(D, "21:00");
  const cores = (s) => s.ledger.filter((e) => e.type === "core_closed").map((e) => [e.id, e.xp]);
  const all = { ...base, foods, water, workouts, sleep, nowMs };

  test("earns 10 XP for each core, once, and 50 more for all 4", () => {
    const s = replayGame(all);
    expect(cores(s).sort()).toEqual([["core-energy-" + D, 10], ["core-hydration-" + D, 10], ["core-performance-" + D, 10], ["core-recovery-" + D, 10]]);
    expect(s.ledger.filter((e) => e.type === "perfect_day").map((e) => [e.id, e.xp])).toEqual([["cores-all-" + D, 50]]);
    const more = { ...all, foods: [...foods, { ...meal("extra", D, 10, "20:00"), kcal: 900 }], water: [...water, { id: "w2", date: D, ml: 1000, recordedAt: at(D, "20:00") }] };
    expect(cores(sync(s, more))).toEqual(cores(s));
    expect(sync(s, all)).toEqual(s);
  });

  test("a core not closed earns nothing", () => {
    expect(cores(replayGame({ ...base, foods: foods.slice(0, 2), water: [{ ...water[0], ml: 1000 }], workouts: [{ ...workouts[0], workingSets: 4 }], sleep: [{ ...sleep[0], hours: 7.5 }], nowMs }))).toEqual([]);
    // Poor sleep does not close Recovery, however long it was.
    expect(cores(replayGame({ ...base, sleep: [{ ...sleep[0], quality: 2 }], nowMs }))).toEqual([]);
  });

  test("a can counts for water, and the plan’s training days need more of both", () => {
    const rest = replayGame({ ...base, foods: [{ id: "c", date: D, meal: "snacks", kind: "4core", protein: 0, qty: 1, recordedAt: at(D, "15:00") }], water: [{ ...water[0], ml: 2650 }], nowMs });
    expect(cores(rest).map(([id]) => id)).toEqual(["core-hydration-" + D]);
    // Tuesday 15 December is a training day in this plan, with 500 ml more to drink.
    const plan = { id: "p", days: [{ id: "a", dayLabel: "Tue", title: "", estMinutes: 0, load: "moderate", exercises: [] }] };
    const thirsty = { ...base, water: [{ ...water[0], ml: 3000 }], nowMs };
    expect(cores(replayGame(thirsty))).toHaveLength(1);
    expect(cores(replayGame({ ...thirsty, plan }))).toEqual([]);
  });

  test("stays inside the daily cap, though the bonus for all 4 sits on top", () => {
    const many = [0, 1].map((i) => ({ ...workouts[0], id: `k${i}`, prs: 3, workingSets: 10 }));
    const s = replayGame({ ...all, workouts: many });
    expect(s.ledger.filter((e) => e.everyday).reduce((n, e) => n + e.xp, 0)).toBeLessThanOrEqual(DAILY_EVERYDAY_XP_CAP);
    const capped = SCORING_VERSIONS.map((v) => ({ ...v, dailyCap: 60 }));
    const c = replayGame({ ...all, versions: capped });
    expect(c.ledger.filter((e) => e.everyday).reduce((n, e) => n + e.xp, 0)).toBe(60);
  });

  test("earns nothing for a day before this began", () => {
    const old = "2026-12-09";
    const moved = (xs) => xs.map((x) => ({ ...x, id: x.id?.replace(D, old), date: old, recordedAt: x.recordedAt - 6 * 864e5 }));
    const s = replayGame({ ...base, foods: moved(foods), water: moved(water), workouts: moved(workouts), sleep: moved(sleep), nowMs });
    expect(s.ledger.filter((e) => e.type === "core_closed" || e.type === "perfect_day")).toEqual([]);
  });

  test("goes when what closed it is deleted, and only then", () => {
    const s = replayGame(all);
    const ids = (input) => sync(s, input).ledger.map((e) => e.id);
    expect(ids({ ...all, sleep: [] })).not.toContain("core-recovery-" + D);
    expect(ids({ ...all, sleep: [] })).not.toContain("cores-all-" + D);
    expect(ids({ ...all, workouts: [] })).not.toContain("core-performance-" + D);
    expect(ids({ ...all, profile: { ...JAKE_PROFILE, weightKg: 150 } })).toContain("core-energy-" + D);
  });
});
