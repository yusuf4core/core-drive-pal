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
import { copyPlan, editorChecks, finalisePlan, planErrors, removePlanExercise, sessionMinutes, updatePlanExercise } from "../src/plan-editor.ts";
import { itemMinutes, sessionTotalMinutes, timedItemMinutes } from "../src/session-minutes.ts";
import { estimateSessionMinutes } from "../src/training-plan.ts";

const LONG = 120_000;
const START = "2026-12-28";
const DAY_MS = 864e5;
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const GOALS = ["build", "perform", "maintain", "lean", "lose"];

/** Every plan the engine builds for the cell: every goal and event, 2 to 6 days, every weekly distance, 30, 45 and 60. */
function* plans(age, { weeks = [1, 8, 14, 20] } = {}) {
  const eventDate = addDays(START, 7 * 20 + 5);
  for (const goal of [...GOALS.filter((g) => age >= 18 || g !== "lose"), ...EVENT_IDS]) for (const days of [2, 3, 4, 5, 6]) for (const running of RUNNING_LEVELS) for (const minutes of [30, 45, 60]) {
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
    for (const age of [16, 30]) for (const { cell, plan } of plans(age, { weeks: [1, 14] })) for (const d of plan.programme.days) {
      n++;
      if (sessionTotalMinutes(d) !== d.estMinutes) off.push(`${JSON.stringify(cell)} ${d.title}: ${sessionTotalMinutes(d)} not ${d.estMinutes}`);
    }
    expect(n).toBeGreaterThan(20_000);
    expect(off).toEqual([]);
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
