import { describe, expect, it } from "bun:test";
import { benchmarkCards, benchmarkDay, BENCHMARKS } from "../src/benchmarks.ts";
import { isCardioDay } from "../src/cardio-entry.ts";
import { currentExerciseName, EXERCISES, exerciseById } from "../src/exercises.ts";
import { layOutWeeks } from "../src/goal-phases.ts";
import { exerciseStats, historyKind } from "../src/exercise-library.ts";
import { goalPlanId, goalWeek, KIT } from "../src/goal-plans.ts";
import { countsReps, exerciseTitle, liveTargetHint, targetEffortOf, targetHint, targetRirOf, targetSummary } from "../src/workout-session.ts";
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
    // A session from before the plan began is never caught up on.
    expect(matchOwnSession(prog, [], "boxing", new Date(wed.getFullYear(), wed.getMonth(), wed.getDate() + 4), new Date(wed.getFullYear(), wed.getMonth(), wed.getDate() + 4).toISOString())).toBeNull();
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
    expect(setInputLabels("sled-push-distance", "Weighted sled push")).toEqual({ weight: "kg", reps: "Metres", bodyweight: null });
    expect(setInputLabels("run-distance", "Run")).toEqual({ weight: null, reps: "Metres", bodyweight: null });
    expect(setInputLabels("row-calories", "Row").reps).toBe("Calories");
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
    const history = [{ id: "h", date: "2026-12-10", week: 1, programmeId: "p", dayId: "d", title: "", durationMin: 1, volumeKg: 0, prs: [], exercises: [{ exerciseId: "sled-push-distance", name: "Weighted sled push", isLower: false, sets: [{ weightKg: 80, reps: 20, rpe: 8, done: true }] }] }];
    const p = prefillSets({ id: "sled-push-distance", name: "Weighted sled push", sets: 2, reps: "40", targetRpe: 8, isLower: false }, { history, feedback: [], age: 30, equipment: [], week: 1, deloadEvery: 0 });
    expect(p.sets).toEqual([{ weightKg: 80, reps: 40 }, { weightKg: 80, reps: 40 }]);
    expect(exerciseStats(exerciseById("sled-push-distance"), history, 30)).toMatchObject({ bestSet: "20 m · 80 kg", est1RM: null });
  });
});

describe("benchmarks", () => {
  const entry = (date, id, reps) => ({ id: date, date, week: 1, programmeId: "p", dayId: "d", title: "", durationMin: 1, volumeKg: 0, prs: [], exercises: [{ exerciseId: id, name: "Benchmark: twelve-minute rounds", isLower: false, sets: [{ weightKg: 0, reps, rpe: 8, done: true }] }] });
  it("shows progress from the first result", () => {
    const card = benchmarkCards([entry("2027-01-10", "bench-rounds-12", 8), entry("2026-12-10", "bench-rounds-12", 6)]).find((b) => b.id === "bench-rounds-12");
    expect(card).toMatchObject({ latest: "8 rounds", best: "8 rounds", change: "Up 2 rounds since your first" });
    expect(card.results.map((r) => r.score)).toEqual([6, 8]);
  });
  it("is empty until it is done", () => {
    for (const b of benchmarkCards([])) expect([b.latest, b.best, b.change]).toEqual([null, null, null]);
  });
  it("counts a better score as a record", () => {
    expect(workoutPrs(entry("2027-01-10", "bench-rounds-12", 8).exercises, [entry("2026-12-10", "bench-rounds-12", 6)], 30)).toEqual(["Benchmark: twelve-minute rounds 8 rounds"]);
  });
  it("starts in the logger, from the last score", () => {
    for (const b of BENCHMARKS) expect(isCardioDay(benchmarkDay(b.id, null))).toBe(false);
    expect(benchmarkDay("bench-rounds-12", 9).exercises[0].reps).toBe("9");
  });
});

