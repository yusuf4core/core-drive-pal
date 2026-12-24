import { describe, expect, it } from "bun:test";
import { exerciseById } from "../src/exercises.ts";
import { addDays, layOutWeeks } from "../src/goal-phases.ts";
import { daysRange, defaultKit, EVENT_GOALS, goalWeek } from "../src/goal-plans.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, INJURIES } from "../src/plan-engine.ts";
import {
  addPlanExercise, blankPlan, copyPlan, editorChecks, NEIGHBOUR_MIN_SETS, planErrors, planWarnings, removePlanExercise, renameDay,
  setDayWeekday, updatePlanExercise,
} from "../src/plan-editor.ts";

// Worth a look in the plan editor shows only what the member’s own changes caused: a warning shows when it is true of
// the plan as edited and was not true of the plan as it opened. Two neighbouring days warn when the same main muscle
// gets 3 or more sets from lifts on both.

const ex = (id) => {
  const e = exerciseById(id);
  if (!e) throw new Error(`no exercise ${id}`);
  return e;
};
const base = defaultPlanAnswers();
const engine = (v, more = {}) =>
  buildEnginePlan({ ...base, ...v, age: 30, experience: "intermediate", equipment: "gym", sessionMinutes: 60, days: 4, ...more }, { today: "2026-12-14", startDate: "2026-12-14" }).programme;
/** What the editor shows for a plan opened from `opened` and changed into `p`. */
const shown = (p, opened, age = 30) => editorChecks(p, age, opened).warnings;
const dayOf = (p, label) => p.days.find((d) => d.dayLabel === label);
const neighbours = (w) => w.filter((s) => s.includes("both train your"));

/** Plan sessions on the given weekdays, each with the given exercises. */
function plan(days) {
  let p = blankPlan("own");
  p = { ...p, days: days.map(([label], i) => ({ id: `d${i}`, dayLabel: label, title: `Session ${i + 1}`, estMinutes: 0, load: "moderate", exercises: [] })) };
  days.forEach(([, ids], i) => { for (const id of ids) p = addPlanExercise(p, `d${i}`, ex(id)); });
  return p;
}
const LEGS_A = ["back-squat", "leg-press"];
const LEGS_B = ["split-squat", "leg-extension"];
const UPPER = ["bench-press", "barbell-row", "ohp", "lat-pulldown"];

describe("every untouched coach plan opens with nothing in Worth a look", () => {
  // The editor opens a copy of the plan. Comparing that copy (new ids and name) with the plan as built shows nothing,
  // for every goal and event, both ages, every experience level, kit and 2 to 7 days, and for the goal-plans.ts event
  // weeks. Sampled lengths keep each test well under a second. The second check is the rule alone, with nothing to
  // compare with: never a sentence twice.
  const variants = [
    ...["build", "perform", "maintain", "lean", "lose"].map((goal) => ({ name: goal, v: { goal } })),
    ...EVENT_IDS.map((id) => ({ name: `event ${id}`, v: { goal: "event", event: { id, date: "2027-03-20", level: {} } } })),
  ];
  for (const { name, v } of variants) {
    it(`${name}`, () => {
      const bad = [];
      let plans = 0;
      for (const age of [16, 30]) for (const experience of ["beginner", "intermediate", "advanced"]) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const sessionMinutes of [30, 90]) for (let days = 2; days <= 7; days++) {
        for (const today of v.goal === "event" ? ["2026-12-14", "2027-03-15"] : ["2026-12-14"]) {
          const built = buildEnginePlan({ ...base, ...v, age, experience, equipment, sessionMinutes, days }, { today, startDate: "2026-12-14" }).programme;
          const opened = copyPlan(built, "edit");
          plans++;
          const w = shown(opened, built, age);
          const all = planWarnings(opened, age);
          if (w.length || new Set(all).size !== all.length) bad.push({ age, experience, equipment, sessionMinutes, days, today, w, all });
        }
      }
      expect(bad).toEqual([]);
      expect(plans).toBe(v.goal === "event" ? 432 : 216);
    }, 10_000);
  }
  const start = "2027-01-04";
  const event = addDays(start, 23 * 7 + 5);
  const weeks = (() => {
    const seen = new Map();
    for (const missed of [[], [3], [12, 13], [18]]) {
      const past = missed.length ? Array.from({ length: Math.max(...missed) }, (_, i) => ({ planned: 4, done: missed.includes(i + 1) ? 0 : 4 })) : [];
      for (const w of layOutWeeks(start, event, past)) {
        const key = `${w.phase}:${Math.min(2, w.step)}:${w.light}:${w.missedBefore}`;
        if (!seen.has(key)) seen.set(key, w);
      }
    }
    return [...seen.values()];
  })();
  for (const goal of EVENT_GOALS) {
    it(`${goal} event plan, every phase`, () => {
      const bad = [];
      for (const age of [16, 30]) for (const experience of ["beginner", "advanced"]) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const injuries of [[], [INJURIES[0]]]) {
        for (const ownDays of goal === "boxing-camp" ? [[], [2, 4]] : [[]]) {
          const [lo, hi] = daysRange(goal, ownDays.length);
          for (let days = lo; days <= hi; days++) {
            const c = { goal, eventDate: event, startDate: start, days, kit: defaultKit(goal, equipment), ownDays, preferences: { experience, equipment, minutes: 60, injuries }, age };
            for (const w of weeks) {
              const built = goalWeek(c, w);
              const all = planWarnings(copyPlan(built, "edit"), age);
              const got = shown(copyPlan(built, "edit"), built, age);
              if (got.length || new Set(all).size !== all.length) bad.push({ age, experience, equipment, days, week: w.phase, got });
            }
          }
        }
      }
      expect(bad).toEqual([]);
    }, 10_000);
  }
});

