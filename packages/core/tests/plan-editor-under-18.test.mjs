import { describe, expect, it } from "bun:test";
import { exerciseById, EXERCISES } from "../src/exercises.ts";
import { t } from "../src/i18n.ts";
import { addDays, layOutWeeks } from "../src/goal-phases.ts";
import { daysRange, defaultKit, EVENT_GOALS, goalWeek } from "../src/goal-plans.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, INJURIES, SESSION_LENGTHS, YOUTH_MAX_MINUTES, YOUTH_MAX_RPE, YOUTH_MIN_PLAN_REPS } from "../src/plan-engine.ts";
import {
  addPlanExercise, blankPlan, copyPlan, editorChecks, exerciseLimits, reasonsShown, saveCheck, stepperBounds, stepperNote, LIMITS, planErrors, planWarnings, removePlanExercise, sessionMinutes, sessionTooLong, updatePlanExercise,
  youthPlan, youthPlanErrors,
} from "../src/plan-editor.ts";
import { estimateSessionMinutes } from "../src/training-plan.ts";
import { copyDay } from "../src/plan-editor-extras.ts";

/**
 * A plan as the editor opens it for an under 18, with the time checked for real: no error, every session’s saved
 * minutes and its time line within 60, none red or with the over-60 note, and every session can be copied to a free
 * day (a copy is a new session, checked from its own items and its source’s warm-up). An opened plan alone checks no
 * time, as an unchanged session never stops Save, so these are what carry the 60-minute check.
 */
function editorProblems(prog, age) {
  const problems = [...youthPlanErrors(prog, age, prog)];
  const checks = editorChecks(prog, age, prog);
  for (const d of prog.days) {
    const line = checks.session(d);
    if (d.estMinutes > YOUTH_MAX_MINUTES || line.minutes > YOUTH_MAX_MINUTES || line.tooLong || line.note) problems.push(`${d.dayLabel} ${d.title}: saved ${d.estMinutes}, shows ${line.minutes}${line.note ? `, ${line.note}` : ""}`);
    const used = new Set(prog.days.map((x) => x.dayLabel));
    const free = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].findIndex((l) => !used.has(l));
    if (free >= 0 && d.exercises.length) {
      const copy = copyDay(prog, d.id, free + 1, age, prog);
      if (!copy.ok) problems.push(`${d.dayLabel} ${d.title}: copy refused, ${copy.reason}`);
    }
  }
  return problems;
}

// The plan editor keeps the limits the engine gives an under 18: sessions within 60 minutes, lifting sets of 3 reps or
// more, and at least 2 reps in reserve. From 18 nothing changes.

const ex = (id) => {
  const e = exerciseById(id);
  if (!e) throw new Error(`no exercise ${id}`);
  return e;
};

/** Three sessions, each well inside every limit. */
function shortPlan() {
  let p = blankPlan("u18");
  p = addPlanExercise(p, p.days[0].id, ex("back-squat"));
  p = addPlanExercise(p, p.days[0].id, ex("bench-press"));
  p = addPlanExercise(p, p.days[1].id, ex("barbell-row"));
  p = addPlanExercise(p, p.days[2].id, ex("rdl"));
  return p;
}

/** Monday’s session made long: 7 exercises of 6 sets with 2 minutes’ rest. */
function longPlan() {
  let p = shortPlan();
  const mon = p.days[0].id;
  for (const id of ["ohp", "lat-pulldown", "leg-press", "incline-db", "cable-seated-row"]) p = addPlanExercise(p, mon, ex(id));
  for (let i = 0; i < p.days[0].exercises.length; i++) p = updatePlanExercise(p, mon, i, { sets: 6, restSec: 120 });
  return p;
}

const ADULT_AGES = [18, 19, 25, 40, 70];

