// Follow-ups 11: a way out of the how-to page over a workout, blocks of minutes in the live logger, one set count for
// a past workout, one figure for the plan's session length, and Getting started's water line as game-sync scores it.
import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { exercisePageCloses, PAGE_FROM_LOGGER } from "../src/exercise-library.ts";
import { isCardioDay, isMinutesCardio, liveSetHeading, liveSetName, upNextLine, upNextSpoken } from "../src/cardio-entry.ts";
import { addExercise, defaultRestSec, doneSets, exerciseTitle, liveExerciseLine, liveSetsDone, liveTargetHint, restText, startWorkout, targetHint, targetWithAim } from "../src/workout-session.ts";
import { countedSets, historyRows, planReasoning } from "../src/train.ts";
import { averageSessionMinutes, plannedStrengthMinutes, sessionMinutesExact } from "../src/session-length.ts";
import { buildEnginePlan, defaultPlanAnswers } from "../src/plan-engine.ts";
import { FIRST_GLASS_ML, firstGlassToast, gettingStarted, sessionLengthLabel } from "../src/getting-started.ts";
import { savedEngineAnswers, defaultOnboardingAnswers } from "../src/onboarding-flow.ts";
import { replayGame } from "../src/game-replay.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { startButtonLabel, startLabel, tickLabel } from "../src/set-row-labels.ts";

describe("the how-to page over a workout has a way out", () => {
  it("closes only when opened from the logger", () => {
    expect(PAGE_FROM_LOGGER).toBe("logger");
    expect(exercisePageCloses("logger")).toBe(true);
    expect(exercisePageCloses(["logger"])).toBe(true);
    // From the library or the session preview it is pushed, with Back.
    expect(exercisePageCloses(undefined)).toBe(false);
    expect(exercisePageCloses(null)).toBe(false);
    expect(exercisePageCloses("library")).toBe(false);
  });
});

const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "machine", "cable", "bodyweight", "band", "kettlebell", "other"], week: 1, deloadEvery: 4, defaults };
const lift = { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] };
const walkSlot = { id: "walk-minutes", name: "Brisk walk", sets: 1, reps: "40", targetRpe: 4, restSec: 0, isLower: true, alternatives: [] };
const start = (exercises = [lift]) => startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day: { id: "d1", title: "Session", exercises }, date: "2026-12-23", week: 1, now: 0, ctx });
const added = (id) => addExercise(start(), exerciseById(id), ctx).exercises.at(-1);
// Main's line under an exercise in the logger, word for word, to show only blocks of minutes changed.
// Main's line, with the range worded as the session preview words it (logger follow-ups 3): “8 to 12 reps”, not “8-12”.
const mainLine = (e) => [exerciseTitle(e.exerciseId, e.name, e.targetReps) === e.name ? targetWithAim(e.targetReps, e.exerciseId, e.name) : null, targetHint({ id: e.exerciseId, name: e.name, targetRpe: e.targetRir !== null ? 10 - e.targetRir : (e.sets.find((s) => s.setType !== "warmup")?.rpe ?? 8) }), restText(e.restSec)].filter(Boolean).join(" · ");

