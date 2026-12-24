import { describe, expect, it } from "bun:test";
import { COUNTS_SCALE, GUIDE_SCALE, copyBlock, copyDay, copyTargets, sessionName, setsAWeek, weekdayOfDay } from "../src/plan-editor-extras.ts";
import { addPlanExercise, blankPlan, editorChecks, finalisePlan, planErrors, planWarnings, removeDay, renameDay, setDayWeekday, updatePlanExercise } from "../src/plan-editor.ts";
import { buildEnginePlan, defaultPlanAnswers, strengthBand } from "../src/plan-engine.ts";
import { planReasoning } from "../src/train.ts";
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

/** A coach-built plan, as a beginner gets it: three sessions, every one called “Full body”, guide 8 to 10. */
function coachPlan(age = 30) {
  return buildEnginePlan({ ...defaultPlanAnswers(), age }, { today: "2026-12-21" }).programme;
}

describe("naming a session", () => {
  it("names it by its day when sessions share a name, as coach plans do", () => {
    const p = coachPlan();
    expect(new Set(p.days.map((d) => d.title)).size).toBe(1);
    expect(sessionName(p, p.days[0].id)).toBe("Monday’s session");
    const targets = copyTargets(p, p.days[0].id);
    expect(targets.find((t) => t.weekday === 3).replaces.name).toBe("Wednesday’s session");
  });

  it("adds the title only when it tells sessions apart", () => {
    let p = plan();
    expect(sessionName(p, p.days[0].id)).toBe(`Monday’s session (${p.days[0].title})`);
    p = renameDay(p, p.days[1].id, p.days[0].title);
    expect(sessionName(p, p.days[0].id)).toBe("Monday’s session");
    p = renameDay(p, p.days[2].id, " ");
    expect(sessionName(p, p.days[2].id)).toBe("Friday’s session");
    p = renameDay(p, p.days[2].id, "Friday");
    expect(sessionName(p, p.days[2].id)).toBe("Friday’s session");
    expect(sessionName(p, "gone")).toBe("");
  });

  it("the under-18 reason names the session by its day", () => {
    const p = longPlan();
    expect(copyBlock(p, p.days[0].id, 16)).toBe(`Under 18, sessions stop at 60 minutes. Make Monday’s session (${p.days[0].title}) shorter before you copy it.`);
  });
});