describe("under 18: no session over 60 minutes", () => {
  it("blocks saving a session estimated over 60 minutes at 16 and 17, naming the day", () => {
    const p = longPlan();
    const min = estimateSessionMinutes(p.days[0].exercises);
    expect(min).toBeGreaterThan(YOUTH_MAX_MINUTES);
    expect(YOUTH_MAX_MINUTES).toBe(60);
    for (const age of [16, 17]) {
      expect(planErrors(p, age)).toEqual([`Monday’s session would take about ${min} min. At your age, sessions stay within 60 min. Take something out.`]);
      expect(sessionTooLong(p.days[0], age)).toBe(true);
      expect(sessionTooLong(p.days[1], age)).toBe(false);
    }
  });

  it("lets a session of exactly 60 minutes through", () => {
    let p = shortPlan();
    const mon = p.days[0].id;
    // Add sets until the estimate passes 60, then step back one.
    let sets = 1;
    while (estimateSessionMinutes(updatePlanExercise(p, mon, 0, { sets: sets + 1, restSec: 60 }).days[0].exercises) <= 60 && sets < 10) sets++;
    p = updatePlanExercise(p, mon, 0, { sets, restSec: 60 });
    expect(estimateSessionMinutes(p.days[0].exercises)).toBeLessThanOrEqual(60);
    expect(planErrors(p, 16)).toEqual([]);
  });

  it("counts a long run’s minutes on top of the lifting, so it cannot hide in a short estimate", () => {
    let p = shortPlan();
    const wed = p.days[1].id;
    p = addPlanExercise(p, wed, ex("run-minutes"));
    const at = p.days[1].exercises.length - 1;
    p = updatePlanExercise(p, wed, at, { sets: 2, repsLow: 40, repsHigh: 40 });
    const run = p.days[1].exercises[at];
    // The estimate alone says under 60; the run asks for 80, and its rest between the two, on top of the row.
    expect(estimateSessionMinutes(p.days[1].exercises)).toBeLessThan(60);
    const total = estimateSessionMinutes([p.days[1].exercises[0]]) + Math.ceil(80 + run.restSec / 60);
    expect(sessionMinutes(p.days[1])).toBe(total);
    expect(planErrors(p, 16)).toEqual([`Wednesday’s session would take about ${total} min. At your age, sessions stay within 60 min. Take something out.`]);
    // From 18 nothing blocks.
    expect(planErrors(p, 18)).toEqual([]);
  });

  it("leaves out the 90-minute advice under 18, where the error says it", () => {
    let p = longPlan();
    const mon = p.days[0].id;
    for (let i = 0; i < p.days[0].exercises.length; i++) p = updatePlanExercise(p, mon, i, { sets: 8, restSec: 180 });
    expect(estimateSessionMinutes(p.days[0].exercises)).toBeGreaterThan(90);
    expect(planWarnings(p, 30).some((w) => w.includes("Most sessions work best under 75"))).toBe(true);
    expect(planWarnings(p, 16).some((w) => w.includes("Most sessions work best under 75"))).toBe(false);
    expect(planErrors(p, 16).some((e) => e.startsWith("Monday’s session would take about"))).toBe(true);
  });
});

