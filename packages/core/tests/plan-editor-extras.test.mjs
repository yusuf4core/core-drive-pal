import { describe, expect, it } from "bun:test";
import { copyBlock, copyDay, copyTargets, setsAWeek, weekdayOfDay, youthRules } from "../src/plan-editor-extras.ts";
import { addPlanExercise, blankPlan, finalisePlan, planErrors, setDayWeekday, updatePlanExercise } from "../src/plan-editor.ts";
import { exerciseById } from "../src/exercises.ts";
import { estimateSessionMinutes, weightedSets } from "../src/training-plan.ts";
import { weeklySetsByMuscle } from "../src/advanced-training.ts";
import { RESOURCES } from "../src/language-files.ts";

const ex = (id) => {
  const e = exerciseById(id);
  if (!e) throw new Error(`no exercise ${id}`);
  return e;
};

/** Mon, Wed and Fri: Mon has bench and rows, Wed squats, Fri nothing yet. */
function plan() {
  let p = blankPlan("p1", "My plan");
  const [mon, wed] = p.days;
  p = addPlanExercise(p, mon.id, ex("bench-press"));
  p = addPlanExercise(p, mon.id, ex("barbell-row"));
  p = addPlanExercise(p, wed.id, ex("back-squat"));
  return p;
}

/** A session long enough to pass 60 minutes. */
function longPlan() {
  let p = plan();
  const mon = p.days[0].id;
  for (const id of ["ohp", "lat-pulldown", "db-bicep-curl", "cable-tricep-pushdown", "lateral-raise", "cable-chest-fly"]) p = addPlanExercise(p, mon, ex(id));
  for (let i = 0; i < p.days[0].exercises.length; i++) p = updatePlanExercise(p, mon, i, { sets: 4, restSec: 150 });
  return p;
}

describe("youth rules", () => {
  it("apply under 18 and when the age is not known", () => {
    expect(youthRules(15)).toBe(true);
    expect(youthRules(17)).toBe(true);
    expect(youthRules(0)).toBe(true);
    expect(youthRules(null)).toBe(true);
    expect(youthRules(undefined)).toBe(true);
    expect(youthRules(18)).toBe(false);
    expect(youthRules(40)).toBe(false);
  });
});

