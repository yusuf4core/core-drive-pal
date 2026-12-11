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
  sets: [1, 2, 3].map(() => ({ exerciseId: "back-squat", name: "Back Squat", weightKg: kg, reps: 5, done: true, setType: "working" })),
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
  // A failure here means a rule or standard changed under a version members have already been scored by.
  // Add a version to SCORING_VERSIONS with the new values, give the older ones the old values, then add it here.
  test("a version’s rules never change once it is out", () => {
    const { xp, dailyCap, milestones, levelUpXp, standards, notInLeague } = currentScoring();
    expect({
      xp: Object.fromEntries(Object.entries(xp).map(([k, r]) => [k, `${r.xp}/${r.limit}/${r.scope}${r.everyday ? "/everyday" : ""}`])),
      dailyCap, workout: WORKOUT_XP, milestones: milestones.map((m) => [m.days, m.xp]), levelUpXp, freezes: MAX_FREEZES, volume: VOLUME_STEPS,
      level10: levelFromXp(4500).level, standards, notInLeague, keyLifts: REGION_KEY_LIFTS,
    }).toMatchSnapshot();
    expect(SCORING_VERSIONS.map((v) => [v.version, new Date(v.from).toISOString().slice(0, 10)])).toEqual([[1, "1970-01-01"], [2, "2026-12-12"]]);
    for (const v of SCORING_VERSIONS) expect([v.xp, v.dailyCap, v.milestones, v.levelUpXp, v.standards]).toEqual([XP_RULES, DAILY_EVERYDAY_XP_CAP, STREAK_MILESTONES, LEVEL_UP_XP, STRENGTH_STANDARDS]);
  });

  test("a log is scored by the rules in force when it was recorded", () => {
    const v2 = SCORING_VERSIONS[1].from;
    expect([0, v2 - 1, v2, v2 + 1].map((t) => scoringRulesAt(t).version)).toEqual([1, 1, 2, 2]);
    const snap = replayGame({ ...base, foods: [meal("a", "2026-12-10"), meal("b", "2026-12-14")], nowMs: at("2026-12-14", "20:00") });
    expect(snap.ledger.map((e) => [e.id, e.scoringVersion])).toEqual([["meal-a", 1], ["meal-b", 2]]);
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
  // Monday 14 December 2026 on: version 2.
  const first = "2026-11-30";
  const train = (kg, prs) => [0, 3, 7, 10, 14, 15].map((n) => ({ ...squat(day(first, n), kg), prs }));
  const nowMs = at(day(first, 15), "21:00");

  test("muscle level XP counts for the member, not the league", () => {
    const s = replayGame({ ...base, workouts: train(145, 0), nowMs });
    const ups = s.ledger.filter((e) => e.type === "muscle_level_up" && e.weekKey === s.weekKey);
    expect(ups.length).toBeGreaterThan(0);
    expect(s.weeklyXp).toBe(100);
    expect(s.xp).toBe(6 * 50 + s.ledger.filter((e) => e.type === "muscle_level_up").reduce((n, e) => n + e.xp, 0));
  });

  test("the same sessions and bests earn the same league XP, whatever the weight", () => {
    const league = (kg) => replayGame({ ...base, workouts: train(kg, 1), nowMs }).weeklyXp;
    expect([league(20), league(60), league(145), league(220)]).toEqual([120, 120, 120, 120]);
  });

  test("league XP already earned this week is kept", () => {
    expect(countsInLeague({ type: "muscle_level_up", scoringVersion: 1 })).toBe(true);
    expect(countsInLeague({ type: "muscle_level_up", scoringVersion: 2 })).toBe(false);
    for (const type of ["meal_logged", "workout_finished", "new_pr", "streak_milestone"]) expect(countsInLeague({ type, scoringVersion: 2 })).toBe(true);
  });
});
