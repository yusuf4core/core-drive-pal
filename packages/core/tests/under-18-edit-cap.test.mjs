// Under 18, a hand edit or a coach change never takes a session over 60 minutes (CLAUDE.md), and a day with lifting and
// cardio counts as one session: the lifting and the run add up. One sum does it everywhere (session-minutes.ts): the plan
// editor’s time line and check, coach Apply’s check, the minutes a saved plan keeps (which the session screen shows) and
// the coach’s view of the plan. Adults’ limits are untouched.
import { describe, expect, it } from "bun:test";
import { applyPlanChange, usablePlanChanges } from "../src/coach.ts";
import { coachContextLines } from "../src/coach-prompt.ts";
import { exerciseById } from "../src/exercises.ts";
import { goalPlanId, goalPlanState, KIT } from "../src/goal-plans.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, RUNNING_LEVELS, YOUTH_MAX_MINUTES } from "../src/plan-engine.ts";
import { addPlanExercise, copyPlan, editorChecks, finalisePlan, planErrors, removePlanExercise, sessionMinutes, updatePlanExercise } from "../src/plan-editor.ts";
import { itemMinutes, readRound, sessionTotalMinutes, timedItemMinutes, UNREADABLE_YOUTH_MINUTES } from "../src/session-minutes.ts";
import { estimateSessionMinutes } from "../src/training-plan.ts";

const LONG = 120_000;
const START = "2026-12-28";
const DAY_MS = 864e5;
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const GOALS = ["build", "perform", "maintain", "lean", "lose"];

/** Every plan the engine builds for the cell: every goal and event, 2 to 6 days, every weekly distance, 30, 45 and 60. */
function* plans(age, { weeks = [1, 8, 14, 20], goals = null } = {}) {
  const eventDate = addDays(START, 7 * 20 + 5);
  for (const goal of [...GOALS.filter((g) => age >= 18 || g !== "lose"), ...EVENT_IDS].filter((g) => !goals || goals.includes(g))) for (const days of [2, 3, 4, 5, 6]) for (const running of RUNNING_LEVELS) for (const minutes of [30, 45, 60]) {
    const isEvent = EVENT_IDS.includes(goal);
    for (const w of isEvent ? weeks : [1]) {
      const a = { ...defaultPlanAnswers(), age, goal: isEvent ? "event" : goal, event: isEvent ? { id: goal, date: eventDate, level: {} } : null, days, runningLevel: running, sessionMinutes: minutes };
      yield { cell: { age, goal, days, running, minutes, week: w }, plan: buildEnginePlan(a, { today: addDays(START, (w - 1) * 7), startDate: START }) };
    }
  }
}

/** A day with lifting and cardio on it, as the engine built it: its parts say how many minutes each takes. */
const combined = (plan) => plan.week.filter((w) => w.session && w.parts.some((p) => p.kind === "strength") && w.parts.some((p) => p.kind !== "strength"));
const isTimed = (e) => timedItemMinutes(e) !== null;

/** The session’s length worked out apart from session-minutes.ts: the engine’s cardio parts plus the lifting estimate now. */
const engineTruth = (w, exercises) => w.parts.filter((p) => p.kind !== "strength").reduce((n, p) => n + p.minutes, 0) + estimateSessionMinutes(exercises.filter((e) => !isTimed(e)));

/** A timed item’s minutes, apart from session-minutes.ts: its rounds of “N min” (or N on a minutes exercise) and the rest between. */
const ownTimed = (e) => {
  // The top of a range: “20-30” on a run is up to 30 minutes.
  const n = Number(/(\d+)\D*$/.exec(e.reps)?.[1]);
  return e.sets * n + (e.sets - 1) * (e.restSec / 60);
};
/**
 * A changed combined day’s real length, apart from session-minutes.ts: the engine’s cardio parts, moved by however
 * much each timed item changed, plus the lifting estimate of what is lifted now.
 */
const changedTruth = (w, before, after) => {
  const timed = (list) => list.filter(isTimed).reduce((n, e) => n + ownTimed(e), 0);
  const lifts = after.filter((e) => !isTimed(e));
  return Math.ceil(w.parts.filter((p) => p.kind !== "strength").reduce((n, p) => n + p.minutes, 0) + timed(after) - timed(before) + (lifts.length ? estimateSessionMinutes(lifts) : 0) - 1e-9);
};