describe("copy a session to another day", () => {
  it("lists every other weekday, in the member's order, with the session it would replace", () => {
    const p = plan();
    const mon = p.days[0];
    const targets = copyTargets(p, mon.id, [7, 1, 2, 3, 4, 5, 6]);
    expect(targets.map((t) => t.weekday)).toEqual([7, 2, 3, 4, 5, 6]);
    expect(targets.find((t) => t.weekday === 3).replaces).toEqual({ id: p.days[1].id, title: p.days[1].title });
    expect(targets.find((t) => t.weekday === 4).replaces).toBe(null);
    expect(targets[0].name).toBe("Sunday");
    expect(copyTargets(p, "missing")).toEqual([]);
  });

  it("copies onto a rest day: same exercises, a new id, days in order", () => {
    const p = plan();
    const mon = p.days[0];
    const r = copyDay(p, mon.id, 4, 30);
    expect(r.ok).toBe(true);
    expect(r.replaced).toBe(null);
    expect(r.programme.days.map((d) => d.dayLabel)).toEqual(["Mon", "Wed", "Thu", "Fri"]);
    expect(r.programme.daysPerWeek).toBe(4);
    const copy = r.programme.days.find((d) => d.id === r.copyId);
    expect(copy.dayLabel).toBe("Thu");
    expect(copy.title).toBe(mon.title);
    expect(copy.exercises).toEqual(mon.exercises);
    expect(new Set(r.programme.days.map((d) => d.id)).size).toBe(4);
    expect(planErrors(r.programme)).toEqual(planErrors(p));
  });

  it("is a deep copy: editing the copy leaves the first session alone", () => {
    const p = plan();
    const mon = p.days[0];
    const r = copyDay(p, mon.id, 6, 30);
    const changed = updatePlanExercise(r.programme, r.copyId, 0, { sets: 6 });
    expect(changed.days.find((d) => d.id === mon.id).exercises[0].sets).toBe(3);
    expect(changed.days.find((d) => d.id === r.copyId).exercises[0].sets).toBe(6);
    r.programme.days.find((d) => d.id === r.copyId).exercises[0].alternatives.push("x");
    expect(mon.exercises[0].alternatives).toEqual([]);
  });

  it("replaces the session on a taken day, and says which", () => {
    const p = plan();
    const [mon, wed] = p.days;
    const r = copyDay(p, mon.id, 3, 30);
    expect(r.ok).toBe(true);
    expect(r.replaced.id).toBe(wed.id);
    expect(r.programme.days.length).toBe(3);
    expect(r.programme.days.some((d) => d.id === wed.id)).toBe(false);
    expect(r.programme.days.find((d) => d.dayLabel === "Wed").exercises).toEqual(mon.exercises);
    // Still one session a day.
    const labels = r.programme.days.map((d) => d.dayLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("never makes a duplicate id, even after days were moved and removed", () => {
    let p = plan();
    p = setDayWeekday(p, p.days[2].id, 7);
    const r1 = copyDay(p, p.days[0].id, 2, 30);
    const r2 = copyDay(r1.programme, p.days[0].id, 4, 30);
    const ids = r2.programme.days.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(r2.programme.days.length).toBe(5);
  });

  it("can fill all seven days and no more", () => {
    let p = plan();
    const mon = p.days[0].id;
    for (const wd of [2, 4, 6, 7]) p = copyDay(p, mon, wd, 30).programme;
    expect(p.days.length).toBe(7);
    // Every other day now holds a session, so a copy can only replace.
    expect(copyTargets(p, mon).every((t) => t.replaces !== null)).toBe(true);
    expect(copyDay(p, mon, 2, 30).programme.days.length).toBe(7);
  });

  it("refuses the same day, a day that is not a weekday, an empty session and a missing one", () => {
    const p = plan();
    const [mon, , fri] = p.days;
    expect(copyDay(p, mon.id, 1, 30)).toEqual({ ok: false, reason: "Pick a different day." });
    expect(copyDay(p, mon.id, 0, 30).ok).toBe(false);
    expect(copyDay(p, mon.id, 8, 30).ok).toBe(false);
    expect(copyDay(p, mon.id, 2.5, 30).ok).toBe(false);
    expect(copyDay(p, fri.id, 2, 30)).toEqual({ ok: false, reason: "Add an exercise first, then you can copy it." });
    expect(copyBlock(p, fri.id, 30)).toBe("Add an exercise first, then you can copy it.");
    expect(copyDay(p, "gone", 2, 30).ok).toBe(false);
  });

  it("under 18 (or age not known), a session over 60 minutes is not copied; an adult's is", () => {
    const p = longPlan();
    const mon = p.days[0];
    expect(estimateSessionMinutes(mon.exercises)).toBeGreaterThan(60);
    for (const age of [16, 17, 0, null]) {
      const r = copyDay(p, mon.id, 2, age);
      expect(r.ok).toBe(false);
      expect(r.reason).toContain("60 minutes");
    }
    expect(copyDay(p, mon.id, 2, 18).ok).toBe(true);
    // A short session copies at any age.
    expect(copyDay(plan(), plan().days[0].id, 2, 16).ok).toBe(true);
  });

  it("saves the way the editor saves: finalisePlan works the copy's time and load out", () => {
    const p = plan();
    const r = copyDay(p, p.days[0].id, 2, 30);
    const saved = finalisePlan(r.programme);
    const [mon, tue] = saved.days;
    expect(tue.estMinutes).toBe(mon.estMinutes);
    expect(tue.load).toBe(mon.load);
    expect(saved.daysPerWeek).toBe(4);
  });

  it("weekdayOfDay reads the day label", () => {
    expect(weekdayOfDay({ dayLabel: "Mon" })).toBe(1);
    expect(weekdayOfDay({ dayLabel: "Sun" })).toBe(7);
  });
});

describe("sets a week", () => {
  it("counts the way the plan engine counts, every group in a fixed order", () => {
    const p = plan();
    const s = setsAWeek(p, 30);
    expect(s.rows.map((r) => r.muscle)).toEqual(["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings", "glutes", "calves", "core"]);
    const engine = weightedSets(p.days.flatMap((d) => d.exercises.map((e) => ({ id: e.id, sets: e.sets }))));
    for (const r of s.rows) expect(r.sets).toBe(Math.round(engine[r.muscle] * 2) / 2);
    // The same numbers as Advanced mode's weekly sets per muscle.
    for (const w of weeklySetsByMuscle(p)) expect(s.rows.find((r) => r.muscle === w.muscle).sets).toBe(w.sets);
    expect(s.rows.find((r) => r.muscle === "chest").sets).toBe(3);
    expect(s.total).toBeGreaterThan(0);
  });

  it("updates as sets change and as a session is copied", () => {
    const p = plan();
    const before = setsAWeek(p, 30).rows.find((r) => r.muscle === "chest").sets;
    const more = updatePlanExercise(p, p.days[0].id, 0, { sets: 5 });
    expect(setsAWeek(more, 30).rows.find((r) => r.muscle === "chest").sets).toBe(before + 2);
    const copied = copyDay(p, p.days[0].id, 4, 30).programme;
    expect(setsAWeek(copied, 30).rows.find((r) => r.muscle === "chest").sets).toBe(before * 2);
  });

  it("adults see the coach's guide on the bigger groups only; the plan's own band wins", () => {
    const s = setsAWeek(plan(), 30);
    expect(s.guide).toEqual([12, 24]);
    expect(s.rows.filter((r) => r.guided).map((r) => r.muscle)).toEqual(["chest", "back", "shoulders", "quads", "hamstrings", "glutes"]);
    expect(s.scale).toBeGreaterThanOrEqual(24);
    expect(setsAWeek(plan(), 30, [10, 20]).guide).toEqual([10, 20]);
    expect(s.rows.find((r) => r.muscle === "chest").spoken).toBe("Chest, 3 sets a week. Guide 12 to 24.");
    expect(s.rows.find((r) => r.muscle === "biceps").spoken).not.toContain("Guide");
  });

  it("under 18 or with no age: counts only, no guide, no target anywhere", () => {
    for (const age of [15, 17, 0, null]) {
      const s = setsAWeek(plan(), age, [12, 24]);
      expect(s.guide).toBe(null);
      expect(s.rows.every((r) => !r.guided)).toBe(true);
      expect(s.rows.every((r) => !/guide|target|more/i.test(r.spoken))).toBe(true);
    }
  });

  it("reads as words for a screen reader", () => {
    const rows = setsAWeek(plan(), 16).rows;
    expect(rows.find((r) => r.muscle === "chest").spoken).toBe("Chest, 3 sets a week");
    expect(rows.find((r) => r.muscle === "calves").spoken).toBe("Calves, 0 sets a week");
  });

  it("an empty plan has nothing to count", () => {
    const s = setsAWeek(blankPlan("b"), 30);
    expect(s.total).toBe(0);
    expect(s.scale).toBeGreaterThan(0);
  });
});

describe("words", () => {
  const strings = JSON.stringify(RESOURCES["en-GB"].planExtras);
  it("are in their own namespace, with no jargon, no ideal and no health claims", () => {
    expect(strings).not.toMatch(/ideal|optimal|volume|hypertroph|superset|healthy|burn/i);
    expect(strings).not.toMatch(/—|'/);
  });
});