describe("neighbouring days", () => {
  it("the 6-day Push, Pull, Legs plan: Push next to Pull never warns, even with nothing to compare with", () => {
    const p = engine({ goal: "build" }, { days: 6 });
    expect(p.days.map((d) => `${d.dayLabel} ${d.title}`)).toEqual(["Mon Push", "Tue Pull", "Wed Legs", "Thu Push", "Fri Pull", "Sat Legs"]);
    expect(neighbours(planWarnings(p, 30))).toEqual([]);
    expect(shown(copyPlan(p, "edit"), p)).toEqual([]);
  });

  it("a member’s own Push next to Pull does not warn", () => {
    const opened = plan([["Mon", ["bench-press", "ohp", "skullcrusher"]], ["Thu", ["barbell-row", "lat-pulldown", "db-bicep-curl"]], ["Sat", LEGS_A]]);
    const p = setDayWeekday(opened, "d1", 2);
    expect(neighbours(planWarnings(p))).toEqual([]);
    expect(shown(p, opened)).toEqual([]);
  });

  it("two leg days a member makes neighbours: one line, once, naming the days", () => {
    const opened = engine({ goal: "build" }, { days: 4 });
    expect(opened.days.map((d) => `${d.dayLabel} ${d.title}`)).toEqual(["Mon Upper", "Tue Lower", "Thu Upper", "Sat Lower"]);
    expect(shown(opened, opened)).toEqual([]);
    const p = setDayWeekday(opened, dayOf(opened, "Sat").id, 3);
    expect(shown(p, opened)).toEqual(["Tuesday and Wednesday both train your legs and glutes. Leave a day between them if you can."]);
    // Put back, the line goes.
    expect(shown(setDayWeekday(p, dayOf(p, "Wed").id, 6), opened)).toEqual([]);
  });

  it("needs 3 sets on the same muscle on both days", () => {
    expect(NEIGHBOUR_MIN_SETS).toBe(3);
    const opened = plan([["Mon", ["back-squat"]], ["Wed", ["leg-press"]], ["Fri", UPPER]]);
    let p = setDayWeekday(opened, "d1", 2);
    expect(neighbours(shown(p, opened))).toEqual(["Monday and Tuesday both train your legs and glutes. Leave a day between them if you can."]);
    p = updatePlanExercise(p, "d1", 0, { sets: 2 });
    expect(neighbours(shown(p, opened))).toEqual([]);
  });

  it("leaves out conditioning, timed work and core", () => {
    const opened = plan([["Mon", LEGS_A], ["Wed", ["wall-ball", "sled-push-distance", "run-minutes", "dead-bug"]], ["Fri", UPPER]]);
    expect(neighbours(planWarnings(setDayWeekday(opened, "d1", 2)))).toEqual([]);
  });

  it("two pairs are two lines, each once, and Sunday sits next to the next Monday", () => {
    const opened = plan([["Mon", LEGS_A], ["Wed", UPPER], ["Fri", LEGS_B], ["Sun", ["hack-squat"]]]);
    expect(neighbours(planWarnings(opened))).toEqual(["Sunday and Monday both train your legs. Leave a day between them if you can."]);
    const p = setDayWeekday(opened, "d2", 2);
    // With nothing to compare with, both pairs, each once.
    expect(neighbours(planWarnings(p))).toEqual([
      "Monday and Tuesday both train your legs and glutes. Leave a day between them if you can.",
      "Sunday and Monday both train your legs. Leave a day between them if you can.",
    ]);
    // Compared with the plan as it opened, only the pair the member made.
    expect(shown(p, opened)).toEqual(["Monday and Tuesday both train your legs and glutes. Leave a day between them if you can."]);
  });

  it("neighbouring core or calf days give no line", () => {
    const core = ["cable-crunch", "bicycle-crunch", "russian-twist", "pallof-press"];
    const calves = ["calf-raise", "seated-calf-raise"];
    for (const ids of [core, calves]) {
      const opened = plan([["Mon", ids], ["Wed", ids], ["Fri", UPPER]]);
      const p = setDayWeekday(opened, "d1", 2);
      expect(neighbours(planWarnings(p))).toEqual([]);
      expect(shown(p, opened)).toEqual([]);
    }
  });

  it("three muscles are joined by the list words: commas, then “and”", () => {
    const opened = plan([["Mon", UPPER], ["Wed", UPPER], ["Sat", LEGS_A]]);
    const p = setDayWeekday(opened, "d1", 2);
    expect(shown(p, opened)).toEqual(["Monday and Tuesday both train your chest, back and shoulders. Leave a day between them if you can."]);
  });

  it("every muscle is named, never “and 2 more”", () => {
    const all = ["back-squat", "hip-thrust", "bench-press", "barbell-row", "ohp", "bb-bicep-curl"];
    const opened = plan([["Mon", all], ["Wed", all], ["Sat", UPPER]]);
    const p = setDayWeekday(opened, "d1", 2);
    expect(shown(p, opened)).toEqual(["Monday and Tuesday both train your legs, glutes, chest, back, shoulders and arms. Leave a day between them if you can."]);
  });

  it("names only the muscle the member’s change added", () => {
    const opened = plan([["Mon", ["back-squat", "bench-press"]], ["Tue", ["leg-press"]], ["Thu", UPPER]]);
    expect(neighbours(planWarnings(opened))).toEqual(["Monday and Tuesday both train your legs and glutes. Leave a day between them if you can."]);
    const p = addPlanExercise(opened, "d1", ex("incline-db"));
    expect(shown(p, opened)).toEqual(["Monday and Tuesday both train your chest. Leave a day between them if you can."]);
  });
});