describe("one sum, the same as the session screen shows", () => {
  it("reads a timed item as its minutes: each round, and the rest between rounds", () => {
    const item = (id, sets, reps, restSec = 0) => ({ id, name: id, sets, reps, targetRpe: 7, restSec, isLower: true, alternatives: [] });
    expect(timedItemMinutes(item("run-minutes", 1, "45 min"))).toBe(45);
    expect(timedItemMinutes(item("back-squat", 3, "8-10"))).toBeNull();
    expect(itemMinutes([item("run-minutes", 1, "45 min")])).toBe(45);
    // Six 2-minute efforts with 90 s between: 12 + 5 x 1.5.
    expect(itemMinutes([item("run-minutes", 6, "2 min", 90)])).toBe(20);
    // Lifting keeps its estimate, warm-up included, and the run adds on.
    const lift = item("back-squat", 3, "8-10", 120);
    expect(itemMinutes([item("run-minutes", 1, "45 min"), lift])).toBe(estimateSessionMinutes([lift]) + 45);
    // A minutes exercise with a plain number, as the editor’s stepper writes it.
    expect(exerciseById("run-minutes").unit).toBe("minutes");
    expect(itemMinutes([item("run-minutes", 2, "40", 60)])).toBe(81);
    // A range on a minutes exercise counts its top.
    expect(itemMinutes([item("run-minutes", 1, "30-50")])).toBe(50);
    // A change is rounded once, at the end: 6 rounds of 4 minutes with 90 s between (31.5) saved as 47, then a 7th
    // round (37) adds 5.5 minutes, so 52.5 is 53, not 52.
    const day = (sets) => ({ id: "d", estMinutes: 47, exercises: [item("run-minutes", sets, "4 min", 90)] });
    expect(sessionTotalMinutes(day(7), day(6))).toBe(53);
  });

  it("a change to sets or rest keeps a timed item’s minutes (conditioning rounds stay “1 min”, not 1 rep)", () => {
    const rounds = { id: "conditioning-round", name: "Conditioning round", sets: 8, reps: "1 min", targetRpe: 8, restSec: 90, isLower: true, alternatives: [] };
    const p = { id: "p", goal: "perform", name: "P", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "d", dayLabel: "Mon", title: "Conditioning", estMinutes: 30, load: "high", exercises: [rounds] }] };
    for (const patch of [{ sets: 6 }, { restSec: 60 }, { rir: 2 }]) expect(updatePlanExercise(p, "d", 0, patch).days[0].exercises[0].reps).toBe("1 min");
    // Fewer rounds is shorter, never longer.
    expect(sessionMinutes(updatePlanExercise(p, "d", 0, { sets: 6 }).days[0], p)).toBe(25);
    // Lifting reps are written as before.
    const squat = { ...rounds, id: "back-squat", reps: "8-10" };
    expect(updatePlanExercise({ ...p, days: [{ ...p.days[0], exercises: [squat] }] }, "d", 0, { sets: 4 }).days[0].exercises[0].reps).toBe("8-10");
  });

  it("an unchanged plan-engine session is exactly the minutes it was saved with, at every age (session screen, Train, timer)", () => {
    let n = 0;
    const off = [];
    const known = new Set();
    for (const age of [16, 30]) for (const { cell, plan } of plans(age, { weeks: [1, 14] })) for (const d of plan.programme.days) {
      n++;
      const counted = sessionTotalMinutes(d);
      if (counted === d.estMinutes) continue;
      // The one engine session saved at its own lifting estimate with work the estimate reads as lifting: its row
      // calories count, so it reads 2 minutes longer, never shorter.
      if (d.estMinutes === estimateSessionMinutes(d.exercises) && counted > d.estMinutes) known.add(`${cell.goal} ${d.title}: ${counted} not ${d.estMinutes}`);
      else off.push(`${JSON.stringify(cell)} ${d.title}: ${counted} not ${d.estMinutes}`);
    }
    expect(n).toBeGreaterThan(20_000);
    expect(off).toEqual([]);
    expect([...known]).toEqual(["functional-fitness Mixed conditioning: 36 not 34"]);
  }, LONG);

  it("and so is an event plan’s session (hybrid race, functional fitness, fight camp), its own estimate kept", () => {
    const off = [];
    for (const age of [16, 30]) for (const goal of ["hybrid-race", "functional-fitness", "boxing-camp"]) for (const days of [2, 3, 4, 5]) for (const kit of [[...KIT], ["weights"], []]) for (const w of [0, 6, 12]) {
      const config = { goal, eventDate: addDays(START, 7 * 16 + 5), startDate: START, days, kit, ownDays: goal === "boxing-camp" ? [2] : [], preferences: { experience: "intermediate", equipment: kit.length > 1 ? "gym" : kit.length ? "dumbbells" : "bodyweight", minutes: 60, injuries: [] }, age };
      goalPlanId(config);
      for (const d of goalPlanState(config, [], addDays(START, w * 7)).programme.days) if (sessionTotalMinutes(d) !== d.estMinutes) off.push(`${goal} ${d.title}: ${sessionTotalMinutes(d)} not ${d.estMinutes}`);
    }
    expect(off).toEqual([]);
  });

  it("a saved edit keeps what the change really adds (finalisePlan), so the session screen agrees with the editor", () => {
    const plan = buildEnginePlan({ ...defaultPlanAnswers(), age: 30, goal: "perform", days: 3 }, { today: START, startDate: START });
    const opened = copyPlan(plan.programme, "edit");
    const day = opened.days.find((d) => d.title === "Full body + Easy run");
    const lift = day.exercises.findIndex((e) => !isTimed(e));
    const edited = updatePlanExercise(opened, day.id, lift, { sets: 4 });
    const saved = finalisePlan(edited, opened).days.find((d) => d.id === day.id);
    expect(saved.estMinutes).toBe(sessionMinutes(edited.days.find((d) => d.id === day.id), opened));
    expect(saved.estMinutes).toBe(engineTruth(plan.week.find((w) => w.session?.id === plan.programme.days.find((d) => d.title === day.title).id), saved.exercises));
    // On main the run counted as about 2 minutes once saved: a 58-minute session showed as about 40.
    expect(saved.estMinutes).toBeGreaterThan(estimateSessionMinutes(saved.exercises) + 15);
    // An unchanged session keeps its minutes through a save.
    for (const d of finalisePlan(opened, opened).days) expect(d.estMinutes).toBe(opened.days.find((x) => x.id === d.id).estMinutes);
  });

  it("a plan saved before this sum (its minutes the old estimate) counts what its items add up to", () => {
    const plan = buildEnginePlan({ ...defaultPlanAnswers(), age: 16, goal: "perform", days: 3 }, { today: START, startDate: START });
    const day = plan.programme.days.find((d) => d.title === "Full body + Easy run");
    const old = { ...day, estMinutes: estimateSessionMinutes(day.exercises) };
    expect(old.estMinutes).toBeLessThan(45);
    expect(sessionTotalMinutes(old)).toBe(day.estMinutes);
  });
});