describe("under 18: no heavy singles or doubles, no sets to failure", () => {
  it("blocks 1 or 2 reps on a lifting set, and takes 3", () => {
    const p = shortPlan();
    const mon = p.days[0].id;
    expect(YOUTH_MIN_PLAN_REPS).toBe(3);
    for (const low of [1, 2]) {
      const q = updatePlanExercise(p, mon, 0, { repsLow: low, repsHigh: low });
      expect(planErrors(q, 16)).toEqual(["Monday: at your age, sets stay at 3 reps or more. Raise the reps on Back squat."]);
      expect(planErrors(q, 18)).toEqual([]);
    }
    // A range is judged by its low end.
    expect(planErrors(updatePlanExercise(p, mon, 0, { repsLow: 2, repsHigh: 5 }), 17)).toHaveLength(1);
    expect(planErrors(updatePlanExercise(p, mon, 0, { repsLow: 3, repsHigh: 5 }), 17)).toEqual([]);
  });

  it("blocks fewer than 2 reps in reserve on a lifting set, and takes 2", () => {
    const p = shortPlan();
    const mon = p.days[0].id;
    expect(YOUTH_MAX_RPE).toBe(8);
    for (const rir of [0, 1]) {
      const q = updatePlanExercise(p, mon, 1, { rir });
      expect(planErrors(q, 16)).toEqual(["Monday: at your age, leave at least 2 reps in reserve on Barbell bench press."]);
      expect(planErrors(q, 18)).toEqual([]);
    }
    expect(planErrors(updatePlanExercise(p, mon, 1, { rir: 2 }), 16)).toEqual([]);
  });

  it("judges a half-point effort by the reps in reserve the stepper shows", () => {
    const p = shortPlan();
    const withRpe = (rpe) => ({ ...p, days: p.days.map((d, i) => (i === 0 ? { ...d, exercises: d.exercises.map((e, j) => (j === 1 ? { ...e, targetRpe: rpe } : e)) } : d)) });
    // RPE 8.5 shows as 2 in reserve, so it is not called too hard. 8.6 shows as 1, and is.
    expect(youthPlanErrors(withRpe(8.5), 16)).toEqual([]);
    expect(youthPlanErrors(withRpe(8.6), 16)).toEqual(["Monday: at your age, leave at least 2 reps in reserve on Barbell bench press."]);
    // An effort past the scale is still too hard; one below it is not.
    expect(youthPlanErrors(withRpe(11), 16)).toHaveLength(1);
    expect(youthPlanErrors(withRpe(0), 16)).toEqual([]);
  });

  it("says one line a session for each rule, naming up to three exercises", () => {
    let p = longPlan();
    const mon = p.days[0].id;
    // Two with too few reps, five too hard.
    for (const i of [0, 1]) p = updatePlanExercise(p, mon, i, { repsLow: 1, repsHigh: 2 });
    for (const i of [2, 3, 4, 5, 6]) p = updatePlanExercise(p, mon, i, { rir: 1 });
    p = updatePlanExercise(p, p.days[1].id, 0, { rir: 0 });
    const errors = youthPlanErrors(p, 16);
    expect(errors).toHaveLength(4);
    expect(errors[1]).toBe("Monday: at your age, sets stay at 3 reps or more. Raise the reps on Back squat and Barbell bench press.");
    expect(errors[2]).toMatch(/^Monday: at your age, leave at least 2 reps in reserve on [^,]+, [^,]+, [^,]+ and 2 more\.$/);
    expect(errors[3]).toBe("Wednesday: at your age, leave at least 2 reps in reserve on Barbell row.");
  });

  it("does not judge timed or distance work by reps", () => {
    let p = shortPlan();
    const fri = p.days[2].id;
    p = addPlanExercise(p, fri, ex("front-plank"));
    p = addPlanExercise(p, fri, ex("run-minutes"));
    const n = p.days[2].exercises.length;
    p = updatePlanExercise(p, fri, n - 2, { repsLow: 1, repsHigh: 1 });
    p = updatePlanExercise(p, fri, n - 1, { repsLow: 2, repsHigh: 2 });
    expect(planErrors(p, 16)).toEqual([]);
  });
});

describe("the steppers stop at the under-18 limits", () => {
  it("gives a lifting set 3 reps and 2 in reserve at the bottom under 18", () => {
    for (const age of [16, 17]) {
      expect(exerciseLimits(ex("back-squat"), age)).toEqual({ ...LIMITS, reps: [3, 50], rir: [2, 5] });
    }
  });

  it("gives timed work and every adult exactly the limits from before", () => {
    expect(exerciseLimits(ex("front-plank"), 16)).toBe(LIMITS);
    expect(exerciseLimits(ex("run-minutes"), 16)).toBe(LIMITS);
    for (const age of [...ADULT_AGES, null]) expect(exerciseLimits(ex("back-squat"), age)).toBe(LIMITS);
  });
});

