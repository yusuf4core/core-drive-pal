import { afterEach, describe, expect, it } from "bun:test";
import { cuesFromText, customExerciseFromRow, customExerciseRow, validateCustomExercise } from "../src/custom-exercises.ts";
import { countedIn, allExercises, canonicalExerciseId, EXERCISES, exerciseById, filterExercises, setCustomExercises } from "../src/exercises.ts";
import { exerciseStats, howTo, lastDoneText, musclesWorked, showsOneRepMax } from "../src/exercise-library.ts";
import {
  addDay, addPlanExercise, blankPlan, copyPlan, exerciseTargetText, finalisePlan, movePlanExercise, planChoices, planErrors, planWarnings,
  removeDay, setDayWeekday, updatePlanExercise,
} from "../src/plan-editor.ts";
import { addExercise, prefillSets, setInputLabels, setText, startWorkout, swapAlternatives, tickSet } from "../src/workout-session.ts";
import {
  cleanTemplateExercises, EMPTY_DAY, suggestTemplateName, templateDay, templateFromLive, templateFromWorkout, templateNameError, templateSummary,
} from "../src/workout-templates.ts";

const sledRow = { id: "11111111-1111-1111-1111-111111111111", name: " Prowler Drive ", primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves", "quads"], equipment: "machine", kind: "weight_reps" };
const sled = () => customExerciseFromRow(sledRow);
const ctx = (over = {}) => ({ history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "cable", "machine", "bodyweight"], week: 2, deloadEvery: 6, ...over });
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });

afterEach(() => setCustomExercises([]));

describe("custom exercises", () => {
  it("turn a saved row into a library exercise", () => {
    const ex = sled();
    expect(ex).toMatchObject({ id: "custom-11111111-1111-1111-1111-111111111111", name: "Prowler Drive", muscleGroup: "legs", movementPattern: "squat", isLower: true, trackingType: "strength", custom: true });
    expect(ex.secondaryMuscles).toEqual(["calves"]);
  });

  it("track each kind the right way", () => {
    const kind = (k) => customExerciseFromRow({ ...sledRow, kind: k });
    expect(kind("bodyweight").trackingType).toBe("bodyweight");
    expect(kind("assisted").assisted).toBe(true);
    expect(kind("time").trackingType).toBe("time");
    const run = customExerciseFromRow({ ...sledRow, id: "2", name: "Prowler drag", kind: "distance" });
    setCustomExercises([run]);
    expect(setInputLabels(run.id, run.name)).toMatchObject({ weight: null, reps: "Metres" });
    expect(setText({ weightKg: 0, reps: 1500 }, run.id, run.name)).toBe("1,500 m");
  });

  it("show up in the library, swap and add once loaded, and stay private to the registry", () => {
    expect(exerciseById(sled().id)).toBeUndefined();
    setCustomExercises([sled()]);
    expect(exerciseById(sled().id)?.name).toBe("Prowler Drive");
    expect(allExercises()[0].name).toBe("Prowler Drive");
    expect(filterExercises({ query: "prowler" }).map((e) => e.name)).toEqual(["Prowler Drive"]);
    expect(filterExercises({ muscleGroup: "legs", equipment: "machine" }).some((e) => e.custom)).toBe(true);
    expect(swapAlternatives("leg-press", ["machine"], 30).some((e) => e.custom)).toBe(true);
    const day = { id: "d", dayLabel: "Mon", title: "Legs", estMinutes: 0, load: "moderate", exercises: [] };
    const w = addExercise(startWorkout({ id: "w", programme: { id: "free", deloadEvery: 6 }, day, date: "2026-12-11", week: 1, now: 0, ctx: ctx() }), sled(), ctx());
    expect(w.exercises[0]).toMatchObject({ name: "Prowler Drive", pickWeight: true });
  });

  it("are checked before saving", () => {
    const input = { name: "Bench Press", primaryMuscles: [], secondaryMuscles: [], equipment: "barbell", kind: "weight_reps" };
    expect(validateCustomExercise({ ...input, name: "Barbell bench press" }).name).toBe("That one is in the library already.");
    expect(validateCustomExercise({ ...input, name: "x" }).name).toBe("Give it a name.");
    expect(validateCustomExercise(input).primaryMuscles).toBe("Pick the main muscle it works.");
    setCustomExercises([sled()]);
    expect(validateCustomExercise({ ...input, name: "prowler drive", primaryMuscles: ["quads"] }).name).toBe("You have an exercise with that name.");
    expect(validateCustomExercise({ ...input, name: "prowler drive", primaryMuscles: ["quads"] }, sled().id).name).toBeUndefined();
    expect(customExerciseRow({ name: "  Prowler   Pull ", primaryMuscles: ["upper-back"], secondaryMuscles: ["upper-back", "biceps"], equipment: "machine", kind: "weight_reps" })).toEqual({ name: "Prowler Pull", primary_muscles: ["upper-back"], secondary_muscles: ["biceps"], equipment: "machine", kind: "weight_reps", cues: [] });
  });
});

