import { describe, expect, it } from "bun:test";
import { benchmarkCards, benchmarkDay, BENCHMARKS } from "../src/benchmarks.ts";
import { isCardioDay } from "../src/cardio-entry.ts";
import { exerciseById } from "../src/exercises.ts";
import { exerciseStats } from "../src/exercise-library.ts";
import { goalPlanId, goalWeek, KIT } from "../src/goal-plans.ts";
import { targetRirOf } from "../src/workout-session.ts";
import { exerciseMuscleWeights } from "../src/muscle-regions.ts";
import { cardioLogExercise, EXTRA_DAY_ID, isOwnDay, matchOwnSession, matchText, OWN_KINDS, ownMinutesError, ownSessionEntry } from "../src/own-sessions.ts";
import { weekSchedule } from "../src/week-schedule.ts";
import { closesPerformance } from "../src/workout-credit.ts";
import { prefillSets, repStep, setInputLabels, setsVolume, setText, targetText, workoutPrs } from "../src/workout-session.ts";

const config = { goal: "boxing-camp", eventDate: "2027-02-27", startDate: "2026-12-14", days: 2, kit: [...KIT], ownDays: [2, 4], preferences: { experience: "intermediate", equipment: "gym", minutes: 60, injuries: [] }, age: 30 };
const w = { week: 1, monday: "2026-12-14", phase: "base", step: 0, light: false, missedBefore: 0, volume: 1, missed: false };
const prog = goalWeek(config, w);
const wed = new Date(2026, 11, 16, 18);
const make = (over = {}) => ownSessionEntry({ id: "a", exerciseId: "sport-boxing", title: "Boxing class", minutes: 60, effort: "hard", date: "2026-12-16", now: wed.getTime(), programme: prog, day: prog.days.find((d) => d.id === "own-2"), week: 1, ...over });

describe("own sport sessions", () => {
  it("stands in for the nearest one in the plan, and is then done", () => {
    const day = matchOwnSession(prog, [], "boxing", wed);
    expect(day.id).toBe("own-2");
    const entry = make({ day });
    expect(weekSchedule(prog, [entry], wed).find((i) => i.day.id === "own-2").status).toBe("done");
    expect(matchOwnSession(prog, [entry], "boxing", wed).id).toBe("own-4");
  });
  it("matches a club run to road work", () => {
    expect(matchOwnSession(prog, [], "run", wed).id).toBe("road-work");
    expect(matchOwnSession(prog, [], "swim", wed)).toBeNull();
  });
  it("counts as an extra when nothing matches, still under the plan", () => {
    const entry = make({ day: null, exerciseId: "sport-swim", title: "Swim" });
    expect(entry).toMatchObject({ programmeId: goalPlanId(config), dayId: EXTRA_DAY_ID, title: "Swim" });
    expect(make({ programme: null, day: null }).programmeId).toBe("free");
    expect(matchText(prog, null)).toContain("still counts towards your week");
    expect(matchText(prog, prog.days[0])).toContain(prog.days[0].title);
  });
  it("closes Performance and keeps minutes, effort and distance", () => {
    const entry = make({ exerciseId: "sport-run", distanceKm: 5.2 });
    expect(closesPerformance(entry)).toBe(true);
    expect(entry.durationMin).toBe(60);
    expect(entry.exercises[0].sets[0]).toMatchObject({ reps: 60, rpe: 8, done: true });
    expect(entry.exercises[0].note).toBe("5.2 km");
    expect(entry.finishedAt - entry.startedAt).toBe(3_600_000);
  });
  it("keeps minutes sensible", () => {
    expect(ownMinutesError(60)).toBeNull();
    expect(ownMinutesError(2)).toContain("At least");
    expect(ownMinutesError(999)).toContain("at most");
    expect(make({ minutes: 9999 }).durationMin).toBe(300);
  });
  it("has an exercise for every kind, with muscles", () => {
    for (const k of OWN_KINDS) {
      expect(exerciseById(k.exerciseId).unit).toBe("minutes");
      expect(exerciseMuscleWeights(exerciseById(k.exerciseId)).length).toBeGreaterThan(0);
    }
  });
  it("logs a planned cardio day too", () => {
    const own = prog.days.find((d) => d.id === "own-2");
    const road = prog.days.find((d) => d.id === "road-work");
    expect(isOwnDay(own)).toBe(true);
    expect(isOwnDay(road)).toBe(false);
    expect(isCardioDay(own) && isCardioDay(road)).toBe(true);
    expect(cardioLogExercise(own)).toBe("sport-boxing");
    expect(cardioLogExercise(road)).toBe("run-minutes");
  });
});