describe("a block of minutes in the live logger is never a set", () => {
  it("heads a walk “Time”, or “Round n of m”, and lifts “Set n of m” as before", () => {
    expect(liveSetHeading("walk-minutes", "working", 1, 1)).toBe("Time");
    expect(liveSetHeading("walk-minutes", "working", 2, 3)).toBe("Round 2 of 3");
    expect(liveSetHeading("bench-press", "working", 2, 3)).toBe("Set 2 of 3");
    expect(liveSetHeading("bench-press", "warmup", 1, 3)).toBe("Warm-up set");
    expect(liveSetName("walk-minutes", "working", 1, 1)).toBe("Time");
    expect(liveSetName("ride-minutes", "working", 2, 2)).toBe("Round 2");
    expect(liveSetName("bench-press", "working", 2, 3)).toBe("Set 2");
  });

  it("leaves strength, distance, calorie and interval rows exactly as on main", () => {
    for (const ex of EXERCISES.filter((e) => !isMinutesCardio(e.id))) {
      expect(liveSetHeading(ex.id, "working", 2, 3)).toBe("Set 2 of 3");
      expect(liveSetName(ex.id, "working", 2, 3)).toBe("Set 2");
      expect(upNextLine(ex.id, 3, "8-12 reps")).toBe("3 sets · 8-12 reps");
      expect(upNextSpoken(ex.id, ex.name, 1, 3, "8-12 reps")).toBe(`${ex.name}, 1 of 3 sets done. Opens it`);
    }
  });

  it("says a walk in Up next as time, not sets", () => {
    expect(upNextLine("walk-minutes", 1, "20 min")).toBe("20 min");
    expect(upNextLine("walk-minutes", 2, "20 min")).toBe("2 rounds · 20 min");
    expect(upNextSpoken("walk-minutes", "Brisk walk", 0, 1, "20 min")).toBe("Brisk walk, 20 min. Opens it");
  });

  it("adds a walk as one block with no effort word and no rest", () => {
    const walk = added("walk-minutes");
    expect(walk.sets.length).toBe(1);
    expect(walk.restSec).toBe(0);
    expect(liveTargetHint(walk)).toBeNull();
    // The title already says “Brisk walk · 20 min”: nothing about Hard or rest under it.
    expect(exerciseTitle(walk.exerciseId, walk.name, walk.targetReps)).toBe(`${walk.name} · 20 min`);
    expect(liveExerciseLine(walk)).toBe("");
    expect(liveExerciseLine(walk)).not.toMatch(/Hard|rest/);
    for (const ex of EXERCISES.filter((e) => isMinutesCardio(e.id))) expect(added(ex.id).sets.length).toBe(1);
  });

  it("keeps the plan’s effort for a planned walk", () => {
    const w = start([walkSlot]);
    expect(liveTargetHint(w.exercises[0])).toBe("Easy");
    expect(liveExerciseLine(w.exercises[0])).toBe("Easy");
  });

  it("adds every other move exactly as on main", () => {
    for (const ex of EXERCISES.filter((e) => !isMinutesCardio(e.id))) {
      const e = added(ex.id);
      expect(e.sets.length).toBe(3);
      expect(e.restSec).toBe(defaultRestSec(ex, defaults));
      expect(liveExerciseLine(e)).toBe(mainLine(e));
    }
    expect(liveExerciseLine(start().exercises[0])).toBe(mainLine(start().exercises[0]));
  });

  it("drops “No rest” under a block of minutes with no rest, one block or rounds (follow-ups 13)", () => {
    const walk = added("walk-minutes");
    expect(liveExerciseLine(walk)).not.toContain("No rest");
    // Rest the member set is still said. Rounds with no rest say nothing about rest: “No rest” read as a warning.
    expect(liveExerciseLine({ ...walk, restSec: 60 })).toBe("Rest 1 min");
    const rounds = { ...walk, sets: [walk.sets[0], { ...walk.sets[0] }] };
    expect(liveExerciseLine(rounds)).not.toContain("No rest");
    // A warm-up block does not make it rounds.
    expect(liveExerciseLine({ ...walk, sets: [{ ...walk.sets[0], setType: "warmup" }, walk.sets[0]] })).not.toContain("No rest");
    // A lift with no rest still says so, as on main.
    const bench = { ...added("bench-press"), restSec: 0 };
    expect(liveExerciseLine(bench)).toBe(mainLine(bench));
    expect(liveExerciseLine(bench)).toContain("No rest");
  });
});

const set = (done, setType = "working") => ({ weightKg: 20, reps: 6, rpe: 8, done, setType });
const mixed = {
  id: "m1",
  title: "Mixed",
  date: "2026-12-23",
  durationMin: 40,
  volumeKg: 360,
  prs: [],
  exercises: [
    { exerciseId: "machine-hack-squat", name: "Machine hack squat", isLower: true, sets: [set(true, "warmup"), set(true), set(false)] },
    { exerciseId: "ski-erg", name: "Ski erg", isLower: false, sets: [set(true)] },
    { exerciseId: "walk-minutes", name: "Brisk walk", isLower: true, sets: [{ weightKg: 0, reps: 20, rpe: 8, done: true, setType: "working" }] },
  ],
};

describe("one set count for a past workout", () => {
  it("counts done working sets, without warm-ups or blocks of minutes", () => {
    expect(countedSets(mixed)).toBe(2);
    expect(historyRows([mixed], new Date("2026-12-23T20:00:00"))[0].detail).toContain("2 sets");
  });

  it("is nothing for a workout that is only minutes", () => {
    expect(countedSets({ exercises: [mixed.exercises[2]] })).toBe(0);
    expect(historyRows([{ ...mixed, exercises: [mixed.exercises[2]] }], new Date("2026-12-23T20:00:00"))[0].detail).not.toMatch(/set/);
  });
});

const strengthDay = (estMinutes) => ({ id: `d${estMinutes}`, dayLabel: "Sat", title: "Full body", estMinutes, load: "high", exercises: [lift] });
const walkDay = { id: "dw", dayLabel: "Wed", title: "Easy cardio", estMinutes: 40, load: "low", exercises: [walkSlot] };