describe("unknown age", () => {
  it("keeps the editor as it was while the profile loads (null), and fails safe on an unreadable age", () => {
    const p = longPlan();
    expect(youthPlan(null)).toBe(false);
    expect(youthPlan(undefined)).toBe(false);
    expect(planErrors(p, null)).toEqual(planErrors(p));
    expect(planErrors(p)).toEqual([]);
    // 0 is what ageOn gives with no birthday; NaN an unreadable one. Both count as under 18, as isYouth in body-metrics.
    expect(youthPlan(0)).toBe(true);
    expect(youthPlan(Number.NaN)).toBe(true);
    expect(planErrors(p, 0)).toHaveLength(1);
    expect([15, 16, 17, 17.9, 18, 18.1].map(youthPlan)).toEqual([true, true, true, true, false, false]);
  });
});

describe("what the editor screen gets from the age (editorChecks, saveCheck, stepperBounds)", () => {
  const over = () => updatePlanExercise(longPlan(), longPlan().days[0].id, 1, { rir: 0, repsLow: 1, repsHigh: 2 });

  it("under 18: Save shows the reasons, the time is red and the steppers stop at the limits", () => {
    const p = over();
    const c = editorChecks(p, 16);
    expect(c.ageKnown).toBe(true);
    expect(c.errors).toEqual(planErrors(p, 16));
    expect(c.errors.length).toBeGreaterThan(0);
    expect(c.warnings).toEqual(planWarnings(p, 16));
    expect(c.session(p.days[0])).toMatchObject({ minutes: sessionMinutes(p.days[0]), tooLong: true });
    expect(c.limits(p.days[0].exercises[0])).toEqual(exerciseLimits(p.days[0].exercises[0], 16));
    expect(c.limits(p.days[0].exercises[0]).rir[0]).toBe(2);
    expect(saveCheck(c)).toBe("fix");
    expect(saveCheck(editorChecks(shortPlan(), 17))).toBe("save");
  });

  it("from 18: exactly what the editor did before, and the same plan saves", () => {
    const p = over();
    for (const age of ADULT_AGES) {
      const c = editorChecks(p, age);
      expect(c.errors).toEqual(planErrors(p));
      expect(c.warnings).toEqual(planWarnings(p));
      expect(c.session(p.days[0])).toMatchObject({ minutes: estimateSessionMinutes(p.days[0].exercises), tooLong: false });
      expect(c.limits(p.days[0].exercises[0])).toBe(LIMITS);
      expect(saveCheck(c)).toBe("save");
    }
  });

  it("while the age is unknown, shows what it did before but Save waits for the profile", () => {
    const p = over();
    const c = editorChecks(p, null);
    expect(c.ageKnown).toBe(false);
    expect(c.errors).toEqual(planErrors(p));
    expect(c.session(p.days[0]).tooLong).toBe(false);
    expect(saveCheck(c)).toBe("wait");
    expect(saveCheck(editorChecks(shortPlan(), null))).toBe("wait");
    // Errors any member must fix still come first.
    expect(saveCheck(editorChecks({ ...shortPlan(), name: " " }, null))).toBe("fix");
    // The words for it.
    expect(t("plan:planEditor.oneMomentTryAgain")).toBe("One moment, try again.");
  });

  it("says “over 60” in the time line in words under 18, and keeps the line from before otherwise", () => {
    const p = over();
    expect(editorChecks(p, 16).session(p.days[0]).caption).toMatch(/^\d+ sets · about \d+ min, over 60$/);
    expect(editorChecks(shortPlan(), 16).session(shortPlan().days[0]).caption).toBe(t("screens:plan.edit.setAboutMin", { count: 6, estimateSessionMinutes: sessionMinutes(shortPlan().days[0]) }));
    for (const age of [...ADULT_AGES, null]) {
      const d = p.days[0];
      expect(editorChecks(p, age).session(d).caption).toBe(t("screens:plan.edit.setAboutMin", { count: d.exercises.reduce((n, e) => n + e.sets, 0), estimateSessionMinutes: estimateSessionMinutes(d.exercises) }));
    }
  });

  it("shows Before you save on open under 18 when a limit is broken; otherwise only after Save, as before", () => {
    const p = over();
    expect(reasonsShown(editorChecks(p, 16), false)).toBe(true);
    expect(reasonsShown(editorChecks(shortPlan(), 16), false)).toBe(false);
    for (const age of [...ADULT_AGES, null]) {
      expect(reasonsShown(editorChecks({ ...p, name: " " }, age), false)).toBe(false);
      expect(reasonsShown(editorChecks({ ...p, name: " " }, age), true)).toBe(true);
      expect(reasonsShown(editorChecks(p, age), true)).toBe(false);
    }
    // An under 18 with only a missing name sees it after Save, as everyone does.
    expect(reasonsShown(editorChecks({ ...shortPlan(), name: " " }, 16), false)).toBe(false);
    expect(reasonsShown(editorChecks({ ...shortPlan(), name: " " }, 16), true)).toBe(true);
  });

  it("says why a stepper stopped at an under-18 floor, and nothing otherwise", () => {
    const lift = ex("back-squat");
    const young = stepperBounds(lift, exerciseLimits(lift, 16));
    expect(stepperNote("reps", 3, young)).toBe("3 reps or more at your age.");
    expect(stepperNote("reps", 2, young)).toBe("3 reps or more at your age.");
    expect(stepperNote("reps", 4, young)).toBeNull();
    expect(stepperNote("rir", 2, young)).toBe("At least 2 reps in reserve at your age.");
    expect(stepperNote("rir", 3, young)).toBeNull();
    for (const age of [...ADULT_AGES, null]) {
      const b = stepperBounds(lift, exerciseLimits(lift, age));
      for (const v of [0, 1, 2, 3]) {
        expect(stepperNote("reps", v, b)).toBeNull();
        expect(stepperNote("rir", v, b)).toBeNull();
      }
    }
    const metres = EXERCISES.find((x) => x.unit === "metres");
    expect(stepperNote("reps", 1, stepperBounds(metres, exerciseLimits(metres, 16)))).toBeNull();
    expect(stepperNote("reps", 1, stepperBounds(lift, LIMITS))).toBeNull();
  });

  it("gives each stepper the row’s limits; distances keep 1 to 10,000 at any age", () => {
    const lift = ex("back-squat");
    expect(stepperBounds(lift, exerciseLimits(lift, 16))).toEqual({ sets: [1, 10], reps: [3, 50], restSec: [0, 600], rir: [2, 5] });
    expect(stepperBounds(lift, exerciseLimits(lift, 30))).toEqual({ sets: [1, 10], reps: [1, 50], restSec: [0, 600], rir: [0, 5] });
    const metres = EXERCISES.find((x) => x.unit === "metres");
    expect(metres).toBeDefined();
    expect(stepperBounds(metres, exerciseLimits(metres, 16)).reps).toEqual([1, 10000]);
  });
});