describe("the case the review found", () => {
  // A 16 year old on Get fitter for sport, 3 days: Saturday is “Full body + Easy run”, 58 minutes.
  const plan = buildEnginePlan({ ...defaultPlanAnswers(), age: 16, goal: "perform", days: 3 }, { today: START, startDate: START });
  const day = plan.programme.days.find((d) => d.title === "Full body + Easy run");
  const week = plan.week.find((w) => w.session?.id === day.id);

  it("is 58 minutes: 38 of lifting and a 20-minute run", () => {
    expect(day.estMinutes).toBe(58);
    expect(week.parts.map((p) => [p.kind, p.minutes])).toEqual([["strength", 38], ["easy-run", 20]]);
  });

  it("coach Apply: raising each lift to 4 sets is refused, with the coach’s words, once it would pass 60", () => {
    let prog = plan.programme;
    const refused = [];
    day.exercises.forEach((e, i) => {
      if (isTimed(e)) return;
      const r = applyPlanChange(prog, { kind: "sets", dayId: day.id, index: i, from: e.id, sets: 4, why: "More work." }, 16);
      if (r.ok) prog = r.programme;
      else refused.push(r.reason);
      expect(sessionMinutes(prog.days.find((d) => d.id === day.id), plan.programme)).toBeLessThanOrEqual(YOUTH_MAX_MINUTES);
    });
    expect(refused.length).toBeGreaterThan(0);
    expect(new Set(refused)).toEqual(new Set(["Under 18s keep sessions within 60 minutes."]));
    // The coach function only offers changes that pass the same check.
    const offered = usablePlanChanges(plan.programme, day.exercises.map((e, i) => ({ kind: "sets", dayId: day.id, index: i, from: e.id, sets: 4, why: "More work." })), 16);
    expect(offered).toEqual([]);
  });

  it("the editor: the time line says over 60 and Save is stopped with the editor’s words", () => {
    const opened = copyPlan(plan.programme, "edit");
    const d0 = opened.days.find((d) => d.title === day.title);
    let p = opened;
    d0.exercises.forEach((e, i) => {
      if (!isTimed(e)) p = updatePlanExercise(p, d0.id, i, { sets: 4 });
    });
    const now = p.days.find((d) => d.id === d0.id);
    const minutes = sessionMinutes(now, opened);
    expect(minutes).toBe(engineTruth(week, now.exercises));
    expect(minutes).toBeGreaterThan(70);
    const checks = editorChecks(p, 16, opened);
    expect(checks.session(now)).toMatchObject({ minutes, tooLong: true });
    expect(checks.session(now).caption).toMatch(/about \d+ min, over 60$/);
    expect(checks.errors).toContain(`Saturday’s session runs about ${minutes} min. At your age, sessions stay within 60 min, so take something out.`);
  });

  it("one lift to 4 sets: main’s editor and coach let it through; now both stop it", () => {
    const opened = copyPlan(plan.programme, "edit");
    const d0 = opened.days.find((d) => d.title === day.title);
    const i = d0.exercises.findIndex((e) => !isTimed(e));
    const p = updatePlanExercise(opened, d0.id, i, { sets: 4 });
    const now = p.days.find((d) => d.id === d0.id);
    // What main counted: the editor the longer of the estimate and the run, the coach the estimate alone.
    expect(Math.max(estimateSessionMinutes(now.exercises), 20)).toBeLessThanOrEqual(60);
    expect(sessionMinutes(now, opened)).toBe(engineTruth(week, now.exercises));
    expect(sessionMinutes(now, opened)).toBeGreaterThan(60);
    expect(planErrors(p, 16, opened)).toHaveLength(1);
    expect(applyPlanChange(plan.programme, { kind: "sets", dayId: day.id, index: i, from: d0.exercises[i].id, sets: 4, why: "x" }, 16).ok).toBe(false);
  });
});