describe("one figure for how long the plan’s sessions are", () => {
  it("is the plan’s own minutes, to the minute, outside onboarding", () => {
    expect(sessionMinutesExact([strengthDay(43)])).toBe(43);
    expect(plannedStrengthMinutes([walkDay, strengthDay(43)])).toBe(43);
    expect(sessionMinutesExact([strengthDay(43), strengthDay(46)])).toBe(45);
    // The onboarding note keeps main's figure, to the nearest 5.
    expect(averageSessionMinutes([strengthDay(43)])).toBe(45);
    expect(averageSessionMinutes([strengthDay(42)])).toBe(40);
  });

  it("leaves the onboarding plan’s length note exactly as on main, across the engine’s plans", () => {
    // Every goal, level, days, length, kit and an adult and a 16 year old: 2,700 plans. The hash is main’s output at
    // 1dcbc6d; the lines below are a sample of it, word for word.
    const lines = [];
    for (const goal of ["build", "lean", "perform", "maintain", "lose"]) for (const experience of ["beginner", "intermediate", "advanced"]) for (const days of [1, 2, 3, 4, 5, 6]) for (const sessionMinutes of [30, 45, 60, 75, 90]) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const age of [16, 30]) {
      const p = buildEnginePlan({ ...defaultPlanAnswers(), goal, experience, days, sessionMinutes, equipment, age, sessionMinutesChosen: true }, { today: "2026-12-14" });
      lines.push(`${goal}|${experience}|${days}|${sessionMinutes}|${equipment}|${age}|${p.lengthNote ?? ""}`);
    }
    const why = "That is enough for the sets each muscle needs this week. More would add tiredness, not growth.";
    expect(lines).toContain(`build|beginner|1|75|gym|30|Your plan needs about 65 min a session, not the 75 you chose. ${why}`);
    expect(lines).toContain(`build|beginner|6|75|bodyweight|30|Your plan needs about 20 min a session, not the 75 you chose. ${why}`);
    expect(lines).toContain(`build|advanced|3|60|bodyweight|16|Your plan needs about 45 min a session, not the 60 you chose. ${why}`);
    expect(lines).toContain(`lean|beginner|3|90|gym|16|Your plan needs about 40 min a session, not the 60 you chose. ${why}`);
    expect(lines.filter((l) => !l.endsWith("|")).length).toBe(1171);
    expect(createHash("sha256").update(lines.join("\n")).digest("hex")).toBe("d00cc7c1978bb6d2fb46f1c7b3931b87dd4b732a701d788d3014b16784e1052c");
  }, 60_000);

  it("in the app, the length note under the plan line uses the same figure, in every engine plan", () => {
    const minutes = (line) => line?.match(/about (\d+) min a (?:strength )?session/)?.[1] ?? null;
    let together = 0;
    for (const goal of ["build", "lean", "perform", "maintain", "lose"]) for (const experience of ["beginner", "intermediate", "advanced"]) for (const days of [1, 2, 3, 4, 5, 6]) for (const sessionMinutes of [30, 45, 60, 75, 90]) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const age of [16, 30]) {
      const p = buildEnginePlan({ ...defaultPlanAnswers(), goal, experience, days, sessionMinutes, equipment, age, sessionMinutesChosen: true }, { today: "2026-12-14" });
      // Train’s plan card and Why this plan show why.days with why.lengthNote under it.
      const why = planReasoning(p.programme, { age, chosenMinutes: sessionMinutes });
      if (!why.lengthNote) continue;
      together += 1;
      expect(minutes(why.lengthNote)).not.toBeNull();
      expect(minutes(why.lengthNote)).toBe(minutes(why.days));
      expect(Number(minutes(why.days))).toBe(sessionMinutesExact(p.programme.days.filter((d) => !isCardioDay(d))));
    }
    expect(together).toBeGreaterThan(1000);
  }, 60_000);

  it("shows the same figure on Getting started as on Train’s plan card", () => {
    const days = [walkDay, strengthDay(43)];
    const card = planReasoning({ name: "Starter plan", daysPerWeek: 2, deloadEvery: 4, days, summary: "" }, { age: 33 });
    expect(card.days).toContain("about 43 min a strength session");
    expect(sessionLengthLabel(plannedStrengthMinutes(days), 45)).toBe("About 43 min (up to 45)");
    const g = gettingStarted({ answers: savedEngineAnswers({ ...defaultOnboardingAnswers(), skipped: ["goal"] }), age: 33, plannedMinutes: plannedStrengthMinutes(days), waterLogged: true, state: { dismissed: [], usernameLater: false } });
    expect(g.items.find((i) => i.id === "session-length")?.value).toContain("43 min");
  });
});

const at = (date, time) => Date.parse(`${date}T${time}:00`);