describe("exercise library", () => {
  const bench = () => exerciseById("bench-press");
  const history = [
    { id: "a", date: "2026-12-01", week: 1, programmeId: "p", dayId: "d", title: "Upper", durationMin: 50, volumeKg: 0, prs: [], exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(40, 10, { setType: "warmup" }), set(80, 8), set(85, 5)] }] },
    { id: "b", date: "2026-12-08", week: 2, programmeId: "p", dayId: "d", title: "Upper", durationMin: 50, volumeKg: 0, prs: [], exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(82.5, 8), set(200, 3, { done: false })] }] },
  ];

  it("shows the best set, estimated 1RM and last done, from working sets only", () => {
    expect(exerciseStats(bench(), history, 30)).toEqual({ bestSet: "82.5 kg × 8", est1RM: 105, lastDone: "2026-12-08", sessions: 2 });
    expect(exerciseStats(bench(), [], 30)).toBeNull();
    // Under 18s get no max lifts: the best set shows, the estimated 1RM does not. An unknown age counts as under 18.
    expect(exerciseStats(bench(), history, 16)).toEqual({ bestSet: "82.5 kg × 8", est1RM: null, lastDone: "2026-12-08", sessions: 2 });
    expect(exerciseStats(bench(), history, 0)?.est1RM).toBeNull();
    expect(exerciseStats(bench(), history, 18)?.est1RM).toBe(105);
    expect([showsOneRepMax(17), showsOneRepMax(18), showsOneRepMax(Number.NaN)]).toEqual([false, true, false]);
  });

  it("never promises an under 18 an estimated 1RM in the words", async () => {
    const { t } = await import("../src/i18n.ts");
    expect(t("screens:library.id.notDoneYetYourBestSet")).not.toMatch(/1RM|max/i);
    expect(lastDoneText("2026-12-08", "2026-12-11")).toBe("Last done 8 Dec");
    expect(lastDoneText("2026-12-11", "2026-12-11")).toBe("Last done today");
  });

  it("names the muscles worked and how to do it", () => {
    expect(musclesWorked(bench()).primary).toEqual(["Chest"]);
    expect(howTo(bench()).general).toBe(false);
  });

  it("shows only the member's own cues for a custom exercise, never generic ones", () => {
    const none = howTo(sled());
    expect(none).toEqual({ cues: [], mistakes: [], general: false, own: true });
    const own = howTo(customExerciseFromRow({ ...sledRow, cues: ["Drive through the balls of your feet", "Arms locked"] }));
    expect(own.cues).toEqual(["Drive through the balls of your feet", "Arms locked"]);
    expect(own.own).toBe(true);
  });

  it("reads cues one per line, tidied, at most six", () => {
    expect(cuesFromText("- Brace first\n\n  arms   locked \nBrace first\n")).toEqual(["Brace first", "arms locked"]);
    expect(cuesFromText(Array.from({ length: 9 }, (_, i) => `Cue ${i}`).join("\n"))).toHaveLength(6);
    expect(customExerciseRow({ name: "Sled push", primaryMuscles: ["quadriceps"], secondaryMuscles: [], equipment: "machine", kind: "weight_reps", cues: [" Low hips ", ""] }).cues).toEqual(["Low hips"]);
  });

  it("has one exercise per name, and old ids of merged exercises still resolve", () => {
    // Run and Row come in two kinds, told apart by the distance, time or calories shown beside them.
    const names = EXERCISES.map((e) => [e.name.trim().toLowerCase(), countedIn(e)].filter(Boolean).join(" "));
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    expect(exerciseById("cable-lat-pulldown")?.id).toBe("lat-pulldown");
    expect(canonicalExerciseId("cable-lat-pulldown", "Lat pulldown")).toBe("lat-pulldown");
  });
});