describe("under 18: no accepted change leaves a combined session over 60", () => {
  // Every change the coach can send for every item of every combined day the engine builds at 16 and 17 (every goal and
  // event, 2 to 6 days, every weekly distance, 30, 45 and 60 minutes, event weeks 1, 8, 14 and 20): sets 1 to 10, rest
  // 0 to 600 s, reps, removing it, and every lift raised to 4 sets one after another, as a member taps Apply on each.
  // The same changes made by hand in the editor: Save is allowed only when every session is 60 or less. A day the
  // engine already made over 60 (fixed in the plan engine, PR 193) may only get shorter.
  const tally = { days: 0, changes: 0, accepted: 0, refused: 0, editorSaves: 0, editorStopped: 0, overBefore: 0 };
  const bad = [];

  const check = (cell, prog, dayId, change, opened, w) => {
    const before = prog.days.find((d) => d.id === dayId);
    const first = opened.days.find((d) => d.id === dayId);
    const was = changedTruth(w, first.exercises, before.exercises);
    const r = applyPlanChange(prog, change, cell.age);
    tally.changes++;
    if (!r.ok) {
      tally.refused++;
      return prog;
    }
    tally.accepted++;
    const after = r.programme.days.find((d) => d.id === dayId);
    const now = changedTruth(w, first.exercises, after.exercises);
    if (now > YOUTH_MAX_MINUTES && now > was) bad.push(`coach ${JSON.stringify(cell)} ${before.title} ${change.kind} ${change.from}: ${was} -> ${now}`);
    if (sessionTotalMinutes(after, before) !== now) bad.push(`coach counts ${sessionTotalMinutes(after, before)} for ${now}: ${JSON.stringify(cell)} ${before.title} ${change.kind} ${change.from}`);
    // The editor, from the plan as it opened, agrees on the same plan.
    if (sessionMinutes(after, opened) !== now && opened === prog) bad.push(`editor and coach disagree ${JSON.stringify(cell)} ${before.title}`);
    return r.programme;
  };

  const editor = (cell, opened, p, w) => {
    const errors = planErrors(p, cell.age, opened);
    const day = p.days.find((d) => d.id === w.session.id);
    const truth = changedTruth(w, opened.days.find((d) => d.id === day.id).exercises, day.exercises);
    if (errors.length) tally.editorStopped++;
    else {
      tally.editorSaves++;
      if (truth > YOUTH_MAX_MINUTES && truth > w.session.estMinutes) bad.push(`editor saves ${truth}: ${JSON.stringify(cell)} ${day.title}`);
      // What is saved is that figure, which the session screen then shows.
      const saved = finalisePlan(p, opened).days.find((d) => d.id === day.id);
      if (saved.estMinutes !== truth) bad.push(`editor saved ${saved.estMinutes} for ${truth}: ${JSON.stringify(cell)} ${day.title}`);
    }
  };

  it("every goal and event, at 16 and 17", () => {
    for (const age of [16, 17]) for (const { cell, plan } of plans(age)) {
      const prog = plan.programme;
      for (const w of combined(plan)) {
        tally.days++;
        const day = prog.days.find((d) => d.id === w.session.id);
        if (day.estMinutes > YOUTH_MAX_MINUTES) tally.overBefore++;
        day.exercises.forEach((e, index) => {
          const base = { dayId: day.id, index, from: e.id, why: "Change." };
          for (const sets of [1, 2, 3, 4, 6, 10]) check(cell, prog, day.id, { ...base, kind: "sets", sets }, prog, w);
          for (const restSec of [0, 120, 300, 600]) check(cell, prog, day.id, { ...base, kind: "rest", restSec }, prog, w);
          check(cell, prog, day.id, { ...base, kind: "reps", low: 12, high: 15 }, prog, w);
          if (isTimed(e)) check(cell, prog, day.id, { ...base, kind: "reps", low: 30, high: 50 }, prog, w);
          check(cell, prog, day.id, { ...base, kind: "remove" }, prog, w);
          // The editor, by hand: the same sets and rest, one at a time.
          for (const patch of [{ sets: 4 }, { sets: 10 }, { restSec: 600 }]) editor(cell, prog, updatePlanExercise(prog, day.id, index, patch), w);
        });
        editor(cell, prog, removePlanExercise(prog, day.id, 0), w);
        // Every lift to 4 sets, Apply tapped on each in turn.
        let now = prog;
        day.exercises.forEach((e, index) => {
          if (!isTimed(e)) now = check(cell, now, day.id, { dayId: day.id, index, from: e.id, kind: "sets", sets: 4, why: "More." }, prog, w);
        });
        if (day.estMinutes <= YOUTH_MAX_MINUTES && changedTruth(w, day.exercises, now.days.find((d) => d.id === day.id).exercises) > YOUTH_MAX_MINUTES) bad.push(`chain ${JSON.stringify(cell)} ${day.title}`);
        let byHand = prog;
        day.exercises.forEach((e, index) => {
          if (!isTimed(e)) byHand = updatePlanExercise(byHand, day.id, index, { sets: 4 });
        });
        editor(cell, prog, byHand, w);
      }
    }
    console.log(`under-18 edit cap: ${JSON.stringify(tally)}`);
    expect(tally.days).toBeGreaterThan(1000);
    expect(tally.refused).toBeGreaterThan(0);
    expect(tally.editorStopped).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  }, LONG);
});