describe("a plan already over a limit", () => {
  it("opens untouched and can be brought down step by step", () => {
    let p = longPlan();
    const mon = p.days[0].id;
    p = updatePlanExercise(p, mon, 0, { repsLow: 1, repsHigh: 1, rir: 0 });
    const before = structuredClone(p);
    const errors = planErrors(p, 16);
    expect(errors).toHaveLength(3);
    // Checking changes nothing: the plan is never changed on its own.
    expect(p).toEqual(before);
    expect(exerciseLimits(p.days[0].exercises[0], 16).reps[0]).toBe(3);
    // The member fixes each one: reps up, effort down, then a shorter session.
    p = updatePlanExercise(p, mon, 0, { repsLow: 3, repsHigh: 5 });
    p = updatePlanExercise(p, mon, 0, { rir: 2 });
    expect(planErrors(p, 16)).toHaveLength(1);
    while (sessionTooLong(p.days[0], 16)) p = removePlanExercise(p, mon, p.days[0].exercises.length - 1);
    expect(planErrors(p, 16)).toEqual([]);
  });
});

describe("adults see no change but the time line", () => {
  it("gives exactly what the editor gave before, for every age from 18; the time line counts timed work in full", () => {
    let odd = longPlan();
    const mon = odd.days[0].id;
    odd = updatePlanExercise(odd, mon, 0, { repsLow: 1, repsHigh: 1, rir: 0 });
    for (let i = 1; i < odd.days[0].exercises.length; i++) odd = updatePlanExercise(odd, mon, i, { sets: 10, restSec: 300 });
    odd = addPlanExercise(odd, odd.days[1].id, ex("run-minutes"));
    odd = updatePlanExercise(odd, odd.days[1].id, odd.days[1].exercises.length - 1, { sets: 10, repsLow: 50, repsHigh: 50 });
    for (const p of [shortPlan(), longPlan(), odd, blankPlan("empty")]) {
      for (const age of ADULT_AGES) {
        expect(planErrors(p, age)).toEqual(planErrors(p));
        expect(planWarnings(p, age)).toEqual(planWarnings(p));
        expect(youthPlanErrors(p, age)).toEqual([]);
        for (const d of p.days) {
          // A session of lifting only is the estimate, as before. One with timed work (the run below) counts its
          // minutes in full: the one change from 18, where the old sum read a run as about 2 minutes.
          const timed = d.exercises.some((e) => e.id === "run-minutes");
          if (!timed) expect(sessionMinutes(d)).toBe(estimateSessionMinutes(d.exercises));
          else expect(sessionMinutes(d)).toBeGreaterThan(estimateSessionMinutes(d.exercises) + 400);
          expect(sessionTooLong(d, age)).toBe(false);
          expect(editorChecks(p, age, null).session(d).tooLong).toBe(false);
        }
      }
    }
    // The over-90 advice still shows from 18.
    expect(planWarnings(odd, 30).some((w) => w.includes("Most sessions work best under 75"))).toBe(true);
  });
});