describe("copy a session to another day", () => {
  it("lists every other weekday, in the member's order, with the session it would replace", () => {
    const p = plan();
    const mon = p.days[0];
    const targets = copyTargets(p, mon.id, [7, 1, 2, 3, 4, 5, 6]);
    expect(targets.map((t) => t.weekday)).toEqual([7, 2, 3, 4, 5, 6]);
    expect(targets.find((t) => t.weekday === 3).replaces).toEqual({ id: p.days[1].id, title: p.days[1].title, name: `Wednesday’s session (${p.days[1].title})` });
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
    // Remove the first session: three are left (-d2, -d3, -d4), so the next free number by count is 4, which is taken.
    let q = plan();
    q = copyDay(q, q.days[0].id, 2, 30).programme;
    expect(q.days.map((d) => d.id).sort()).toEqual(["p1-d1", "p1-d2", "p1-d3", "p1-d4"]);
    q = removeDay(q, "p1-d1");
    const r3 = copyDay(q, "p1-d2", 4, 30);
    expect(r3.copyId).not.toBe("p1-d4");
    const after = r3.programme.days.map((d) => d.id);
    expect(new Set(after).size).toBe(after.length);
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

  it("under 18, a session over 60 minutes is not copied; an adult's is", () => {
    const p = longPlan();
    const mon = p.days[0];
    expect(estimateSessionMinutes(mon.exercises)).toBeGreaterThan(60);
    for (const age of [16, 17, 0]) {
      const r = copyDay(p, mon.id, 2, age);
      expect(r.ok).toBe(false);
      expect(r.reason).toContain("60 minutes");
    }
    expect(copyDay(p, mon.id, 2, 18).ok).toBe(true);
    // A short session copies at any age.
    expect(copyDay(plan(), plan().days[0].id, 2, 16).ok).toBe(true);
  });

  it("a copy never makes a plan Save stops: same checks as Save, for an adult and a 16 year old", () => {
    // Plans that Save lets through at each age: every copy that is allowed still saves.
    for (const age of [30, 16]) {
      for (const p of [plan(), coachPlan(age), ...(age >= 18 ? [longPlan()] : [])]) {
        const q = finalisePlan(p.days.some((d) => !d.exercises.length) ? removeDay(p, p.days.find((d) => !d.exercises.length).id) : p);
        expect(planErrors(q, age)).toEqual([]);
        for (const d of q.days) {
          for (let wd = 1; wd <= 7; wd++) {
            const r = copyDay(q, d.id, wd, age);
            if (r.ok) expect(planErrors(r.programme, age)).toEqual([]);
            else expect(["Pick a different day."]).toContain(r.reason);
          }
        }
      }
    }
  });

  it("under 18, counts timed cardio as Save does: a short estimate with an 80-minute run is not copied", () => {
    let p = removeDay(plan(), plan().days[2].id);
    const wed = p.days[1].id;
    p = addPlanExercise(p, wed, ex("run-minutes"));
    p = updatePlanExercise(p, wed, p.days[1].exercises.length - 1, { sets: 2, repsLow: 40, repsHigh: 40 });
    expect(estimateSessionMinutes(p.days[1].exercises)).toBeLessThan(60);
    expect(planErrors(p, 16).length).toBe(1);
    const r = copyDay(p, wed, 4, 16);
    expect(r).toEqual({ ok: false, reason: `Under 18, sessions stop at 60 minutes. Make Wednesday’s session (${p.days[1].title}) shorter before you copy it.` });
    // From 18 the run is fine, and the copy saves.
    const adult = copyDay(p, wed, 4, 30);
    expect(adult.ok).toBe(true);
    expect(planErrors(adult.programme, 30)).toEqual([]);
  });

  it("under 18, a session with too few reps or too hard is not copied, with Save's own reason", () => {
    let p = removeDay(plan(), plan().days[2].id);
    const mon = p.days[0].id;
    p = updatePlanExercise(p, mon, 0, { repsLow: 1, repsHigh: 2 });
    const saveSays = planErrors(p, 16);
    expect(saveSays.length).toBe(1);
    expect(copyDay(p, mon, 2, 16)).toEqual({ ok: false, reason: saveSays[0] });
    expect(copyBlock(p, mon, 16)).toBe(saveSays[0]);
    expect(copyDay(p, mon, 2, 30).ok).toBe(true);
    const hard = updatePlanExercise(removeDay(plan(), plan().days[2].id), mon, 1, { rir: 0 });
    expect(planErrors(hard, 16).length).toBe(1);
    expect(copyBlock(hard, mon, 16)).toBe(planErrors(hard, 16)[0]);
    expect(copyBlock(hard, mon, 30)).toBe(null);
  });

  it("while the age is not known, the under-18 limits hold, with a line that says it is waiting", () => {
    const long = longPlan();
    expect(copyBlock(long, long.days[0].id, null)).toBe("One moment, checking the limits for your age.");
    expect(copyDay(long, long.days[0].id, 2, null)).toEqual({ ok: false, reason: "One moment, checking the limits for your age." });
    expect(copyDay(long, long.days[0].id, 2, undefined).ok).toBe(false);
    // A session within every limit copies before the age is read.
    expect(copyBlock(plan(), plan().days[0].id, null)).toBe(null);
    expect(copyDay(plan(), plan().days[0].id, 2, null).ok).toBe(true);
  });

  it("a copy onto a neighbouring day shows the editor’s “both train your” line, naming the days, each once", () => {
    for (const age of [30, 16]) {
      const p = coachPlan(age);
      const wed = p.days[1];
      // The coach’s plan as it opened: nothing worth a look.
      expect(editorChecks(p, age, p).warnings).toEqual([]);
      let q = copyDay(p, wed.id, 4, age).programme;
      const one = editorChecks(q, age, p).warnings;
      expect(one).toHaveLength(1);
      expect(one[0]).toStartWith("Wednesday and Thursday both train your ");
      expect(one[0]).toEndWith("Leave a day between them if you can.");
      // Onto two days in a row: one line for each pair of days, never the same line twice.
      q = copyDay(q, wed.id, 5, age).programme;
      const w = editorChecks(q, age, p).warnings;
      expect(w.map((x) => x.split(" both ")[0])).toEqual(["Wednesday and Thursday", "Thursday and Friday", "Friday and Saturday"]);
      expect(new Set(w).size).toBe(w.length);
      expect(planWarnings(q, age)).toEqual(w);
    }
  });

  it("the copy sheet and the toast say plainly that a copy is for every week", async () => {
    const { t } = await import("../src/i18n.ts");
    expect(t("planExtras:copy.everyWeek")).toBe("Once you save, this changes your plan for every week, not just this one.");
    expect(t("planExtras:copy.done", { day: "Friday" })).toBe("Copied to Friday, every week from now. Save the plan to keep it.");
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

  it("counts an old, merged exercise id the way Advanced mode does", () => {
    let p = blankPlan("old");
    const day = p.days[0];
    p = { ...p, days: p.days.map((d) => (d.id === day.id ? { ...d, exercises: [{ ...ex("lat-pulldown"), id: "cable-lat-pulldown", name: "Cable lat pulldown", sets: 3 }] } : d)) };
    const s = setsAWeek(p, 30);
    expect(s.rows.find((r) => r.muscle === "back").sets).toBe(3);
    expect(s.rows.find((r) => r.muscle === "biceps").sets).toBe(1.5);
    expect(s.total).toBeGreaterThan(0);
    for (const w of weeklySetsByMuscle(p)) expect(s.rows.find((r) => r.muscle === w.muscle).sets).toBe(w.sets);
  });

  it("adults see the coach's guide on the bigger groups only; the plan's own band wins", () => {
    const s = setsAWeek(plan(), 30);
    expect(s.guide).toEqual([12, 24]);
    expect(s.rows.filter((r) => r.guided).map((r) => r.muscle)).toEqual(["chest", "back", "shoulders", "quads", "hamstrings", "glutes"]);
    expect(setsAWeek(plan(), 30, { band: [10, 20] }).guide).toEqual([10, 20]);
    expect(s.rows.find((r) => r.muscle === "chest").spoken).toBe("Chest, 3 sets a week. Guide 12 to 24.");
    expect(s.rows.find((r) => r.muscle === "biceps").spoken).not.toContain("Guide");
  });

  it("reads the guide exactly as “Why this plan” does, the band saved with the plan included", () => {
    const p = coachPlan();
    const saved = { targetBand: [8, 10] };
    // Nothing from the setup answers: the saved band.
    expect(setsAWeek(p, 30, { band: null, details: saved }).guide).toEqual([8, 10]);
    // The setup answers' band comes first, as in why-plan.tsx.
    expect(setsAWeek(p, 30, { band: [10, 14], details: saved }).guide).toEqual([10, 14]);
    for (const from of [{}, { band: null, details: saved }, { band: [10, 14], details: saved }, { band: strengthBand("build", "beginner", 30), details: null }]) {
      expect(setsAWeek(p, 30, from).guide).toEqual(planReasoning(p, { age: 30, details: from.details ?? null, band: from.band ?? null }).targetBand);
    }
  });

  it("with the guide, the scale is fixed at twice its top, so the marks never move while editing", () => {
    const p = coachPlan();
    const s = setsAWeek(p, 30, { band: [8, 10] });
    expect(s.scale).toBe(10 * GUIDE_SCALE);
    expect(s.rows.every((r) => r.sets < s.scale)).toBe(true);
    // Copied onto three more days: the scale (and so the marks at 8 and 10) stays where it was.
    let more = p;
    for (const wd of [2, 4, 5]) more = copyDay(more, p.days[0].id, wd, 30).programme;
    const m = setsAWeek(more, 30, { band: [8, 10] });
    expect(m.scale).toBe(s.scale);
    // A bar past the scale is drawn full; its number is still the real count.
    const over = m.rows.filter((r) => r.sets > m.scale);
    expect(over.length).toBeGreaterThan(0);
    for (const r of over) expect(r.shown).toBe(String(r.sets));
    // Another guide gives another fixed scale, the same way.
    expect(setsAWeek(p, 30, { band: [10, 14] }).scale).toBe(28);
  });

  it("counts only: a fixed scale, so the biggest muscle never fills its bar", () => {
    const p = coachPlan(16);
    const s = setsAWeek(p, 16);
    expect(s.scale).toBe(COUNTS_SCALE);
    expect(s.rows.every((r) => r.sets < s.scale)).toBe(true);
    let big = p;
    for (let i = 0; i < 4; i++) big = updatePlanExercise(big, big.days[0].id, 0, { sets: 10 });
    const b = setsAWeek(big, 16);
    expect(b.rows.every((r) => r.sets < b.scale)).toBe(true);
  });

  it("under 18 or with no age: counts only, no guide, no target anywhere", () => {
    for (const age of [15, 17, 0, null]) {
      const s = setsAWeek(plan(), age, [12, 24]);
      expect(s.guide).toBe(null);
      expect(s.rows.every((r) => !r.guided)).toBe(true);
      expect(s.rows.every((r) => !/guide|target|more/i.test(r.spoken))).toBe(true);
    }
  });

  it("reads as words for a screen reader, with the number on screen", () => {
    let p = plan();
    p = updatePlanExercise(p, p.days[0].id, 0, { sets: 1 });
    const rows = setsAWeek(p, 16).rows;
    expect(rows.find((r) => r.muscle === "chest").spoken).toBe("Chest, 1 set a week");
    expect(rows.find((r) => r.muscle === "calves").spoken).toBe("Calves, 0 sets a week");
    const shoulders = rows.find((r) => r.muscle === "shoulders");
    expect(shoulders.shown).toBe("0.5");
    expect(shoulders.spoken).toBe("Shoulders, 0.5 sets a week");
    const triceps = setsAWeek(plan(), 30).rows.find((r) => r.muscle === "triceps");
    expect(triceps.shown).toBe("1.5");
    expect(triceps.spoken).toBe("Triceps, 1.5 sets a week");
    for (const r of setsAWeek(coachPlan(), 30, { band: [8, 10] }).rows) expect(r.spoken).toContain(` ${r.shown} set`);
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