describe("under 18: rounds of timed work keep the warm-up they were planned with", () => {
  // Intervals, hill runs, tempo rides, swim intervals and conditioning: the engine counts a warm-up the items do not show
  // (15 easy minutes around a 10K’s 4-minute efforts). More rounds are worked out from the saved minutes, apart from
  // session-minutes.ts: the saved minutes plus each round added (its work and its rest), as the engine counts a round.
  it("no accepted change to the rounds takes the session over 60", () => {
    let days = 0;
    let refused = 0;
    const bad = [];
    for (const age of [16, 17]) for (const { cell, plan } of plans(age)) for (const day of plan.programme.days) {
      const index = day.exercises.findIndex((e) => isTimed(e) && e.sets > 1);
      if (index < 0 || day.exercises.some((e) => !isTimed(e))) continue;
      days++;
      const e = day.exercises[index];
      for (let sets = 1; sets <= 10; sets++) {
        const r = applyPlanChange(plan.programme, { kind: "sets", dayId: day.id, index, from: e.id, sets, why: "x" }, age);
        const truth = Math.ceil(day.estMinutes + (sets - e.sets) * (timedItemMinutes(e) + e.restSec / 60) - 1e-9);
        if (!r.ok) {
          refused++;
          if (truth <= YOUTH_MAX_MINUTES) bad.push(`refused at ${truth}: ${JSON.stringify(cell)} ${day.title} ${sets}`);
        } else if (truth > YOUTH_MAX_MINUTES && truth > day.estMinutes) bad.push(`accepted at ${truth}: ${JSON.stringify(cell)} ${day.title} ${sets}`);
        // The same change by hand in the editor: its time line is the same figure, and Save stops over 60.
        const p = updatePlanExercise(plan.programme, day.id, index, { sets });
        const line = editorChecks(p, age, plan.programme).session(p.days.find((d) => d.id === day.id));
        if (line.minutes !== truth || line.tooLong !== truth > YOUTH_MAX_MINUTES) bad.push(`editor says ${line.minutes} for ${truth}: ${JSON.stringify(cell)} ${day.title} ${sets}`);
      }
    }
    expect(days).toBeGreaterThan(500);
    expect(refused).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  }, LONG);
});

describe("adults", () => {
  it("coach Apply and the editor’s Save let through exactly what they did before: no limit on length", () => {
    const off = [];
    for (const { cell, plan } of plans(30, { weeks: [8] })) {
      const prog = plan.programme;
      for (const w of combined(plan)) {
        const day = prog.days.find((d) => d.id === w.session.id);
        day.exercises.forEach((e, index) => {
          for (const sets of [4, 10]) {
            const r = applyPlanChange(prog, { dayId: day.id, index, from: e.id, kind: "sets", sets, why: "x" }, 30);
            if (!r.ok) off.push(`coach refused ${JSON.stringify(cell)} ${day.title}`);
            const p = updatePlanExercise(prog, day.id, index, { sets });
            if (planErrors(p, 30, prog).length || editorChecks(p, 30, prog).session(p.days.find((d) => d.id === day.id)).tooLong) off.push(`editor stopped ${JSON.stringify(cell)} ${day.title}`);
          }
        });
      }
    }
    expect(off).toEqual([]);
  }, LONG);

  it("the coach sees a session’s real minutes: a 45-minute run is not 10", () => {
    const plan = buildEnginePlan({ ...defaultPlanAnswers(), age: 30, goal: "perform", days: 3 }, { today: START, startDate: START });
    const lines = coachContextLines({ age: 30, goal: "perform", experience: null, equipment: null, trainingDays: 3, targets: null, body: null, hideNumbers: false, plan: plan.programme, days: [] }, { training: true, nutrition: false });
    for (const d of plan.programme.days) expect(lines.some((l) => l.text.startsWith(`Day id ${d.id} (${d.dayLabel}) ${d.title}, about ${d.estMinutes} min:`))).toBe(true);
  });
});

// ---------------------------------------------------------------- Distance, calories and the forms plans hold

const tpl = (id, sets, reps, restSec = 0) => ({ id, name: id, sets, reps, targetRpe: 7, restSec, isLower: true, alternatives: [] });
const prog1 = (exercises, estMinutes) => ({ id: "p", goal: "perform", name: "P", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "d", dayLabel: "Mon", title: "Day", estMinutes, load: "high", exercises }] });

/**
 * Minutes one round of measured work takes, worked out apart from session-minutes.ts, at the event plans’ own faster
 * paces (5:48 a km running, 2:18 a 500 m rowing, 12 calories a minute): a lower bound on the count. Null for lifting.
 */
const fastRound = (e) => {
  const ex = exerciseById(e.id);
  const n = Number(/(\d+)\D*$/.exec(e.reps)?.[1]);
  if (/min/.test(e.reps) || ex?.unit === "minutes") return n;
  if (ex?.unit === "metres") return e.id === "bench-row-10" ? 10 : n * (/run|shuttle/.test(e.id) ? 0.0058 : /row|ski/.test(e.id) ? 0.0046 : 0.025);
  if (ex?.unit === "calories") return n / 12;
  if (ex?.unit === "rounds") return e.id === "bench-thruster-8" ? 8 : 12;
  return null;
};
const fastWork = (list) => list.reduce((n, e) => { const m = fastRound(e); return m === null ? n : n + e.sets * m + (e.sets - 1) * (e.restSec / 60); }, 0);
const liftsOf = (list) => list.filter((e) => fastRound(e) === null);
const liftEstimate = (list) => (liftsOf(list).length ? estimateSessionMinutes(liftsOf(list)) : 0);
/** A changed engine day’s length, at least: its saved minutes, moved by the work and lifting the change adds. */
const atLeast = (saved, before, after) => saved + fastWork(after) - fastWork(before) + liftEstimate(after) - liftEstimate(before);