describe("Getting started’s first glass says what game-sync does", () => {
  it("a glass alone starts no streak and earns no XP; food does start it", () => {
    const date = "2026-12-23";
    const water = [{ id: "w1", date, ml: FIRST_GLASS_ML, recordedAt: at(date, "18:00") }];
    const glass = replayGame({ profile: JAKE_PROFILE, age: 33, foods: [], water, workouts: [], nowMs: at(date, "18:05") });
    expect(glass.streakDays).toBe(0);
    expect(glass.xp).toBe(0);
    const food = [{ id: "f1", date, meal: "dinner", kind: "food", protein: 30, qty: 1, recordedAt: at(date, "19:00") }];
    const meal = replayGame({ profile: JAKE_PROFILE, age: 33, foods: food, water, workouts: [], nowMs: at(date, "19:05") });
    expect(meal.streakDays).toBe(1);
  });

  it("names no XP figure and promises no streak, on the card or in the toast", () => {
    expect(firstGlassToast("250 ml")).toBe("250 ml logged.");
    expect(firstGlassToast("8.5 fl oz")).toBe("8.5 fl oz logged.");
    for (const age of [16, 33]) {
      const g = gettingStarted({ answers: savedEngineAnswers({ ...defaultOnboardingAnswers(), skipped: [] }), age, plannedMinutes: 43, waterLogged: false, state: { dismissed: [], usernameLater: false } });
      const water = g.items.find((i) => i.id === "water");
      expect(water?.value).toBe("Counts towards today’s Hydration");
      for (const line of [water?.value, firstGlassToast("250 ml")]) {
        expect(line).not.toMatch(/\d+\s*XP|\bXP\b|streak/i);
      }
    }
  });
});

describe("a block of minutes is never a set on its buttons either", () => {
  const walk = (n) => ({ exerciseId: "walk-minutes", name: "Brisk walk", sets: Array.from({ length: n }, () => ({ setType: "working" })) });
  const bench = { exerciseId: "bench-press", name: "Barbell bench press", sets: [{ setType: "warmup" }, { setType: "working" }, { setType: "working" }] };
  it("names one block by its exercise and several as rounds", () => {
    expect(startButtonLabel("walk-minutes")).toBe("Start");
    expect(startLabel(walk(1), 0)).toBe("Start Brisk walk");
    expect(tickLabel(walk(1), 0, false)).toBe("Complete Brisk walk");
    expect(tickLabel(walk(1), 0, true)).toBe("Brisk walk done");
    expect(startLabel(walk(2), 1)).toBe("Start round 2, Brisk walk");
    expect(tickLabel(walk(2), 1, true)).toBe("Round 2 done, Brisk walk");
    for (const s of [startLabel(walk(1), 0), tickLabel(walk(2), 0, false), startButtonLabel("walk-minutes")]) expect(s).not.toMatch(/\bset\b/i);
  });
  it("counts a workout under way as Up next does (working sets), less blocks of minutes", () => {
    // Logger follow-ups 3: the header counted warm-ups while Up next did not (“1 set” beside 0/3). A warm-up and a
    // working set done now read “1 set”, as Up next's 1/2; doneSets, which discarding asks, still counts both.
    const strength = { exercises: [{ exerciseId: "bench-press", sets: [{ done: true, setType: "warmup" }, { done: true, setType: "working" }, { done: false, setType: "working" }] }] };
    expect(liveSetsDone(strength)).toBe(1);
    expect(doneSets(strength)).toBe(2);
    // Bench press and a walk: the walk is not a set.
    const live = { exercises: [{ exerciseId: "walk-minutes", sets: [{ done: true, setType: "working" }] }, ...strength.exercises] };
    expect(liveSetsDone(live)).toBe(1);
    expect(doneSets(live)).toBe(3);
    // Only a warm-up done: 0, as Up next's 0 of its working sets.
    expect(liveSetsDone({ exercises: [{ exerciseId: "bench-press", sets: [{ done: true, setType: "warmup" }, { done: false, setType: "working" }] }] })).toBe(0);
    // An exercise with only warm-ups counts them, as Up next does.
    expect(liveSetsDone({ exercises: [{ exerciseId: "bench-press", sets: [{ done: true, setType: "warmup" }] }] })).toBe(1);
    // Every non-minutes exercise counts its working sets.
    for (const ex of EXERCISES.filter((e) => !isMinutesCardio(e.id))) {
      const w = { exercises: [{ exerciseId: ex.id, sets: [{ done: true, setType: "warmup" }, { done: true, setType: "working" }] }] };
      expect(liveSetsDone(w)).toBe(1);
    }
  });
  it("leaves strength exactly as it was", () => {
    expect(startButtonLabel("bench-press")).toBe("Start set");
    expect(startLabel(bench, 0)).toBe("Start the warm-up set, Barbell bench press");
    expect(startLabel(bench, 2)).toBe("Start set 2, Barbell bench press");
    expect(tickLabel(bench, 1, true)).toBe("Set 1 done, Barbell bench press");
    expect(startLabel({ name: "Barbell bench press", sets: bench.sets }, 1)).toBe("Start set 1, Barbell bench press");
  });
});