describe("distance, minutes, rounds and calories", () => {
  it("labels and steps the logger’s inputs", () => {
    expect(setInputLabels("sled-push-distance", "Weighted Sled Push")).toEqual({ weight: "kg", reps: "Metres", bodyweight: null });
    expect(setInputLabels("run-distance", "Run for Distance")).toEqual({ weight: null, reps: "Metres", bodyweight: null });
    expect(setInputLabels("row-calories", "Row for Calories").reps).toBe("Calories");
    expect(setInputLabels("bench-rounds-12", "x")).toEqual({ weight: null, reps: "Rounds", bodyweight: null });
    expect([repStep("run-distance", ""), repStep("sled-push-distance", ""), repStep("row-calories", ""), repStep("run-minutes", "")]).toEqual([50, 5, 1, 5]);
  });
  it("writes them in words", () => {
    expect(setText({ weightKg: 100, reps: 50 }, "sled-push-distance", "")).toBe("50 m · 100 kg");
    expect(setText({ weightKg: 0, reps: 1000 }, "row-distance", "")).toBe("1,000 m");
    expect(setText({ weightKg: 0, reps: 1 }, "bench-rounds-12", "")).toBe("1 round");
    expect(targetText("800", "run-distance", "")).toBe("800 m");
    expect(targetText("8-10", "back-squat", "")).toBe("8-10 reps");
    expect(targetText("180", "conditioning-round", "")).toBe("180 sec");
  });
  it("never counts metres as lifting volume", () => {
    expect(setsVolume([{ exerciseId: "sled-push-distance", name: "", sets: [{ weightKg: 100, reps: 50, rpe: 8, done: true }] }])).toBe(0);
  });
  it("follows the plan’s distance, and keeps last time’s weight", () => {
    const history = [{ id: "h", date: "2026-12-10", week: 1, programmeId: "p", dayId: "d", title: "", durationMin: 1, volumeKg: 0, prs: [], exercises: [{ exerciseId: "sled-push-distance", name: "Weighted Sled Push", isLower: false, sets: [{ weightKg: 80, reps: 20, rpe: 8, done: true }] }] }];
    const p = prefillSets({ id: "sled-push-distance", name: "Weighted Sled Push", sets: 2, reps: "40", targetRpe: 8, isLower: false }, { history, feedback: [], age: 30, equipment: [], week: 1, deloadEvery: 0 });
    expect(p.sets).toEqual([{ weightKg: 80, reps: 40 }, { weightKg: 80, reps: 40 }]);
    expect(exerciseStats(exerciseById("sled-push-distance"), history)).toMatchObject({ bestSet: "20 m · 80 kg", est1RM: null });
  });
});

describe("benchmarks", () => {
  const entry = (date, id, reps) => ({ id: date, date, week: 1, programmeId: "p", dayId: "d", title: "", durationMin: 1, volumeKg: 0, prs: [], exercises: [{ exerciseId: id, name: "Benchmark: Twelve-Minute Rounds", isLower: false, sets: [{ weightKg: 0, reps, rpe: 8, done: true }] }] });
  it("shows progress from the first result", () => {
    const card = benchmarkCards([entry("2027-01-10", "bench-rounds-12", 8), entry("2026-12-10", "bench-rounds-12", 6)]).find((b) => b.id === "bench-rounds-12");
    expect(card).toMatchObject({ latest: "8 rounds", best: "8 rounds", change: "Up 2 rounds since your first" });
    expect(card.results.map((r) => r.score)).toEqual([6, 8]);
  });
  it("is empty until it is done", () => {
    for (const b of benchmarkCards([])) expect([b.latest, b.best, b.change]).toEqual([null, null, null]);
  });
  it("counts a better score as a record", () => {
    expect(workoutPrs(entry("2027-01-10", "bench-rounds-12", 8).exercises, [entry("2026-12-10", "bench-rounds-12", 6)], 30)).toEqual(["Benchmark: Twelve-Minute Rounds 8 rounds"]);
  });
  it("starts in the logger, from the last score", () => {
    for (const b of BENCHMARKS) expect(isCardioDay(benchmarkDay(b.id, null))).toBe(false);
    expect(benchmarkDay("bench-rounds-12", 9).exercises[0].reps).toBe("9");
  });
});

it("reps in reserve only apply to reps", () => {
  expect(targetRirOf({ id: "run-distance", name: "Run for Distance", targetRpe: 7 })).toBeNull();
  expect(targetRirOf({ id: "bench-press", name: "Barbell Bench Press", targetRpe: 8 })).toBe(2);
});