describe("distance and calorie work counts its minutes, never as a lifting set", () => {
  it("reads every form the engine, the event plans, the editor and the library write", () => {
    const at = (id, reps, sets = 1, rest = 0) => itemMinutes([tpl(id, sets, reps, rest)]);
    // Distances, at 7:00 a km running and 2:45 a 500 m on a rower or SkiErg, so the count errs long.
    expect(at("run-distance", "10000")).toBe(70);
    expect(at("row-distance", "2000")).toBe(11);
    expect(at("ski-distance", "1000")).toBe(6);
    expect(at("shuttle-run", "600")).toBe(5);
    expect(at("sled-push-distance", "40")).toBe(1);
    expect(at("run-distance", "400", 8, 90)).toBe(Math.ceil(8 * 2.8 + 7 * 1.5));
    // Calories at 10 a minute.
    expect(at("row-calories", "20")).toBe(2);
    expect(at("bike-calories", "50")).toBe(5);
    // Rounds, as the event plans count them.
    expect(at("bench-thruster-8", "1")).toBe(8);
    // The library’s forms, and the ones people write.
    expect(at("run-z2", "12km")).toBe(84);
    expect(at("run-thresh", "1000m")).toBe(7);
    expect(at("ride-minutes", "1 h")).toBe(60);
    expect(at("ride-minutes", "1.5 hours")).toBe(90);
    expect(at("run-minutes", "1:30")).toBe(2);
    expect(at("run-minutes", "45 Minutes")).toBe(45);
    expect(at("run-minutes", "about 45 mins")).toBe(45);
    // A range counts its top, with a hyphen, an en dash or spaces.
    expect(at("run-minutes", "30-40 min")).toBe(40);
    expect(at("run-minutes", "30–40 min")).toBe(40);
    expect(at("run-minutes", "30 - 40 mins")).toBe(40);
    // A minutes exercise takes a bare number as minutes, as the stepper writes it.
    expect(at("run-minutes", "45")).toBe(45);
    // Read by the word, as nothing else says it: a shuttle run in minutes, a conditioning round.
    expect(at("shuttle-run", "2 min")).toBe(2);
    expect(at("conditioning-round", "1 min")).toBe(1);
    // Holds and lifts stay lifting sets.
    for (const [id, reps] of [["back-squat", "8-10"], ["back-squat", "5/side"], ["front-plank", "45"], ["front-plank", "45 s"], ["conditioning-round", "40"]]) expect({ id, reps, kind: readRound(tpl(id, 3, reps)).kind }).toEqual({ id, reps, kind: "lift" });
  });

  it("a form it cannot read is over 60 for an under 18 once changed, never a two-minute set", () => {
    for (const [id, reps] of [["run-minutes", "20 min x 3"], ["run-minutes", "1,5 min"], ["run-minutes", "60+ min"], ["run-minutes", "-5 min"], ["run-distance", "5 laps"], ["back-squat", "AMRAP 12"], ["back-squat", "EMOM 10"], ["run-minutes", "45 Minuten"]]) {
      expect({ id, reps, kind: readRound(tpl(id, 1, reps)).kind }).toEqual({ id, reps, kind: "unreadable" });
    }
    const opened = prog1([tpl("back-squat", 3, "8-10", 90)], 20);
    const p = addPlanExercise(opened, "d", exerciseById("run-minutes"));
    const odd = { ...p, days: [{ ...p.days[0], exercises: [p.days[0].exercises[0], { ...p.days[0].exercises[1], reps: "20 min x 3" }] }] };
    expect(sessionMinutes(odd.days[0], opened, 16)).toBeGreaterThanOrEqual(UNREADABLE_YOUTH_MINUTES);
    expect(planErrors(odd, 16, opened).length).toBe(1);
    // Adults: counted as before, as a lifting set, and nothing stops.
    expect(sessionMinutes(odd.days[0], opened, 30)).toBeLessThan(30);
    expect(planErrors(odd, 30, opened)).toEqual([]);
    // Coach Apply counts it the same way: a change to an item it cannot read is refused under 18, and offered to adults.
    const odd40 = { ...odd, days: [{ ...odd.days[0], estMinutes: 40 }] };
    const more = { kind: "sets", dayId: "d", index: 1, from: "run-minutes", sets: 2, why: "x" };
    expect(applyPlanChange(odd40, more, 16)).toEqual({ ok: false, reason: "Under 18s keep sessions within 60 minutes." });
    expect(usablePlanChanges(odd40, [more], 16)).toEqual([]);
    expect(applyPlanChange(odd40, more, 30).ok).toBe(true);
    // Unchanged, it is the minutes the session was saved with (37, not the lifting estimate an old save would hold).
    const saved = { ...odd, days: [{ ...odd.days[0], estMinutes: 37 }] };
    expect(sessionMinutes(saved.days[0], saved, 16)).toBe(37);
  });

  // 16, Build, 3 days: the first session is “Full body”.
  const build = buildEnginePlan({ ...defaultPlanAnswers(), age: 16, goal: "build", days: 3 }, { today: START, startDate: START });
  const full = build.programme.days[0];

  it("the editor: a 10,000 m run added to “Full body” is 30 km, not 45 minutes, and Save stops", () => {
    expect(full.title).toBe("Full body");
    const opened = copyPlan(build.programme, "edit");
    const d = opened.days[0];
    let p = addPlanExercise(opened, d.id, exerciseById("run-distance"));
    const at = p.days[0].exercises.length - 1;
    p = updatePlanExercise(p, d.id, at, { repsLow: 10000, repsHigh: 10000 });
    const run = p.days[0].exercises[at];
    expect(run.reps).toBe("10000");
    const minutes = sessionMinutes(p.days[0], opened, 16);
    expect(minutes).toBeGreaterThanOrEqual(atLeast(d.estMinutes, d.exercises, p.days[0].exercises));
    expect(minutes).toBeGreaterThan(run.sets * 58);
    expect(editorChecks(p, 16, opened).session(p.days[0]).tooLong).toBe(true);
    expect(planErrors(p, 16, opened)).toEqual([expect.stringContaining(`runs about ${minutes} min`)]);
    // An adult may save it, and the session screen then shows those minutes.
    expect(planErrors(p, 30, opened)).toEqual([]);
    expect(finalisePlan(p, opened).days.find((x) => x.id === d.id).estMinutes).toBe(sessionMinutes(p.days[0], opened));
  });

  it("coach Apply: a swap to a distance run, then 10,000 m, is refused, and the server offers neither past 60", () => {
    const index = full.exercises.length - 1;
    const swap = { kind: "swap", dayId: full.id, index, from: full.exercises[index].id, to: "run-distance", why: "x" };
    const swapped = applyPlanChange(build.programme, swap, 16);
    expect(swapped.ok).toBe(true);
    const far = { kind: "reps", dayId: full.id, index, from: "run-distance", low: 10000, high: 10000, why: "x" };
    expect(applyPlanChange(swapped.programme, far, 16)).toEqual({ ok: false, reason: "Under 18s keep sessions within 60 minutes." });
    expect(usablePlanChanges(swapped.programme, [far], 16)).toEqual([]);
    // The review’s walk to 100 km, step by step: never past 60.
    let prog = swapped.programme;
    for (const change of [{ ...far, low: 1000, high: 1000 }, { kind: "sets", dayId: full.id, index, from: "run-distance", sets: 10, why: "x" }, far]) {
      const r = applyPlanChange(prog, change, 16);
      if (r.ok) prog = r.programme;
      const d = prog.days.find((x) => x.id === full.id);
      expect(atLeast(full.estMinutes, full.exercises, d.exercises)).toBeLessThanOrEqual(YOUTH_MAX_MINUTES);
    }
    // An adult’s goes through, with its real minutes kept.
    const adult = applyPlanChange(swapped.programme, far, 30);
    expect(adult.ok).toBe(true);
    expect(adult.programme.days.find((x) => x.id === full.id).estMinutes).toBeGreaterThanOrEqual(70);
  });

  it("under 18: no accepted swap to distance or calorie work, or change to it, takes a session over 60", () => {
    const TO = ["run-distance", "row-distance", "ski-distance", "sled-push-distance", "farmers-carry-distance", "row-calories", "bike-calories"];
    const tally = { days: 0, changes: 0, accepted: 0, refused: 0, editorSaves: 0, editorStopped: 0 };
    const bad = [];
    for (const age of [16, 17]) for (const { cell, plan } of plans(age, { weeks: [14] })) for (const day of plan.programme.days) {
      if (day.estMinutes > YOUTH_MAX_MINUTES) continue;
      tally.days++;
      const index = day.exercises.length - 1;
      const from = day.exercises[index];
      for (const to of TO) {
        if (to === from.id) continue;
        const swap = applyPlanChange(plan.programme, { kind: "swap", dayId: day.id, index, from: from.id, to, why: "x" }, age);
        tally.changes++;
        if (!swap.ok) { tally.refused++; continue; }
        tally.accepted++;
        for (const change of [{ kind: "reps", low: 2000, high: 2000 }, { kind: "reps", low: 10000, high: 10000 }, { kind: "reps", low: 100, high: 100 }, { kind: "sets", sets: 10 }]) {
          const r = applyPlanChange(swap.programme, { ...change, dayId: day.id, index, from: to, why: "x" }, age);
          tally.changes++;
          if (!r.ok) { tally.refused++; continue; }
          tally.accepted++;
          const d = r.programme.days.find((x) => x.id === day.id);
          const least = atLeast(day.estMinutes, day.exercises, d.exercises);
          if (least > YOUTH_MAX_MINUTES) bad.push(`coach ${JSON.stringify(cell)} ${day.title} ${to} ${JSON.stringify(change)}: at least ${Math.ceil(least)}`);
        }
        // The same by hand in the editor: the swap, then 10,000 m (or calories).
        const byHand = updatePlanExercise(swap.programme, day.id, index, { repsLow: 10000, repsHigh: 10000 });
        if (planErrors(byHand, age, plan.programme).length) tally.editorStopped++;
        else {
          tally.editorSaves++;
          const d = byHand.days.find((x) => x.id === day.id);
          if (atLeast(day.estMinutes, day.exercises, d.exercises) > YOUTH_MAX_MINUTES) bad.push(`editor ${JSON.stringify(cell)} ${day.title} ${to}`);
        }
      }
    }
    console.log(`under-18 distance and calories: ${JSON.stringify(tally)}`);
    expect(tally.days).toBeGreaterThan(4000);
    expect(tally.refused).toBeGreaterThan(0);
    expect(tally.editorStopped).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  }, LONG);
});