describe("only what the member’s own changes caused", () => {
  it("a running plan opens with nothing, though it has no leg work", () => {
    const p = engine({ goal: "event", event: { id: "5k", date: "2027-03-20", level: {} } }, { days: 2, sessionMinutes: 30, experience: "beginner", age: 16 });
    expect(planWarnings(p, 16)).toContain("No leg work. Add a squat, hinge or lunge.");
    expect(shown(copyPlan(p, "edit"), p, 16)).toEqual([]);
  });

  it("removing all leg work from a strength plan shows No leg work", () => {
    const opened = engine({ goal: "build" }, { days: 3 });
    let p = opened;
    for (const d of p.days) for (let i = d.exercises.length - 1; i >= 0; i--) if (exerciseById(d.exercises[i].id)?.isLower) p = removePlanExercise(p, d.id, i);
    expect(shown(p, opened)).toContain("No leg work. Add a squat, hinge or lunge.");
  });

  it("a plan built from empty shows every warning, as before", () => {
    const opened = blankPlan("new");
    let p = opened;
    for (const id of ["bench-press", "ohp", "incline-db"]) p = addPlanExercise(p, p.days[0].id, ex(id));
    expect(shown(p, opened)).toEqual(planWarnings(p));
    expect(shown(p, opened)).toEqual(["No pulling work. Add a row or a pulldown to balance your pressing.", "No leg work. Add a squat, hinge or lunge."]);
    // With nothing to compare with, every warning, as on main.
    expect(editorChecks(p, 30, null).warnings).toEqual(planWarnings(p));
  });

  it("renaming the plan or a session never makes an old warning look new", () => {
    let opened = plan([["Mon", LEGS_A], ["Tue", LEGS_B], ["Thu", ["bench-press", "ohp"]]]);
    for (let i = 0; i < 2; i++) opened = updatePlanExercise(opened, "d0", i, { sets: 10, restSec: 300 });
    expect(planWarnings(opened).length).toBeGreaterThanOrEqual(3);
    const p = renameDay({ ...opened, name: "Renamed" }, "d0", "Leg day");
    expect(shown(p, opened)).toEqual([]);
  });

  it("moving a pair that already sat together onto other days is the member’s change", () => {
    const opened = plan([["Mon", LEGS_A], ["Tue", LEGS_B], ["Thu", UPPER]]);
    let p = setDayWeekday(opened, "d1", 4);
    p = setDayWeekday(p, "d0", 3);
    p = setDayWeekday(p, "d2", 1);
    expect(neighbours(shown(p, opened))).toEqual(["Wednesday and Thursday both train your legs and glutes. Leave a day between them if you can."]);
  });

  it("changes nothing that blocks Save, at any age", () => {
    const opened = plan([["Mon", LEGS_A], ["Wed", LEGS_B], ["Fri", UPPER]]);
    const p = setDayWeekday(opened, "d1", 2);
    for (const age of [16, 17, 30, null]) {
      expect(editorChecks(p, age, opened).errors).toEqual(planErrors(p, age));
      expect(editorChecks(p, age, opened).errors).toEqual(editorChecks(p, age, null).errors);
    }
  });
});