describe("how hard to go", () => {
  it("is reps in reserve only where reps are counted, and an effort everywhere else but a stretch", () => {
    expect(targetHint({ id: "bench-press", name: "Barbell bench press", targetRpe: 8 })).toBe("Stop with 2 reps left");
    expect(targetHint({ id: "bench-press", name: "Barbell bench press", targetRpe: 8 }, "advanced")).toBe("2 RIR · RPE 8");
    for (const ex of EXERCISES) {
      const t = { id: ex.id, name: ex.name, targetRpe: 8 };
      const reps = !ex.unit && ["strength", "bodyweight", "weighted-bodyweight", "band"].includes(ex.trackingType);
      const stretch = historyKind(ex) === "stretch";
      expect([ex.id, targetRirOf(t) !== null, targetEffortOf(t) !== null]).toEqual([ex.id, reps, !reps && !stretch]);
    }
  });
  it("turns the plan’s effort into Easy, Steady or Hard", () => {
    const run = (targetRpe) => targetEffortOf({ id: "run-distance", name: "Run", targetRpe });
    expect([4, 5, 6, 7, 8, 10].map(run)).toEqual(["Easy", "Easy", "Steady", "Steady", "Hard", "Hard"]);
  });
  it("every event plan session shows an effort for its runs and stations, never RIR", () => {
    const seen = new Set();
    for (const goal of ["hybrid-race", "functional-fitness", "boxing-camp"]) {
      const config = { goal, eventDate: "2027-03-14", startDate: "2026-12-14", days: 4, kit: ["sled", "rower", "ski-erg", "air-bike", "weights", "sandbag", "wall-ball", "box", "med-ball"], ownDays: [], preferences: { experience: "intermediate", equipment: "gym", minutes: 75, injuries: [] }, age: 30 };
      for (const week of layOutWeeks(config.startDate, config.eventDate)) {
        for (const e of goalWeek(config, week).days.flatMap((d) => d.exercises)) {
          if (countsReps(e.id, e.name)) continue;
          seen.add(targetHint(e));
          expect(targetSummary(e)).not.toContain("RIR");
          expect(targetSummary(e, "advanced")).not.toContain("RIR");
          expect(["Easy", "Steady", "Hard"]).toContain(targetHint(e));
        }
      }
    }
    expect([...seen].sort()).toEqual(["Easy", "Hard", "Steady"]);
  });
  it("short names, with the distance or time beside them", () => {
    expect(exerciseTitle("run-distance", "Run", "800")).toBe("Run · 800 m");
    expect(exerciseTitle("run-minutes", "Run", "40")).toBe("Run · 40 min");
    expect(exerciseTitle("ski-distance", "Ski erg", "1000")).toBe("Ski erg · 1,000 m");
    expect(exerciseTitle("bike-calories", "Bike", "12")).toBe("Bike · 12 cal");
    expect(exerciseTitle("bench-press", "Barbell bench press", "6-10")).toBe("Barbell bench press");
    expect(targetSummary({ id: "run-distance", name: "Run", reps: "800", sets: 4, restSec: 120, targetRpe: 8 })).toBe("4 sets · Rest 2 min · Hard");
    expect(targetSummary({ id: "sled-push-distance", name: "Weighted sled push", reps: "50", sets: 1, restSec: 0, targetRpe: 7 })).toBe("1 set · 50 m · Steady");
    for (const ex of EXERCISES) expect(ex.name).not.toMatch(/ for (distance|time|calories)$/i);
  });
  it("saved plans and workouts read the new names, and keep any name a member chose", () => {
    expect(currentExerciseName("run-distance", "Run")).toBe("Run");
    expect(currentExerciseName("bike-calories", "Air Bike for Calories")).toBe("Bike");
    expect(currentExerciseName("run-distance", "My run")).toBe("My run");
    expect(currentExerciseName("bench-press", "Barbell Bench Press")).toBe("Barbell bench press");
    expect(currentExerciseName("custom-1", "My Sled Thing")).toBe("My Sled Thing");
  });
  it("a swap keeps how hard to go, in the new exercise’s own terms", () => {
    const sets = [{ id: "s", setType: "working", weightKg: 0, reps: 800, rpe: 7, done: false }];
    expect(liveTargetHint({ exerciseId: "run-distance", name: "Run", targetRir: null, sets })).toBe("Steady");
    expect(liveTargetHint({ exerciseId: "bench-press", name: "Barbell bench press", targetRir: null, sets })).toBe("Stop with 3 reps left");
    expect(liveTargetHint({ exerciseId: "bench-press", name: "Barbell bench press", targetRir: null, sets }, "advanced")).toBe("3 RIR · RPE 7");
    expect(liveTargetHint({ exerciseId: "front-plank", name: "Front Plank", targetRir: 2, sets })).toBe("Hard");
  });
});