describe("a plan saved by the old editor keeps the warm-up around its rounds", () => {
  // Main’s editor saved every session as estimateSessionMinutes of its items, which drops the 10 to 23 minutes the
  // engine counts around rounds of hard work.
  const oldSave = (d) => ({ ...d, estMinutes: estimateSessionMinutes(d.exercises) });

  it("counts every engine session of rounds at least as long as the engine planned it", () => {
    const short = [];
    let n = 0;
    for (const age of [16, 30]) for (const { cell, plan } of plans(age, { weeks: [1, 14] })) for (const d of plan.programme.days) {
      if (!d.exercises.some((e) => e.sets > 1 && timedItemMinutes(e) !== null)) continue;
      n++;
      const old = oldSave(d);
      if (sessionTotalMinutes(old) < d.estMinutes) short.push(`${cell.goal} ${d.title}: ${sessionTotalMinutes(old)} for ${d.estMinutes}`);
    }
    expect(n).toBeGreaterThan(1000);
    expect([...new Set(short)]).toEqual([]);
  }, LONG);

  it("so a 5K “Intervals” day saved by the old editor cannot take rounds past 60 (it read 44 for 61)", () => {
    const wrong = [];
    let found = 0;
    for (const age of [16, 17]) for (const { cell, plan } of plans(age, { weeks: [1, 8, 14, 20], goals: ["5k"] })) {
      for (const d of plan.programme.days) {
        if (d.title !== "Intervals") continue;
        found++;
        const index = d.exercises.findIndex((e) => e.sets > 1);
        const e = d.exercises[index];
        const old = { ...plan.programme, days: plan.programme.days.map((x) => (x.id === d.id ? oldSave(x) : x)) };
        for (let sets = e.sets + 1; sets <= 10; sets++) {
          const truth = d.estMinutes + (sets - e.sets) * (timedItemMinutes(e) + e.restSec / 60);
          if (truth <= YOUTH_MAX_MINUTES) continue;
          if (applyPlanChange(old, { kind: "sets", dayId: d.id, index, from: e.id, sets, why: "x" }, age).ok) wrong.push(`coach accepted ${Math.ceil(truth)}: ${JSON.stringify(cell)} ${sets}`);
          // The editor’s Save check, from the plan as it opened.
          if (!planErrors(updatePlanExercise(old, d.id, index, { sets }), age, old).length) wrong.push(`editor saved ${Math.ceil(truth)}: ${JSON.stringify(cell)} ${sets}`);
        }
      }
    }
    expect(found).toBeGreaterThan(50);
    expect(wrong).toEqual([]);
  }, LONG);
});

