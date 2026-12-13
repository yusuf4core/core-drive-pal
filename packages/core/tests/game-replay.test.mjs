import { describe, expect, test } from "vitest";
import { awardXp, freshUserGameState, secureStreakDay } from "../src/game.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { activityBadges, replayGame } from "../src/game-replay.ts";

const at = (date, time = "12:00") => Date.parse(`${date}T${time}:00`);
const day = (base, n) => {
  const d = new Date(at(base));
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const base = { profile: JAKE_PROFILE, age: 32 };
const meal = (id, date, meal, protein, time = "12:00") => ({ id, date, meal, kind: "food", protein, qty: 1, recordedAt: at(date, time) });
const can = (id, date, time = "15:00") => ({ id, date, meal: "snacks", kind: "4core", protein: 0, qty: 1, recordedAt: at(date, time) });

/** A full day: three meals that hit the 168 g protein target. */
function fullDay(date, tag = date) {
  return [meal(`${tag}-b`, date, "breakfast", 40, "08:00"), meal(`${tag}-l`, date, "lunch", 60, "13:00"), meal(`${tag}-d`, date, "dinner", 70, "19:00")];
}

describe("game replay", () => {
  test("a full day matches the app's own sequence of rules", () => {
    const date = "2026-11-30";
    const foods = fullDay(date);
    const snap = replayGame({ ...base, foods, water: [], workouts: [], nowMs: at(date, "21:00") });

    // The same day, folded by hand the way the store does it.
    let s = freshUserGameState(at(date, "08:00"));
    let protein = 0;
    const slots = new Set();
    for (const f of foods) {
      s = awardXp(s, { id: `meal-${f.id}`, type: "meal_logged", date }, f.recordedAt).state;
      protein += f.protein;
      slots.add(f.meal);
      if (protein >= 168) s = awardXp(s, { id: `protein-${date}`, type: "protein_target_hit", date }, f.recordedAt).state;
      if (slots.size >= 3) s = awardXp(s, { id: `foodlog-${date}`, type: "food_log_complete", date }, f.recordedAt).state;
      s = secureStreakDay(s, { nowMs: f.recordedAt }).state;
    }
    expect(snap.xp).toBe(s.xp);
    expect(snap.xp).toBe(30 + 25 + 20);
    expect(snap.streakDays).toBe(1);
    expect(snap.streakLastSecuredOn).toBe(date);
    expect(snap.ledger.map((e) => e.type).sort()).toEqual(["food_log_complete", "meal_logged", "meal_logged", "meal_logged", "protein_target_hit"]);
  });

  test("cans never earn XP but count towards water", () => {
    const date = "2026-11-30";
    const foods = [can("c1", date, "09:00")];
    const water = [{ id: "w1", date, ml: 2700, recordedAt: at(date, "18:00") }];
    const snap = replayGame({ ...base, foods, water, workouts: [], nowMs: at(date, "21:00") });
    // 2,700 ml plus a 330 ml can reaches the 2,950 ml rest-day target.
    expect(snap.ledger.map((e) => e.type)).toEqual(["water_target_hit"]);
    expect(snap.xp).toBe(10);
    expect(snap.streakDays).toBe(1);
  });

  test("a log backdated by more than 24 hours earns nothing and secures no streak", () => {
    const foods = fullDay("2026-11-20").map((f) => ({ ...f, recordedAt: at("2026-11-25", "10:00") }));
    const snap = replayGame({ ...base, foods, water: [], workouts: [], nowMs: at("2026-11-25", "21:00") });
    expect(snap.xp).toBe(0);
    expect(snap.streakDays).toBe(0);
    expect(snap.ledger).toEqual([]);
  });

  test("seven days in a row earns the first-week badge, its XP and a freeze", () => {
    const start = "2026-11-02";
    const foods = Array.from({ length: 7 }, (_, i) => fullDay(day(start, i))).flat();
    const snap = replayGame({ ...base, foods, water: [], workouts: [], nowMs: at(day(start, 6), "21:00") });
    expect(snap.streakDays).toBe(7);
    expect(snap.bestStreak).toBe(7);
    expect(snap.freezes).toBe(1);
    expect(snap.badges).toContain("consistency-7");
    expect(snap.badges).toContain("fuel-protein-3");
    expect(snap.badges).toContain("fuel-protein-7");
    expect(snap.xp).toBe(7 * 75 + 100);
  });

  test("a missed day spends a freeze, and the next missed day breaks the streak", () => {
    const start = "2026-11-02";
    const foods = Array.from({ length: 7 }, (_, i) => fullDay(day(start, i))).flat();
    const withFreeze = replayGame({ ...base, foods, water: [], workouts: [], nowMs: at(day(start, 8), "12:00") });
    expect(withFreeze.streakDays).toBe(7);
    expect(withFreeze.freezes).toBe(0);
    const broken = replayGame({ ...base, foods, water: [], workouts: [], nowMs: at(day(start, 9), "12:00") });
    expect(broken.streakDays).toBe(0);
    expect(broken.bestStreak).toBe(7);
    expect(broken.badges).toContain("consistency-7");
  });

  test("workouts earn XP, at most 3 PRs each, and strength badges", () => {
    const start = "2026-11-02";
    const workouts = Array.from({ length: 10 }, (_, i) => ({ id: `w${i}`, date: day(start, i), prs: i === 0 ? 5 : 0, volumeKg: 3000, recordedAt: at(day(start, i), "18:30") }));
    const snap = replayGame({ ...base, foods: [], water: [], workouts, nowMs: at(day(start, 9), "21:00") });
    expect(snap.ledger.filter((e) => e.type === "new_pr")).toHaveLength(3);
    expect(snap.ledger.filter((e) => e.type === "workout_finished")).toHaveLength(10);
    expect(snap.badges).toEqual(expect.arrayContaining(["strength-first", "strength-10", "strength-pr", "strength-volume", "consistency-7"]));
    expect(snap.xp).toBe(10 * 50 + 30 + 100);
  });

  test("weekly XP counts only the current ISO week", () => {
    // Sunday 29 November then Monday 30 November 2026.
    const foods = [...fullDay("2026-11-29"), ...fullDay("2026-11-30")];
    const snap = replayGame({ ...base, foods, water: [], workouts: [], nowMs: at("2026-11-30", "21:00") });
    expect(snap.weekKey).toBe("2026-W49");
    expect(snap.xp).toBe(150);
    expect(snap.weeklyXp).toBe(75);
  });

  test("the result does not depend on the order rows arrive in", () => {
    const foods = [...fullDay("2026-11-29"), ...fullDay("2026-11-30"), can("c", "2026-11-30")];
    const workouts = [{ id: "w", date: "2026-11-30", prs: 1, volumeKg: 5000, recordedAt: at("2026-11-30", "18:00") }];
    const input = { ...base, foods, water: [], workouts, nowMs: at("2026-11-30", "21:00") };
    expect(replayGame({ ...input, foods: [...foods].reverse() })).toEqual(replayGame(input));
  });

  test("badge thresholds", () => {
    expect(activityBadges({ workouts: 0, prs: 0, volumeKg: 0, proteinDays: 0, waterDays: 0 })).toEqual([]);
    expect(activityBadges({ workouts: 10, prs: 3, volumeKg: 25_000, proteinDays: 7, waterDays: 7 })).toEqual([
      "strength-first", "strength-10", "strength-pr", "strength-volume", "fuel-protein-3", "fuel-protein-7", "fuel-water-7",
    ]);
  });
});

describe("replay rows", () => {
  test("rows map to replay input with server timestamps", async () => {
    const { replayInputFromRows, ageOn } = await import("../src/game-replay.ts");
    const now = at("2026-12-03", "10:00");
    const input = replayInputFromRows({
      profile: { sex: "female", height_cm: "170.0", weight_kg: 62, activity: null, diet: null, goal: "build", training_days: 3, date_of_birth: "1994-12-04" },
      foods: [{ id: "f", logged_on: "2026-12-03", meal: "lunch", kind: "food", protein: "31.5", qty: "1.5", created_at: "2026-12-03T09:00:00Z" }],
      water: [{ id: "w", logged_on: "2026-12-03", amount_ml: 500, created_at: "2026-12-03T09:30:00Z" }],
      workouts: [{ id: "k", performed_on: "2026-12-03", prs: ["a", "b"], volume_kg: "4200.5", created_at: "2026-12-03T08:00:00Z" }],
    }, now);
    expect(input.age).toBe(31);
    expect(ageOn("1994-12-03", now)).toBe(32);
    expect(input.under16).toBe(false);
    expect(input.profile.heightCm).toBe(170);
    expect(input.profile.goal).toBe("build");
    expect(input.foods[0]).toEqual({ id: "f", date: "2026-12-03", meal: "lunch", kind: "food", protein: 31.5, qty: 1.5, recordedAt: Date.parse("2026-12-03T09:00:00Z") });
    expect(input.workouts[0].prs).toBe(2);
    expect(input.workouts[0].volumeKg).toBe(4200.5);
  });

  test("a best lift typed in for an alternative keeps its exercise id; older rows have none", async () => {
    const { replayInputFromRows } = await import("../src/game-replay.ts");
    const now = at("2026-12-03", "10:00");
    const input = replayInputFromRows({ profile: null, foods: [], water: [], workouts: [], knownLifts: [
      { lift: "squat", weight_kg: "250", reps: 5, entered_on: "2026-12-01", exercise_id: "leg-press" },
      { lift: "bench", weight_kg: 100, reps: 5, entered_on: "2026-12-01" },
    ] }, now);
    expect(input.knownLifts).toEqual([
      { lift: "squat", weightKg: 250, reps: 5, date: "2026-12-01", exerciseId: "leg-press" },
      { lift: "bench", weightKg: 100, reps: 5, date: "2026-12-01", exerciseId: null },
    ]);
  });

  test("Energy of sessions logged in 4Core (Log activity and GPS), never imported ones, added to the target from version 4 only", async () => {
    const { replayInputFromRows, targetsBy } = await import("../src/game-replay.ts");
    const { SCORING_VERSIONS } = await import("../src/scoring.ts");
    const now = at("2026-12-20", "10:00");
    const row = (id, cardio) => ({ id, performed_on: "2026-12-20", prs: [], volume_kg: 0, created_at: "2026-12-20T08:00:00Z", finished_at: "2026-12-20T09:00:00Z", programme_id: "free", day_id: "own-session", cardio_sessions: cardio });
    const input = replayInputFromRows({ profile: null, foods: [], water: [], workouts: [
      row("swim", [{ source: "Manual", activity: "swim", calories: "440" }]),
      row("gps", [{ source: "GPS", activity: "run", calories: 600 }]),
      row("strava", [{ source: "Strava", activity: "run", calories: 700 }]),
      row("lift", null),
    ] }, now);
    expect(input.workouts.map((w) => w.activityKcal)).toEqual([440, 600, null, null]);
    const v3 = SCORING_VERSIONS.find((v) => v.version === 3);
    const v4 = SCORING_VERSIONS.find((v) => v.version === 4);
    const plain = targetsBy(v4, input.profile, 30, false);
    const withSwim = targetsBy(v4, input.profile, 30, false, 440);
    expect(withSwim.kcal - plain.kcal).toBe(440);
    expect(withSwim.carbs - plain.carbs).toBe(110);
    expect(withSwim.protein).toBe(plain.protein);
    expect(targetsBy(v3, input.profile, 30, false, 440)).toEqual(targetsBy(v3, input.profile, 30, false));
    const { extraActivityKcal } = await import("../src/activities.ts");
    // Swim and GPS run, halved for Lose fat. The Strava run adds nothing here.
    expect(extraActivityKcal(input.workouts, "lose")).toBe(520);
    // 1,040 in full, held at the 1,000 kcal cap.
    expect(extraActivityKcal(input.workouts, "build")).toBe(1000);
  });

  test("a live workout counts for nothing until it is finished", async () => {
    const { replayInputFromRows, replayGame } = await import("../src/game-replay.ts");
    const now = at("2026-12-03", "10:00");
    const row = (finished_at) => ({ id: "k", performed_on: "2026-12-03", prs: ["a"], volume_kg: 4000, created_at: "2026-12-03T08:00:00Z", finished_at });
    const base = { profile: null, foods: [], water: [] };
    const live = replayInputFromRows({ ...base, workouts: [row(null)] }, now);
    expect(live.workouts).toEqual([]);
    expect(replayGame(live).xp).toBe(0);
    const done = replayInputFromRows({ ...base, workouts: [row("2026-12-03T09:00:00Z")] }, now);
    expect(done.workouts.length).toBe(1);
    expect(replayGame(done).xp).toBeGreaterThan(0);
    // Rows read before finished_at existed still count.
    expect(replayInputFromRows({ ...base, workouts: [{ ...row(null), finished_at: undefined }] }, now).workouts.length).toBe(1);
  });

  test("a Strava activity earns no XP; Google Health, Health Connect and 4Core's own sessions do", async () => {
    const { replayInputFromRows, replayGame } = await import("../src/game-replay.ts");
    const now = at("2026-12-03", "10:00");
    const row = (imported_from) => ({ id: "k", performed_on: "2026-12-03", prs: [], volume_kg: 0, created_at: "2026-12-03T08:00:00Z", finished_at: "2026-12-03T09:00:00Z", imported_from });
    const xp = (from) => replayGame(replayInputFromRows({ profile: null, foods: [], water: [], workouts: [row(from)] }, now)).xp;
    expect(xp("Strava")).toBe(0);
    for (const from of [null, "Google Health", "Health Connect"]) expect(xp(from)).toBeGreaterThan(0);
  });
});

describe("muscle levels in the replay", () => {
  // Jake weighs 84 kg. Squats twice a week for three weeks, heavy enough for Advanced quads (2.0 x bodyweight).
  const start = "2026-11-02";
  const squats = (kg) => [0, 3, 7, 10, 14, 17].map((n) => {
    const date = day(start, n);
    return {
      id: `w-${date}`, date, prs: 0, volumeKg: kg * 15, recordedAt: at(date, "18:00"), plannedSets: 3, workingSets: 3,
      sets: [1, 2, 3].map(() => ({ exerciseId: "back-squat", name: "Back Squat", weightKg: kg, reps: 5, done: true, setType: "working" })),
    };
  });
  const nowMs = at(day(start, 17), "21:00");

  test("a new level earns XP once per region and level, and a badge, only after 2 weeks of training", () => {
    const snap = replayGame({ ...base, foods: [], water: [], workouts: squats(145), nowMs });
    const ups = snap.ledger.filter((e) => e.type === "muscle_level_up");
    const quads = ups.filter((e) => e.label.startsWith("Quads")).sort((a, b) => a.xp - b.xp);
    // Intermediate and Advanced, both on the day the map opens (day 15), not before.
    expect(quads.map((e) => e.label)).toEqual(["Quads: Intermediate", "Quads: Advanced"]);
    expect(quads.map((e) => e.xp)).toEqual([25, 50]);
    expect(quads.every((e) => e.date === day(start, 14))).toBe(true);
    expect(snap.badges).toContain("muscle-intermediate");
    expect(snap.badges).toContain("muscle-advanced");
    expect(snap.badges).not.toContain("muscle-elite");
    const row = snap.muscleLevels.find((m) => m.region === "quadriceps");
    expect(row).toMatchObject({ level: "advanced", basis: "strength", status: "level" });
    expect(snap.muscleLevels).toHaveLength(17);
  });

  test("replaying again gives the same XP, and typed-in lifts fill the map without earning anything", () => {
    const a = replayGame({ ...base, foods: [], water: [], workouts: squats(145), nowMs });
    const b = replayGame({ ...base, foods: [], water: [], workouts: squats(145), nowMs });
    expect(b.xp).toBe(a.xp);
    const typed = replayGame({ ...base, foods: [], water: [], workouts: [], nowMs, knownLifts: [{ lift: "bench", weightKg: 120, reps: 3, date: day(start, 17) }] });
    expect(typed.ledger.filter((e) => e.type === "muscle_level_up")).toEqual([]);
    expect(typed.muscleLevels.find((m) => m.region === "chest")).toMatchObject({ level: "advanced", status: "level" });
  });

  test("workouts without sets still count for XP but not for muscles", () => {
    const snap = replayGame({ ...base, foods: [], water: [], workouts: squats(145).map(({ sets, ...w }) => w), nowMs });
    expect(snap.ledger.some((e) => e.type === "muscle_level_up")).toBe(false);
    expect(snap.muscleLevels.every((m) => m.status === "not-enough")).toBe(true);
  });
});