describe("templates", () => {
  const entry = { exercises: [
    { exerciseId: "bench-press", name: "Barbell bench press", isLower: false, restSec: 150, sets: [set(40, 10, { setType: "warmup" }), set(80, 8), set(80, 7), set(80, 6, { done: false })] },
    { exerciseId: "lat-pulldown", name: "Lat pulldown", isLower: false, sets: [set(50, 12, { done: false })] },
  ] };

  it("save a finished workout's working sets", () => {
    expect(templateFromWorkout(entry)).toEqual([{ id: "bench-press", name: "Barbell bench press", sets: 2, reps: "7-8", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] }]);
  });

  it("say 1 set, not 1 sets", () => {
    expect(templateSummary({ exercises: [{ id: "bench-press", name: "Barbell bench press", sets: 1, reps: "8", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] }] })).toMatch(/^1 exercise · 1 set · about \d+ min$/);
  });

  it("save the workout on screen as planned, so one finished early still saves whole", () => {
    const day = { id: "d", dayLabel: "Mon", title: "Push", estMinutes: 0, load: "moderate", exercises: [{ id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] }] };
    const w = startWorkout({ id: "w", programme: { id: "p", deloadEvery: 6 }, day, date: "2026-12-11", week: 1, now: 0, ctx: ctx() });
    expect(templateFromLive(tickSet(w, w.exercises[0].sets[0].id, 1000))).toEqual([{ id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] }]);
  });

  it("start like a planned session, and the empty workout has nothing in it", () => {
    const t = { id: "t1", name: "Push day", exercises: templateFromWorkout(entry) };
    const day = templateDay(t);
    expect(day).toMatchObject({ id: "template-t1", title: "Push day", exercises: t.exercises });
    expect(templateSummary(t)).toBe("1 exercise · 2 sets · about " + day.estMinutes + " min");
    const w = startWorkout({ id: "w", programme: { id: "template", deloadEvery: 6 }, day, date: "2026-12-11", week: 1, now: 0, ctx: ctx() });
    expect(w.plannedSets).toBe(2);
    const empty = startWorkout({ id: "e", programme: { id: "free", deloadEvery: 6 }, day: EMPTY_DAY, date: "2026-12-11", week: 1, now: 0, ctx: ctx() });
    expect(empty.exercises).toEqual([]);
    expect(empty.plannedSets).toBe(0);
  });

  it("names and cleans templates", () => {
    const others = [{ id: "a", name: "Push day" }];
    expect(templateNameError("push day", others)).toBe("You have a template with that name.");
    expect(templateNameError("push day", others, "a")).toBeNull();
    expect(templateNameError(" ", others)).toBe("Give it a name.");
    expect(suggestTemplateName("Push day", others)).toBe("Push day 2");
    expect(cleanTemplateExercises([{ id: "x", name: "X", sets: 40, reps: "oops", targetRpe: 2, restSec: 9000 }, null, { name: "no id" }])).toEqual([{ id: "x", name: "X", sets: 10, reps: "8-12", targetRpe: 5, restSec: 600, isLower: false, alternatives: [] }]);
  });
});