describe("the editor’s Save check counts from the plan as it opened", () => {
  it("an intervals day: rounds that fit in 60 by their items alone, but not with the warm-up it was saved with, stop Save", () => {
    let caught = 0;
    for (const { plan } of plans(16, { weeks: [1, 8, 14], goals: ["5k", "10k"] })) {
      for (const d of plan.programme.days) {
        const index = d.exercises.findIndex((e) => e.sets > 1 && timedItemMinutes(e) !== null);
        if (index < 0) continue;
        for (let sets = 1; sets <= 10; sets++) {
          const p = updatePlanExercise(plan.programme, d.id, index, { sets });
          const now = p.days.find((x) => x.id === d.id);
          const minutes = sessionMinutes(now, plan.programme, 16);
          if (itemMinutes(now.exercises) > YOUTH_MAX_MINUTES || minutes <= YOUTH_MAX_MINUTES) continue;
          caught++;
          // (Another day the engine made over 60 before PR 193 may be listed too.)
          expect(planErrors(p, 16, plan.programme)).toContainEqual(expect.stringContaining(`runs about ${minutes} min`));
          expect(editorChecks(p, 16, plan.programme).errors).toContainEqual(expect.stringContaining(`runs about ${minutes} min`));
        }
      }
    }
    expect(caught).toBeGreaterThan(0);
  }, LONG);
});

describe("a change to an event plan’s session is never counted below its items", () => {
  it("a saved figure below the items does not pull a change down; unchanged, it is the saved figure", () => {
    let below = 0;
    const off = [];
    for (const age of [16, 30]) for (const goal of ["hybrid-race", "functional-fitness", "boxing-camp"]) for (const days of [2, 3, 4]) for (const w of [0, 6, 12]) {
      const config = { goal, eventDate: addDays(START, 7 * 16 + 5), startDate: START, days, kit: [...KIT], ownDays: goal === "boxing-camp" ? [2] : [], preferences: { experience: "intermediate", equipment: "gym", minutes: 60, injuries: [] }, age };
      goalPlanId(config);
      const prog = goalPlanState(config, [], addDays(START, w * 7)).programme;
      for (const d of prog.days) {
        if (d.estMinutes >= itemMinutes(d.exercises)) continue;
        below++;
        expect(sessionTotalMinutes(d, d)).toBe(d.estMinutes);
        const index = d.exercises.findIndex((e) => readRound(e).kind === "lift");
        if (index < 0) continue;
        const p = updatePlanExercise(prog, d.id, index, { sets: d.exercises[index].sets + 1 });
        const now = p.days.find((x) => x.id === d.id);
        if (sessionTotalMinutes(now, d) < itemMinutes(now.exercises)) off.push(`${goal} ${d.title}`);
      }
    }
    expect(below).toBeGreaterThan(0);
    expect(off).toEqual([]);
  }, LONG);
});