describe("every plan the engine makes for a 16 or 17 year old passes the editor’s checks", () => {
  // One test per goal and per event plan (hybrid race, functional fitness, combat, powerlifting and the rest), each
  // across both ages, both experience levels, gym and bodyweight, every session length and 2, 4 or 6 days. Event plans
  // are built 14, 5 and 1 weeks out, so every phase is covered. Failures are collected and checked once per test.
  const base = defaultPlanAnswers();
  const variants = [
    ...["build", "perform", "maintain", "lean", "lose"].map((goal) => ({ name: goal, v: { goal } })),
    ...EVENT_IDS.map((id) => ({ name: `event ${id}`, v: { goal: "event", event: { id, date: "2027-03-20", level: {} } } })),
  ];
  for (const { name, v } of variants) {
    it(`${name}: so an under 18 is only stopped by their own edits`, () => {
      const broken = [];
      let plans = 0;
      for (const age of [16, 17]) for (const experience of ["beginner", "advanced"]) for (const equipment of ["gym", "bodyweight"]) for (const sessionMinutes of SESSION_LENGTHS) for (const days of [2, 4, 6]) {
        for (const today of v.goal === "event" ? ["2026-12-14", "2027-02-15", "2027-03-15"] : ["2026-12-14"]) {
          const p = buildEnginePlan({ ...base, ...v, age, experience, equipment, sessionMinutes, days }, { today, startDate: "2026-12-14" });
          plans++;
          const errors = editorProblems(p.programme, age);
          if (errors.length) broken.push({ age, experience, equipment, sessionMinutes, days, today, errors });
        }
      }
      expect(broken).toEqual([]);
      expect(plans).toBe(v.goal === "event" ? 360 : 120);
    }, 10_000);
  }
  // Event plans from goal-plans.ts (hybrid race, functional fitness, boxing fight camp) open in the editor too. A week's
  // sessions depend on its phase, its step in the phase (every length and count stops growing by step 2), a light
  // week, the weeks missed just before it and its volume, and the week number only through the benchmarks (every 4
  // weeks). So the weeks tested are every distinct mix of those, taken from real 24-week plans laid out with no weeks
  // missed and with 1 or 2 weeks missed in each phase. Minutes are 60: from 45 every under-18 cap is 60 minutes, the
  // longest a session can be, and shorter caps only make sessions shorter. Kit is the default for each equipment.
  const goalWeeks = (() => {
    const start = "2027-01-04";
    const event = addDays(start, 23 * 7 + 5);
    const misses = [[], [3], [3, 4], [12], [12, 13], [18], [18, 19], [23]];
    const seen = new Map();
    for (const missed of misses) {
      const past = missed.length ? Array.from({ length: Math.max(...missed) }, (_, i) => ({ planned: 4, done: missed.includes(i + 1) ? 0 : 4 })) : [];
      for (const w of layOutWeeks(start, event, past)) {
        const key = `${w.phase}:${Math.min(2, w.step)}:${w.light}:${w.missedBefore}:${w.volume}:${w.week % 4}`;
        if (!seen.has(key)) seen.set(key, w);
      }
    }
    return { start, event, weeks: [...seen.values()] };
  })();
  for (const goal of EVENT_GOALS) for (const age of [16, 17]) {
    it(`${goal} event plan, age ${age}: every phase and missed-week state passes`, () => {
      const broken = [];
      let weeks = 0;
      for (const experience of ["beginner", "intermediate", "advanced"]) for (const equipment of ["gym", "dumbbells", "bodyweight"]) for (const injuries of [[], ...INJURIES.map((i) => [i])]) {
        for (const ownDays of goal === "boxing-camp" ? [[], [2, 4]] : [[]]) {
          const [lo, hi] = daysRange(goal, ownDays.length);
          for (let days = lo; days <= hi; days++) {
            const c = { goal, eventDate: goalWeeks.event, startDate: goalWeeks.start, days, kit: defaultKit(goal, equipment), ownDays, preferences: { experience, equipment, minutes: 60, injuries }, age };
            for (const w of goalWeeks.weeks) {
              weeks++;
              const week = goalWeek(c, w);
              const errors = editorProblems(week, age);
              if (errors.length) broken.push({ experience, equipment, injuries, ownDays, days, week: w, errors });
            }
          }
        }
      }
      expect(broken).toEqual([]);
      expect(weeks).toBeGreaterThan(1000);
    }, 10_000);
  }
  it("the event weeks tested reach every phase, a light week and 1 and 2 missed weeks", () => {
    const ws = goalWeeks.weeks;
    for (const phase of ["base", "build", "peak", "taper"]) expect(ws.some((w) => w.phase === phase)).toBe(true);
    expect(ws.some((w) => w.light)).toBe(true);
    expect(ws.some((w) => w.missedBefore === 1)).toBe(true);
    expect(ws.some((w) => w.missedBefore === 2)).toBe(true);
    expect(ws.some((w) => w.step >= 2 && w.phase === "build")).toBe(true);
  });
  it("the copy the editor opens passes too", () => {
    for (const age of [16, 17]) for (const v of variants) {
      const p = buildEnginePlan({ ...base, ...v.v, age, sessionMinutes: 60, days: 4 }, { today: "2027-03-15", startDate: "2026-12-14" });
      const copy = copyPlan(p.programme, "edit");
      expect({ name: v.name, age, errors: editorProblems(copy, age) }).toEqual({ name: v.name, age, errors: [] });
    }
  });
});