describe("custom plan editor", () => {
  const ex = (id) => exerciseById(id);
  const build = () => {
    let p = blankPlan("custom-1", "My 3-day");
    const [a, b, c] = p.days.map((d) => d.id);
    p = addPlanExercise(p, a, ex("bench-press"));
    p = addPlanExercise(p, a, ex("ohp"));
    p = addPlanExercise(p, b, ex("back-squat"));
    p = addPlanExercise(p, c, ex("barbell-row"));
    return p;
  };

  it("builds days and sessions with sensible targets", () => {
    const p = build();
    expect(p.days.map((d) => d.dayLabel)).toEqual(["Mon", "Wed", "Fri"]);
    expect(p.days[0].exercises[0]).toMatchObject({ id: "bench-press", sets: 3, reps: "6-10", restSec: 150, targetRpe: 8 });
    expect(exerciseTargetText(p.days[1].exercises[0])).toBe("3 sets · 5-8 reps · 150 s rest · 2 RIR");
    expect(exerciseTargetText({ ...p.days[1].exercises[0], sets: 1 })).toBe("1 set · 5-8 reps · 150 s rest · 2 RIR");
  });

  it("edits sets, rep range, rest and RIR within limits", () => {
    let p = build();
    const id = p.days[0].id;
    p = updatePlanExercise(p, id, 0, { sets: 14, repsLow: 12, restSec: 700, rir: 1 });
    expect(p.days[0].exercises[0]).toMatchObject({ sets: 10, reps: "12", restSec: 600, targetRpe: 9 });
    p = updatePlanExercise(p, id, 0, { repsHigh: 8 });
    expect(p.days[0].exercises[0].reps).toBe("8");
    p = updatePlanExercise(p, id, 0, { repsHigh: 15 });
    expect(p.days[0].exercises[0].reps).toBe("8-15");
  });

  it("reorders exercises by drag and moves sessions between days", () => {
    let p = build();
    p = movePlanExercise(p, p.days[0].id, 0, 1);
    expect(p.days[0].exercises.map((e) => e.id)).toEqual(["ohp", "bench-press"]);
    const fri = p.days[2].id;
    p = setDayWeekday(p, fri, 1);
    // Friday's session moves to Monday; Monday's swaps to Friday.
    expect(p.days.map((d) => [d.dayLabel, d.exercises[0]?.id])).toEqual([["Mon", "barbell-row"], ["Wed", "back-squat"], ["Fri", "ohp"]]);
    p = addDay(p, 2);
    expect(p.days.map((d) => d.dayLabel)).toEqual(["Mon", "Tue", "Wed", "Fri"]);
    expect(planErrors(p)).toEqual(["Add an exercise to Tuesday’s session."]);
    p = removeDay(p, p.days[1].id);
    expect(planErrors(p)).toEqual([]);
  });

  it("warns, but never blocks, when a plan looks unbalanced", () => {
    let p = blankPlan("custom-2");
    p = addPlanExercise(p, p.days[0].id, ex("bench-press"));
    p = addPlanExercise(p, p.days[1].id, ex("ohp"));
    p = addPlanExercise(p, p.days[2].id, ex("db-bench-press"));
    const w = planWarnings(p);
    expect(w).toContain("No pulling work. Add a row or a pulldown to balance your pressing.");
    expect(w).toContain("No leg work. Add a squat, hinge or lunge.");
    expect(planErrors(p)).toEqual([]);
    expect(planWarnings(build())).toContain("Nothing for your hamstrings. Add a hinge such as a Romanian deadlift.");
  });

  it("counts custom exercises in the balance checks", () => {
    setCustomExercises([sled(), customExerciseFromRow({ ...sledRow, id: "3", name: "Rope pull", primary_muscles: ["lats"], secondary_muscles: [] })]);
    let p = blankPlan("custom-3");
    p = addPlanExercise(p, p.days[0].id, ex("bench-press"));
    p = addPlanExercise(p, p.days[1].id, exerciseById("custom-3"));
    p = addPlanExercise(p, p.days[2].id, exerciseById(sled().id));
    expect(planWarnings(p).some((x) => x.startsWith("No pulling"))).toBe(false);
    expect(planWarnings(p).some((x) => x.startsWith("No leg work"))).toBe(false);
  });

  it("finalises days in order with time and load, and copies a generated plan", () => {
    const p = finalisePlan(build());
    expect(p.daysPerWeek).toBe(3);
    expect(p.days[0].estMinutes).toBeGreaterThan(0);
    const copy = copyPlan(p, "custom-9", "Edited");
    expect(copy.days.map((d) => d.id)).toEqual(["custom-9-d1", "custom-9-d2", "custom-9-d3"]);
    expect(copy.name).toBe("Edited");
  });

  it("the engine still suggests weights for a custom plan", () => {
    const history = [{ id: "a", date: "2026-12-01", week: 1, programmeId: "x", dayId: "d", title: "U", durationMin: 50, volumeKg: 0, prs: [], exercises: [{ exerciseId: "bench-press", name: "Barbell bench press", isLower: false, sets: [set(80, 10), set(80, 10), set(80, 10)] }] }];
    const p = build();
    const pre = prefillSets(p.days[0].exercises[0], ctx({ history }));
    expect(pre.sets[0]).toEqual({ weightKg: 82.5, reps: 6 });
    expect(prefillSets(p.days[0].exercises[1], ctx({ history })).suggestion).toBe("Estimated from your bench press");
  });

  it("lists plans to switch between, latest version of each", () => {
    const row = (id, programme_id, source, version, is_active, created_at) => ({ id, programme_id, name: id, source, version, is_active, created_at, days_per_week: 3 });
    const choices = planChoices([
      row("g1", "tailored", "generated", 1, false, "2026-12-01"),
      row("g2", "tailored", "generated", 2, false, "2026-12-02"),
      row("c1", "custom-1", "custom", 1, true, "2026-12-05"),
      row("c0", "custom-0", "custom", 1, false, "2026-12-03"),
    ]);
    expect(choices.map((c) => [c.planId, c.active, c.label])).toEqual([["c1", true, "Your plan"], ["g2", false, "Made for you"], ["c0", false, "Your plan"]]);
  });
});
