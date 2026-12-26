// Under 18, a hand edit or a coach change never takes a session over 60 minutes (CLAUDE.md), and a day with lifting and
// cardio counts as one session: the lifting and the run add up. One sum does it everywhere (session-minutes.ts): the plan
// editor’s time line and check, coach Apply’s check, the minutes a saved plan keeps (which the session screen shows) and
// the coach’s view of the plan. Adults’ limits are untouched.
import { describe, expect, it } from "bun:test";
import { applyPlanChange, replyWithNoChanges, usablePlanChanges, YOUTH_SESSION_MAX_MIN } from "../src/coach.ts";
import { coachContextLines } from "../src/coach-prompt.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { goalPlanId, goalPlanState, KIT } from "../src/goal-plans.ts";
import { buildEnginePlan, defaultPlanAnswers, EVENT_IDS, RUNNING_LEVELS, YOUTH_MAX_MINUTES } from "../src/plan-engine.ts";
import { addDay, addPlanExercise, copyPlan, defaultTemplate, editorChecks, finalisePlan, newDayId, patchTemplate, planErrors, readyToSave, reasonsShown, removeDay, removePlanExercise, sessionMinutes, stillTried, topCard, updatePlanExercise } from "../src/plan-editor.ts";
import { copyDay } from "../src/plan-editor-extras.ts";
import { targetText } from "../src/workout-session.ts";
import { itemMinutes, readRound, roundUnit, sessionTotalMinutes, timedItemMinutes, warmUpMinutes, youthSessionBlock, YOUTH_SESSION_MINUTES } from "../src/session-minutes.ts";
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
    // Six 2-minute efforts with 90 s between: 12 + 5 x 1.5, and the warm-up the engine plans around run intervals (15,
    // one more rest, and half a minute for its rounding).
    expect(itemMinutes([item("run-minutes", 6, "2 min", 90)])).toBe(37);
    expect(warmUpMinutes([item("run-minutes", 6, "2 min", 90)])).toBe(17);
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
      // calories count, with the set-up event plans give such work, so it reads 5 minutes longer, never shorter.
      if (d.estMinutes === estimateSessionMinutes(d.exercises) && counted > d.estMinutes) known.add(`${cell.goal} ${d.title}: ${counted} not ${d.estMinutes}`);
      else off.push(`${JSON.stringify(cell)} ${d.title}: ${counted} not ${d.estMinutes}`);
    }
    expect(n).toBeGreaterThan(20_000);
    expect(off).toEqual([]);
    expect([...known]).toEqual(["functional-fitness Mixed conditioning: 39 not 34"]);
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
    expect(new Set(refused)).toEqual(new Set(["This would take Saturday’s session over 60 min. At your age, sessions stay within 60 min. Take something out of Saturday’s session first, then tap Apply again, or ask me to swap one exercise for another."]));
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
    // It names what was changed, so the member knows what to undo.
    expect(checks.errors).toEqual([expect.stringMatching(new RegExp(`^Saturday’s session would take about ${minutes} min\\. At your age, sessions stay within 60 min\\. Undo your changes to .+, or take something out\\.$`))]);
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
    // The item’s own minutes: each round and the rest between (no warm-up).
    const at = (id, reps, sets = 1, rest = 0) => Math.ceil(sets * timedItemMinutes(tpl(id, sets, reps, rest)) + ((sets - 1) * rest) / 60 - 1e-9);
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
    for (const [id, reps] of [["back-squat", "8-10"], ["back-squat", "5/side"], ["front-plank", "45"], ["front-plank", "45 s"]]) expect({ id, reps, kind: readRound(tpl(id, 3, reps)).kind }).toEqual({ id, reps, kind: "lift" });
  });

  it("a form the app never writes is not read; under 18 the session it is on may not get longer, and nothing else stops", () => {
    for (const [id, reps] of [["run-minutes", "20 min x 3"], ["run-minutes", "1,5 min"], ["run-minutes", "60+ min"], ["run-minutes", "-5 min"], ["run-distance", "5 laps"], ["back-squat", "AMRAP 12"], ["back-squat", "EMOM 10"], ["run-minutes", "45 Minuten"]]) {
      expect({ id, reps, kind: readRound(tpl(id, 1, reps)).kind }).toEqual({ id, reps, kind: "unreadable" });
    }
    const opened = prog1([tpl("back-squat", 3, "8-10", 90)], 20);
    const p = addPlanExercise(opened, "d", exerciseById("run-minutes"));
    const odd = { ...p, days: [{ ...p.days[0], exercises: [p.days[0].exercises[0], { ...p.days[0].exercises[1], name: "Run for Time", sets: 3, reps: "20 min x 3" }] }] };
    // Added under 18: Save stops, and the line names it.
    expect(planErrors(odd, 16, opened)).toEqual(["Monday: we can’t work out how long Run for Time takes. Set it in minutes, or take it out."]);
    // The time line shows no made-up figure: the item counts as a lifting set, as it always did for adults. It is red,
    // as this change stops Save, with the same line by the session.
    expect(sessionMinutes(odd.days[0], opened)).toBeLessThan(30);
    const line = editorChecks(odd, 16, opened).session(odd.days[0]);
    expect([line.tooLong, line.note, line.noteTone]).toEqual([true, "Monday: we can’t work out how long Run for Time takes. Set it in minutes, or take it out.", "danger"]);
    // Adults: nothing stops.
    expect(planErrors(odd, 30, opened)).toEqual([]);
    // Saved like that (by some other app version): unchanged it stops nothing, nor does a change that shortens the
    // session, or one to another session. A change that makes it longer is stopped, and the coach’s too.
    const saved = { ...odd, days: [{ ...odd.days[0], estMinutes: 37 }, { id: "e", dayLabel: "Wed", title: "Other", estMinutes: 20, load: "high", exercises: [tpl("back-squat", 3, "8-10", 90)] }] };
    expect(sessionMinutes(saved.days[0], saved)).toBe(37);
    expect(planErrors(saved, 16, saved)).toEqual([]);
    expect(planErrors(updatePlanExercise(saved, "d", 0, { sets: 2 }), 16, saved)).toEqual([]);
    expect(planErrors(updatePlanExercise(saved, "e", 0, { sets: 4 }), 16, saved)).toEqual([]);
    expect(planErrors(updatePlanExercise(saved, "d", 0, { sets: 4 }), 16, saved)).toEqual([expect.stringContaining("we can’t work out how long Run for Time takes")]);
    const more = { kind: "sets", dayId: "d", index: 1, from: "run-minutes", sets: 4, why: "x" };
    // Fewer rounds of it is shorter, so it goes through.
    expect(applyPlanChange(saved, { ...more, sets: 2 }, 16).ok).toBe(true);
    expect(applyPlanChange(saved, more, 16)).toEqual({ ok: false, reason: "We can’t work out how long Run for Time takes, so this session can’t get longer.", youthTime: true });
    expect(usablePlanChanges(saved, [more], 16)).toEqual([]);
    expect(applyPlanChange(saved, { ...more, kind: "sets", index: 0, from: "back-squat", sets: 2 }, 16).ok).toBe(true);
    expect(applyPlanChange(saved, more, 30).ok).toBe(true);
    // Setting a new amount with the buttons makes it readable, and the count takes over.
    const fixed = updatePlanExercise(saved, "d", 1, { repsLow: 5, repsHigh: 5 });
    expect(readRound(fixed.days[0].exercises[1]).kind).toBe("timed");
    expect(planErrors(fixed, 16, saved)).toEqual([]);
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
    const minutes = sessionMinutes(p.days[0], opened);
    expect(minutes).toBeGreaterThanOrEqual(atLeast(d.estMinutes, d.exercises, p.days[0].exercises));
    expect(minutes).toBeGreaterThan(run.sets * 58);
    expect(editorChecks(p, 16, opened).session(p.days[0]).tooLong).toBe(true);
    expect(planErrors(p, 16, opened)).toEqual([`Monday’s session would take about ${minutes} min. At your age, sessions stay within 60 min. Make ${run.name} shorter, or take something out.`]);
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
    expect(applyPlanChange(swapped.programme, far, 16)).toEqual({ ok: false, reason: "This would take Monday’s session over 60 min. At your age, sessions stay within 60 min. Take something out of Monday’s session first, then tap Apply again, or ask me to swap one exercise for another.", youthTime: true });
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
          const minutes = sessionMinutes(now, plan.programme);
          // By the items alone, with no warm-up.
          if (itemMinutes(now.exercises) - warmUpMinutes(now.exercises) > YOUTH_MAX_MINUTES || minutes <= YOUTH_MAX_MINUTES) continue;
          caught++;
          // (Another day the engine made over 60 before PR 193 may be listed too.)
          expect(planErrors(p, 16, plan.programme)).toContainEqual(expect.stringContaining(`would take about ${minutes} min`));
          expect(editorChecks(p, 16, plan.programme).errors).toContainEqual(expect.stringContaining(`would take about ${minutes} min`));
        }
      }
    }
    expect(caught).toBeGreaterThan(0);
  }, LONG);
});

describe("a change to an event plan’s session moves its own figure", () => {
  it("unchanged, it is the saved figure; changed, the saved figure moved by what the items add", () => {
    let n = 0;
    const off = [];
    for (const age of [16, 30]) for (const goal of ["hybrid-race", "functional-fitness", "boxing-camp"]) for (const days of [2, 3, 4]) for (const w of [0, 6, 12]) {
      const config = { goal, eventDate: addDays(START, 7 * 16 + 5), startDate: START, days, kit: [...KIT], ownDays: goal === "boxing-camp" ? [2] : [], preferences: { experience: "intermediate", equipment: "gym", minutes: 60, injuries: [] }, age };
      goalPlanId(config);
      const prog = goalPlanState(config, [], addDays(START, w * 7)).programme;
      for (const d of prog.days) {
        n++;
        expect(sessionTotalMinutes(d, d)).toBe(d.estMinutes);
        const index = d.exercises.findIndex((e) => readRound(e).kind === "lift");
        if (index < 0) continue;
        const p = updatePlanExercise(prog, d.id, index, { sets: d.exercises[index].sets + 1 });
        const now = p.days.find((x) => x.id === d.id);
        // At least what the added set takes, as the event plan would count it.
        if (sessionTotalMinutes(now, d) < atLeast(d.estMinutes, d.exercises, now.exercises) - 1e-9) off.push(`${goal} ${d.title}`);
      }
    }
    expect(n).toBeGreaterThan(100);
    expect(off).toEqual([]);
  }, LONG);
});

// ---------------------------------------------------------------- The third review’s must-fixes

const enginePlan = (age, goal, days, running = "10-25", minutes = 45, week = 1) => {
  const isEvent = EVENT_IDS.includes(goal);
  const a = { ...defaultPlanAnswers(), age, goal: isEvent ? "event" : goal, event: isEvent ? { id: goal, date: addDays(START, 7 * 20 + 5), level: {} } : null, days, runningLevel: running, sessionMinutes: minutes };
  return buildEnginePlan(a, { today: addDays(START, (week - 1) * 7), startDate: START }).programme;
};
/** A plan as main’s editor saved it: every session’s minutes the lifting estimate of all its items. */
const mainSaved = (prog) => ({ ...prog, days: prog.days.map((d) => ({ ...d, estMinutes: estimateSessionMinutes(d.exercises) })) });
/** The eight library exercises with no unit that track as cardio or intervals. */
const NO_UNIT_CARDIO = ["run-z2", "tempo-run", "run-thresh", "hill-sprints", "zone2-bike", "assault-bike-intervals", "rowing-erg", "ski-erg"];

describe("every library exercise can be timed (review 3, must-fix 1)", () => {
  it("each has a way a plain number counts, and cardio with no unit counts seconds, as the plan and the logger show it", () => {
    for (const ex of EXERCISES) expect({ id: ex.id, unit: roundUnit(ex.id) }).toEqual({ id: ex.id, unit: expect.any(String) });
    for (const id of NO_UNIT_CARDIO) {
      expect(exerciseById(id).unit).toBeUndefined();
      expect(roundUnit(id)).toBe("seconds");
      // What the plan shows the member: “30-45 sec”.
      expect(targetText(defaultTemplate(exerciseById(id)).reps, id, exerciseById(id).name)).toMatch(/sec$/);
    }
    expect(roundUnit("not-an-exercise")).toBeNull();
  });

  it("what the editor adds, and every value its steppers write, reads: nothing the app writes is unreadable", () => {
    const unread = [];
    for (const ex of EXERCISES) {
      const tpl0 = defaultTemplate(ex);
      if (readRound(tpl0).kind === "unreadable") unread.push(`${ex.id} ${tpl0.reps}`);
      for (const n of [1, 12, 50, 500, 10000]) {
        const e = patchTemplate(tpl0, { repsLow: n, repsHigh: n });
        if (readRound(e).kind === "unreadable") unread.push(`${ex.id} ${e.reps}`);
      }
      for (const patch of [{ sets: 10 }, { restSec: 600 }, { rir: 0 }]) if (readRound(patchTemplate(tpl0, patch)).kind === "unreadable") unread.push(`${ex.id} ${JSON.stringify(patch)}`);
    }
    expect(unread).toEqual([]);
  });

  it("16, Build, 3 days: adding any of the eight to “Full body” counts its seconds, and Save is allowed", () => {
    const opened = copyPlan(enginePlan(16, "build", 3), "edit");
    const full = opened.days[0];
    expect(full.title).toBe("Full body");
    for (const id of NO_UNIT_CARDIO) {
      const p = addPlanExercise(opened, full.id, exerciseById(id));
      const now = p.days[0];
      const line = editorChecks(p, 16, opened).session(now);
      // Three rounds of up to 45 seconds, and the rest between: a few minutes, never 100.
      expect(line.minutes - full.estMinutes).toBeGreaterThan(0);
      expect(line.minutes - full.estMinutes).toBeLessThanOrEqual(6);
      expect(line.tooLong).toBe(false);
      expect(planErrors(p, 16, opened)).toEqual([]);
      // More reps or sets of it count more.
      const more = updatePlanExercise(p, full.id, now.exercises.length - 1, { sets: 10, repsLow: 50, repsHigh: 50 });
      expect(sessionMinutes(more.days[0], opened)).toBeGreaterThan(line.minutes);
    }
  });

  it("a plan main saved with a Zone 2 run on Monday: a change to another day saves, and the coach swaps to any of the eight", () => {
    const prog = enginePlan(16, "build", 3);
    const withRun = mainSaved({ ...prog, days: prog.days.map((d, i) => (i === 0 ? { ...d, exercises: [...d.exercises, defaultTemplate(exerciseById("run-z2"))] } : d)) });
    const other = withRun.days[1];
    expect(planErrors(withRun, 16, withRun)).toEqual([]);
    expect(planErrors(updatePlanExercise(withRun, other.id, 0, { sets: other.exercises[0].sets - 1 }), 16, withRun)).toEqual([]);
    expect(planErrors(updatePlanExercise(withRun, withRun.days[0].id, 0, { sets: 1 }), 16, withRun)).toEqual([]);
    // The coach on a 38-minute day: a swap of a lift for any of the eight goes through, and the server offers it.
    const day = prog.days[0];
    for (const to of NO_UNIT_CARDIO) {
      const swap = { kind: "swap", dayId: day.id, index: 0, from: day.exercises[0].id, to, why: "x" };
      expect({ to, ok: applyPlanChange(prog, swap, 16).ok }).toEqual({ to, ok: true });
      expect(usablePlanChanges(prog, [swap], 16)).toHaveLength(1);
    }
    // A “45 min” Zone 2 run cut to 40 is shorter, so it goes through.
    const z2 = { ...prog, days: prog.days.map((d, i) => (i === 0 ? { ...d, exercises: [...d.exercises, { ...defaultTemplate(exerciseById("run-z2")), sets: 1, reps: "45 min" }] } : d)) };
    const cut = { kind: "reps", dayId: day.id, index: z2.days[0].exercises.length - 1, from: "run-z2", low: 40, high: 40, why: "x" };
    expect(applyPlanChange(z2, cut, 16).ok).toBe(true);
  });
});

describe("one warm-up rule for every session (review 3, must-fixes 2 and 3)", () => {
  it("counted from its items, every session the engine and the event plans build is at least what it was planned with", () => {
    const short = [];
    let n = 0;
    const check = (label, d) => {
      n++;
      const old = mainSaved({ days: [d] }).days[0];
      if (sessionTotalMinutes(old) < d.estMinutes) short.push(`${label} ${d.title}: ${sessionTotalMinutes(old)} for ${d.estMinutes}`);
      if (itemMinutes(d.exercises) < d.estMinutes) short.push(`items ${label} ${d.title}: ${itemMinutes(d.exercises)} for ${d.estMinutes}`);
    };
    for (const age of [16, 17, 30]) for (const { cell, plan } of plans(age, { weeks: [1, 10, 18] })) for (const d of plan.programme.days) check(cell.goal, d);
    for (const age of [16, 30]) for (const goal of ["hybrid-race", "functional-fitness", "boxing-camp"]) for (const days of [2, 3, 4, 5]) for (const kit of [[...KIT], ["weights"], []]) for (const w of [0, 4, 8, 12, 15]) {
      const config = { goal, eventDate: addDays(START, 7 * 16 + 5), startDate: START, days, kit, ownDays: goal === "boxing-camp" ? [2] : [], preferences: { experience: "intermediate", equipment: kit.length > 1 ? "gym" : kit.length ? "dumbbells" : "bodyweight", minutes: 60, injuries: [] }, age };
      goalPlanId(config);
      for (const d of goalPlanState(config, [], addDays(START, w * 7)).programme.days) check(goal, d);
    }
    expect(n).toBeGreaterThan(30_000);
    expect([...new Set(short)]).toEqual([]);
  }, LONG);

  it("a plan saved on main: unchanged it stops nothing, and a change to one day never names another", () => {
    let plansSeen = 0;
    const stuck = [];
    for (const age of [16, 17]) for (const { cell, plan } of plans(age, { weeks: [1, 10, 18] })) {
      plansSeen++;
      for (const prog of [plan.programme, mainSaved(plan.programme)]) {
        if (planErrors(prog, age, prog).length) stuck.push(`${JSON.stringify(cell)} unchanged`);
        for (const d of prog.days) {
          // One set fewer on the first item of this day: no day may be named.
          const edited = updatePlanExercise(prog, d.id, 0, { sets: Math.max(1, d.exercises[0].sets - 1) });
          const errors = planErrors(edited, age, prog);
          if (errors.length) stuck.push(`${JSON.stringify(cell)} ${d.title}: ${errors.join(" ")}`);
        }
      }
    }
    expect(plansSeen).toBeGreaterThan(4000);
    expect(stuck).toEqual([]);
  }, LONG);

  it("adding lifting to an intervals day saved on main never lowers it: 5K, 3 days, 10-25 km, week 10", () => {
    const prog = enginePlan(16, "5k", 3, "10-25", 45, 10);
    const day = prog.days.find((d) => d.title === "Intervals");
    expect(day.estMinutes).toBe(51);
    const old = mainSaved(prog);
    const oldDay = old.days.find((d) => d.id === day.id);
    expect(oldDay.estMinutes).toBe(25);
    const before = sessionMinutes(oldDay, old);
    expect(before).toBeGreaterThanOrEqual(51);
    const add = (p, ids) => ids.reduce((q, id) => addPlanExercise(q, day.id, exerciseById(id)), p);
    const minutesOf = (p, from) => sessionMinutes(p.days.find((d) => d.id === day.id), from);
    // The warm-up stays: the squat adds its sets on top (no lifting set-up: the run warmed up), the same on the plan as
    // the engine saved it.
    const squat = estimateSessionMinutes([defaultTemplate(exerciseById("goblet-squat"))]) - 7;
    const engineAfter = minutesOf(add(prog, ["goblet-squat"]), prog);
    expect(engineAfter).toBe(Math.ceil(51 + squat));
    const after = minutesOf(add(old, ["goblet-squat"]), old);
    expect(after).toBeGreaterThan(before);
    expect(after).toBeGreaterThanOrEqual(engineAfter);
    // Two lifts take it past 60 either way, and Save stops, naming them.
    const two = ["goblet-squat", "rdl"];
    expect(minutesOf(add(prog, two), prog)).toBeGreaterThan(60);
    expect(planErrors(add(old, two), 16, old)).toEqual([expect.stringContaining("Make Goblet squat and Romanian deadlift shorter, or take something out.")]);
    expect(planErrors(add(prog, two), 16, prog)).toEqual([expect.stringContaining("Make Goblet squat and Romanian deadlift shorter, or take something out.")]);
  });

  it("cutting the rounds keeps the session’s warm-up, so a lift added after cannot slip under", () => {
    const prog = enginePlan(16, "10k", 2, "none", 45, 10);
    const day = prog.days.find((d) => d.title === "Intervals");
    const index = day.exercises.findIndex((e) => e.sets > 1);
    const fewer = updatePlanExercise(prog, day.id, index, { sets: 1 });
    // One round left: 4 minutes and a rest less for each round cut, and the 16-minute warm-up stays.
    expect(sessionMinutes(fewer.days.find((d) => d.id === day.id), prog)).toBe(Math.ceil(day.estMinutes - (day.exercises[index].sets - 1) * 5.5));
  });

  it("a copied session keeps its source’s warm-up: 10K, 2 days, week 10, “Intervals” copied to Tuesday and raised to 10 rounds", () => {
    const prog = copyPlan(enginePlan(16, "10k", 2, "none", 45, 10), "edit");
    const day = prog.days.find((d) => d.title === "Intervals");
    const index = day.exercises.findIndex((e) => e.sets > 1);
    expect([day.estMinutes, day.exercises[index].sets, day.exercises[index].reps]).toEqual([48, 6, "4 min"]);
    const copy = copyDay(prog, day.id, 2, 16, prog);
    expect(copy.ok).toBe(true);
    // Unchanged, the copy is its source’s 48.
    const tuesday = copy.programme.days.find((d) => d.id === copy.copyId);
    expect(sessionMinutes(tuesday, prog)).toBe(48);
    const raised = updatePlanExercise(copy.programme, copy.copyId, index, { sets: 10 });
    const original = updatePlanExercise(prog, day.id, index, { sets: 10 });
    const onCopy = sessionMinutes(raised.days.find((d) => d.id === copy.copyId), prog);
    expect(onCopy).toBe(sessionMinutes(original.days.find((d) => d.id === day.id), prog));
    expect(onCopy).toBe(70);
    // Save stops, naming the session (a copy is a new session, so the line says to take something out).
    expect(planErrors(raised, 16, prog)).toEqual(["Tuesday’s session would take about 70 min. At your age, sessions stay within 60 min. Take something out."]);
    // Saved, the copy keeps its minutes, and the copy note goes.
    const saved = finalisePlan(copy.programme, prog).days.find((d) => d.id === copy.copyId);
    expect(saved.estMinutes).toBe(48);
    expect("copiedFrom" in saved).toBe(false);
  });
});

describe("under 18, a change that shortens a session already over 60 is allowed (review 3, should-fix)", () => {
  // A session saved at 75 minutes, as an older engine could: the coach and the editor let it get shorter, not longer.
  const prog = prog1([tpl("back-squat", 4, "8-10", 120), tpl("bench-press", 4, "8-10", 120), tpl("run-minutes", 1, "40 min")], 75);
  it("the coach: fewer sets on a lift goes through, more is refused", () => {
    expect(sessionTotalMinutes(prog.days[0])).toBe(75);
    const fewer = applyPlanChange(prog, { kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 3, why: "x" }, 16);
    expect(fewer.ok).toBe(true);
    expect(fewer.programme.days[0].estMinutes).toBeGreaterThan(YOUTH_MAX_MINUTES);
    expect(fewer.programme.days[0].estMinutes).toBeLessThan(75);
    expect(usablePlanChanges(prog, [{ kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 3, why: "x" }], 16)).toHaveLength(1);
    // The same length goes through too; longer does not.
    expect(applyPlanChange(prog, { kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 5, why: "x" }, 16).ok).toBe(false);
    expect(applyPlanChange(prog, { kind: "rest", dayId: "d", index: 0, from: "back-squat", restSec: 120, why: "x" }, 16).ok).toBe(true);
  });
  it("the editor: the same", () => {
    expect(planErrors(updatePlanExercise(prog, "d", 0, { sets: 3 }), 16, prog)).toEqual([]);
    expect(planErrors(updatePlanExercise(prog, "d", 0, { sets: 5 }), 16, prog)).toHaveLength(1);
  });
});

describe("the parser reads what people write (review 3, should-fix)", () => {
  it("“45m” on a minutes exercise, hours and minutes, and “to” in a range", () => {
    expect(timedItemMinutes(tpl("run-minutes", 1, "45m"))).toBe(45);
    expect(timedItemMinutes(tpl("run-minutes", 1, "1h30"))).toBe(90);
    expect(timedItemMinutes(tpl("run-minutes", 1, "1 h 30"))).toBe(90);
    expect(timedItemMinutes(tpl("run-minutes", 1, "1 hr 30 min"))).toBe(90);
    expect(timedItemMinutes(tpl("run-minutes", 1, "30 to 40 min"))).toBe(40);
    // Still metres where the exercise counts metres.
    expect(timedItemMinutes(tpl("run-distance", 1, "400m"))).toBeCloseTo(2.8);
  });
});

// ---------------------------------------------------------------- The fourth review

describe("a session added or copied in this edit is always a new session (review 4, must-fix 1)", () => {
  const tenK = () => copyPlan(enginePlan(16, "10k", 2, "none", 45, 10), "edit");

  it("10K, 2 days, week 10: take out Thursday’s Long run, copy Intervals there, raise it to 9 rounds: about 65, and Save stops", () => {
    const opened = tenK();
    const long = opened.days.find((d) => d.title === "Long run");
    const intervals = opened.days.find((d) => d.title === "Intervals");
    const index = intervals.exercises.findIndex((e) => e.sets > 1);
    const removed = removeDay(opened, long.id);
    const copy = copyDay(removed, intervals.id, 4, 16, opened);
    expect(copy.ok).toBe(true);
    // A new id, never the one taken out (workouts and feedback logged on it keep to it).
    expect(copy.copyId).not.toBe(long.id);
    expect(opened.days.map((d) => d.id)).not.toContain(copy.copyId);
    const raised = updatePlanExercise(copy.programme, copy.copyId, index, { sets: 9 });
    const thursday = raised.days.find((d) => d.id === copy.copyId);
    // 48, and 3 more rounds of 4 minutes with 90 s between.
    expect(sessionMinutes(thursday, opened)).toBe(Math.ceil(48 + 3 * 5.5));
    expect(planErrors(raised, 16, opened)).toEqual([`Thursday’s session would take about ${Math.ceil(48 + 3 * 5.5)} min. At your age, sessions stay within 60 min. Take something out.`]);
    // Even under the old id (as the editor gave it before), it is counted as the new session it is.
    const sameId = { ...raised, days: raised.days.map((d) => (d.id === copy.copyId ? { ...d, id: long.id } : d)) };
    expect(sessionMinutes(sameId.days.find((d) => d.id === long.id), opened)).toBe(Math.ceil(48 + 3 * 5.5));
    expect(planErrors(sameId, 16, opened)).toHaveLength(1);
  });

  it("Build, 2 days: take out Thursday’s Full body, add a session, put 10 rounds of a 4-minute run in it: counted as new, and Save stops", () => {
    const opened = copyPlan(enginePlan(16, "build", 2), "edit");
    const thursday = opened.days.find((d) => d.dayLabel === "Thu");
    let p = removeDay(opened, thursday.id);
    p = addDay(p, 4, opened);
    const added = p.days.find((d) => d.dayLabel === "Thu");
    expect(added.id).not.toBe(thursday.id);
    expect(newDayId(p, opened)).not.toBe(thursday.id);
    p = addPlanExercise(p, added.id, exerciseById("run-minutes"));
    p = updatePlanExercise(p, added.id, 0, { sets: 10, repsLow: 4, repsHigh: 4, restSec: 90 });
    const now = p.days.find((d) => d.id === added.id);
    // 10 rounds of 4 minutes, 9 rests of 90 s, and the 15-minute warm-up (and a rest and half a minute) around them.
    expect(sessionMinutes(now, opened)).toBe(itemMinutes(now.exercises));
    expect(sessionMinutes(now, opened)).toBeGreaterThan(60);
    expect(planErrors(p, 16, opened)).toEqual([expect.stringMatching(/^Thursday’s session would take about \d+ min\. At your age, sessions stay within 60 min\. Take something out\.$/)]);
    // Under the old id, the same.
    const sameId = { ...p, days: p.days.map((d) => (d.id === added.id ? { ...d, id: thursday.id } : d)) };
    expect(sessionMinutes(sameId.days.find((d) => d.id === thursday.id), opened)).toBe(itemMinutes(now.exercises));
    // Saved, the editor note goes.
    const saved = finalisePlan(p, opened).days.find((d) => d.id === added.id);
    expect("newInEditor" in saved).toBe(false);
  });
});

describe("a coach swap never carries an amount that means something else (review 4, must-fix 2)", () => {
  const hybrid = () => enginePlan(16, "hybrid-race", 3, "10-25", 45, 10);
  it("16, hybrid race, week 10, Wednesday’s 5 x 800 m: a swap to a plank, stretch or carry starts at its own seconds", () => {
    const prog = hybrid();
    const day = prog.days.find((d) => d.title === "Run intervals");
    expect(day.exercises[0]).toMatchObject({ id: "run-distance", sets: 5, reps: "800" });
    for (const to of ["front-plank", "couch-stretch", "farmers-carry"]) {
      const res = applyPlanChange(prog, { kind: "swap", dayId: day.id, index: 0, from: "run-distance", to, why: "x" }, 16);
      expect(res.ok).toBe(true);
      const e = res.programme.days.find((d) => d.id === day.id).exercises[0];
      expect(e.reps).toBe(defaultTemplate(exerciseById(to)).reps);
      expect(targetText(e.reps, e.id, e.name)).toBe("30-45 sec");
    }
    // To a lift: its own reps, never 800.
    const lift = applyPlanChange(prog, { kind: "swap", dayId: day.id, index: 0, from: "run-distance", to: "goblet-squat", why: "x" }, 16);
    expect(lift.programme.days.find((d) => d.id === day.id).exercises[0].reps).toBe(defaultTemplate(exerciseById("goblet-squat")).reps);
    // Between two of the same kind the amount stays: metres to metres, seconds to seconds.
    expect(applyPlanChange(prog, { kind: "swap", dayId: day.id, index: 0, from: "run-distance", to: "row-distance", why: "x" }, 16).programme.days.find((d) => d.id === day.id).exercises[0].reps).toBe("800");
    const z2 = { ...prog, days: prog.days.map((d) => (d.id === day.id ? { ...d, exercises: [{ ...d.exercises[0], id: "hill-sprints", name: "Hill sprints", reps: "20" }] } : d)) };
    expect(applyPlanChange(z2, { kind: "swap", dayId: day.id, index: 0, from: "hill-sprints", to: "front-plank", why: "x" }, 16).programme.days.find((d) => d.id === day.id).exercises[0].reps).toBe("20");
    // The same for adults: a swap is a correctness fix, not an under-18 rule.
    expect(applyPlanChange(prog, { kind: "swap", dayId: day.id, index: 0, from: "run-distance", to: "front-plank", why: "x" }, 30).programme.days.find((d) => d.id === day.id).exercises[0].reps).toBe("30-45");
  });

  it("the 22 exercises the plan shows in seconds count their seconds: 5 planks of 800 seconds are over an hour, not 5 sets", () => {
    const seconds = EXERCISES.filter((e) => roundUnit(e.id) === "hold");
    expect(seconds).toHaveLength(22);
    for (const e of seconds) expect(targetText("45", e.id, e.name)).toBe("45 sec");
    expect(itemMinutes([tpl("front-plank", 5, "800", 120)])).toBeGreaterThan(5 * 800 / 60);
    expect(itemMinutes([tpl("front-plank", 5, "800 s", 120)])).toBe(itemMinutes([tpl("front-plank", 5, "800", 120)]));
    // The plans’ holds (30 to 45 seconds) count as they always have: the lifting estimate.
    expect(itemMinutes([tpl("front-plank", 3, "45", 60)])).toBe(estimateSessionMinutes([tpl("front-plank", 3, "45", 60)]));
    // A day stored with 5 planks of 800 seconds (as main’s coach swap could leave it): another round is refused under
    // 18, and one fewer goes through.
    const prog = hybrid();
    const day = prog.days.find((d) => d.title === "Run intervals");
    const plank = { ...prog, days: prog.days.map((d) => (d.id === day.id ? { ...d, estMinutes: 24, exercises: [{ ...day.exercises[0], id: "front-plank", name: "Front plank" }] } : d)) };
    const more = { kind: "sets", dayId: day.id, index: 0, from: "front-plank", sets: 6, why: "x" };
    expect(applyPlanChange(plank, more, 16).ok).toBe(false);
    expect(usablePlanChanges(plank, [more], 16)).toEqual([]);
    expect(applyPlanChange(plank, { ...more, sets: 4 }, 16).ok).toBe(true);
  });
});

describe("the first lift on a run day adds its sets, not the lifting set-up (review 4, should-fix c)", () => {
  it("a 50-minute Easy run with one curl added saves at 16: the run was the warm-up", () => {
    const opened = prog1([tpl("run-minutes", 1, "50 min")], 50);
    const p = addPlanExercise(opened, "d", exerciseById("bb-bicep-curl"));
    const curl = estimateSessionMinutes([defaultTemplate(exerciseById("bb-bicep-curl"))]) - 7;
    expect(sessionMinutes(p.days[0], opened)).toBe(Math.ceil(50 + curl));
    expect(sessionMinutes(p.days[0], opened)).toBeLessThanOrEqual(60);
    expect(planErrors(p, 16, opened)).toEqual([]);
    const coach = applyPlanChange({ ...opened, days: [{ ...opened.days[0], exercises: [...opened.days[0].exercises, { ...defaultTemplate(exerciseById("bb-bicep-curl")), sets: 2 }] }] }, { kind: "sets", dayId: "d", index: 1, from: "bb-bicep-curl", sets: 3, why: "x" }, 16);
    expect(coach.ok).toBe(true);
    // A new session of lifting only still counts the set-up, as the lifting estimate does.
    expect(itemMinutes([defaultTemplate(exerciseById("bb-bicep-curl"))])).toBe(estimateSessionMinutes([defaultTemplate(exerciseById("bb-bicep-curl"))]));
  });
});

describe("a session already over 60 (review 4, UX)", () => {
  const opened = prog1([tpl("back-squat", 4, "8-10", 120), tpl("bench-press", 4, "8-10", 120), tpl("run-minutes", 1, "40 min")], 75);
  it("unchanged: a muted line says it can be saved but not made longer; nothing red, nothing blocks", () => {
    const checks = editorChecks(opened, 16, opened);
    const line = checks.session(opened.days[0]);
    expect(line).toEqual({ minutes: 75, tooLong: false, caption: "9 sets · about 75 min", note: "Over 60 min. You can still save, but this session can’t get longer.", noteTone: "muted" });
    expect(checks.errors).toEqual([]);
    expect(reasonsShown(checks, true)).toBe(false);
    // Shorter: the same muted line.
    const shorter = updatePlanExercise(opened, "d", 0, { sets: 3 });
    expect(editorChecks(shorter, 16, opened).session(shorter.days[0]).noteTone).toBe("muted");
    // Adults: no line.
    expect(editorChecks(opened, 30, opened).session(opened.days[0]).note).toBeNull();
  });
  it("made longer: red, the reason by the session and in Before you save, worded for a session that was already over", () => {
    const longer = updatePlanExercise(opened, "d", 0, { sets: 5 });
    const checks = editorChecks(longer, 16, opened);
    const reason = `Monday’s session was already over 60 min, so it can’t get longer. Undo your change to back-⁠squat, or take something out.`;
    expect(checks.errors).toEqual([reason]);
    expect(checks.session(longer.days[0])).toMatchObject({ tooLong: true, note: reason, noteTone: "danger" });
    // The card waits for Save (the line is already by the session), so it never appears above the finger mid-edit.
    expect(reasonsShown(checks, false)).toBe(false);
    expect(reasonsShown(checks, true)).toBe(true);
    // The coach, the same: a next step, not just the rule.
    expect(applyPlanChange(opened, { kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 5, why: "x" }, 16)).toEqual({ ok: false, reason: "Monday’s session is already over 60 min, so it can’t get longer. Take something out of Monday’s session first, then tap Apply again, or ask me to swap one exercise for another.", youthTime: true });
  });
  it("Before you save stays steady after Save: shown until the problem is gone, then not again until the next Save (review 5)", () => {
    // The screen's own steps: Save sets tried, each edit runs stillTried and keeps what it says.
    let tried = false;
    const shown = (p) => {
      const checks = editorChecks(p, 16, opened);
      tried = stillTried(tried, checks);
      return reasonsShown(checks, tried);
    };
    const longer = updatePlanExercise(opened, "d", 0, { sets: 5 });
    expect(shown(longer)).toBe(false);
    tried = true; // Save tapped and stopped.
    expect(shown(longer)).toBe(true);
    // Still a problem after another edit (longer still): the card stays.
    expect(shown(updatePlanExercise(longer, "d", 1, { sets: 5 }))).toBe(true);
    // Fixed: it goes.
    expect(shown(opened)).toBe(false);
    expect(tried).toBe(false);
    // A new time problem while editing waits by its session; the card does not come back at the top.
    expect(shown(longer)).toBe(false);
    // Until the next Save.
    tried = true;
    expect(shown(longer)).toBe(true);
    expect(stillTried(false, editorChecks(longer, 16, opened))).toBe(false);
  });
  it("Before you save still shows on opening for a limit that is not about time (reps, effort)", () => {
    const low = { ...opened, days: [{ ...opened.days[0], estMinutes: 40, exercises: [{ ...tpl("back-squat", 3, "2", 120), name: exerciseById("back-squat").name }] }] };
    const checks = editorChecks(low, 16, low);
    expect(checks.youthErrors.length).toBeGreaterThan(0);
    expect(reasonsShown(checks, false)).toBe(true);
  });
});

describe("when every suggested change is dropped, the coach does not promise one (review 4, UX)", () => {
  const prog = prog1([tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "40 min")], 58);
  const more = { kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 8, why: "x" };
  it("under 18, too long: the announcement and the Apply sentence go (review 7), and a plain line says why", () => {
    expect(usablePlanChanges(prog, [more], 16)).toEqual([]);
    expect(replyWithNoChanges("Here is one change to try. Nothing changes until you tap Apply.", prog, [more], 0, 16)).toBe("That would take a session over 60 min, so there’s nothing to apply. To make room, take something out of your plan (Train, then Edit or switch plan), then ask again.");
    expect(replyWithNoChanges("Nothing changes until you tap Apply.", prog, [more], 0, 16)).toBe("That would take a session over 60 min, so there’s nothing to apply. To make room, take something out of your plan (Train, then Edit or switch plan), then ask again.");
  });
  it("otherwise a general line; nothing when a change is shown or none was suggested", () => {
    const moved = { ...more, from: "bench-press" };
    expect(replyWithNoChanges("Try this. Nothing changes until you tap Apply.", prog, [moved], 0, 30)).toBe("Try this.\n\nThat change doesn’t fit your plan as it is now, so there’s nothing to apply. Ask for a different change, or make it yourself: Train, then Edit or switch plan.");
    expect(replyWithNoChanges("Try this.", prog, [more], 1, 30)).toBeNull();
    expect(replyWithNoChanges("Try this.", prog, [], 0, 16)).toBeNull();
  });
});

describe("one 60-minute limit (review 4)", () => {
  it("the editor, the engine and the coach use the same constant", () => {
    expect(YOUTH_MAX_MINUTES).toBe(YOUTH_SESSION_MINUTES);
    expect(YOUTH_SESSION_MAX_MIN).toBe(YOUTH_SESSION_MINUTES);
    expect(YOUTH_SESSION_MINUTES).toBe(60);
  });
});

describe("the reason names what to do: make an added exercise shorter, undo a change (UX re-check, round 7)", () => {
  // 30 minutes of lifting and a 20-minute run: 50, saved at 50.
  const opened = prog1([tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "20 min")], 50);
  const day = () => opened.days[0];
  const START_LINE = "Monday’s session would take about";
  it("only an exercise added: “Make Rowing machine shorter”, one or several", () => {
    const one = addPlanExercise(opened, "d", exerciseById("row-minutes"));
    expect(youthSessionBlock(one.days[0], day())).toMatchObject({ kind: "long", addedOnly: true });
    const [line] = planErrors(one, 16, opened);
    expect(line).toStartWith(START_LINE);
    expect(line).toEndWith(`Make ${exerciseById("row-minutes").name} shorter, or take something out.`);
    const two = addPlanExercise(one, "d", exerciseById("bike-minutes") ?? exerciseById("ride-minutes"));
    expect(planErrors(two, 16, opened)[0]).toMatch(/Make .+ and .+ shorter, or take something out\.$/);
  });
  it("an exercise that was there, changed: “Undo your change to …”", () => {
    const more = updatePlanExercise(opened, "d", 1, { repsLow: 60, repsHigh: 60 });
    expect(youthSessionBlock(more.days[0], day())).toMatchObject({ kind: "long", addedOnly: false });
    expect(planErrors(more, 16, opened)[0]).toEndWith("Undo your change to run-⁠minutes, or take something out.");
  });
  it("an added exercise and a changed one together: “Undo your changes to …”, as before", () => {
    const both = updatePlanExercise(addPlanExercise(opened, "d", exerciseById("row-minutes")), "d", 1, { repsLow: 40, repsHigh: 40 });
    expect(youthSessionBlock(both.days[0], day())).toMatchObject({ kind: "long", addedOnly: false });
    expect(planErrors(both, 16, opened)[0]).toContain("Undo your changes to");
  });
  it("Before you save turns into “Ready to save” once it is fixed, in its place, until the next Save", () => {
    const one = addPlanExercise(opened, "d", exerciseById("row-minutes"));
    const stoppedChecks = editorChecks(one, 16, opened);
    const fixed = editorChecks(removePlanExercise(one, "d", 2), 16, opened);
    expect(fixed.errors).toEqual([]);
    expect(readyToSave(stoppedChecks, fixed)).toEqual({ title: "Ready to save", body: "That fits now. Every session is within 60 min." });
    // Stopped for something other than session length: a general line.
    expect(readyToSave({ errors: ["Monday has no exercises."], youthTimeErrors: [] }, fixed).body).toBe("Everything listed is fixed.");
    const fits = "That fits now. Every session is within 60 min.";
    expect(readyToSave({ errors: [fits, "x"], youthTimeErrors: [fits] }, fixed).body).toBe("Everything listed is fixed.");
  });
  it("one place at the top: Before you save, then Ready to save, then Before you save again if a problem returns (round 8)", () => {
    const one = addPlanExercise(opened, "d", exerciseById("row-minutes"));
    const stoppedChecks = editorChecks(one, 16, opened);
    const fixed = editorChecks(removePlanExercise(one, "d", 2), 16, opened);
    // Before Save: a time line waits by its session, and nothing is at the top.
    expect(topCard(stoppedChecks, false, false)).toBeNull();
    // Save stopped: Before you save.
    expect(topCard(stoppedChecks, true, false)).toBe("reasons");
    // Fixed (stillTried has let go of tried): Ready to save while the place is held.
    expect(topCard(fixed, stillTried(true, fixed), true)).toBe("ready");
    // Too long again while held: Before you save in the same place, not nothing.
    expect(topCard(stoppedChecks, stillTried(false, stoppedChecks), true)).toBe("reasons");
    // After the next Save the place is let go: nothing until Save is stopped again.
    expect(topCard(fixed, false, false)).toBeNull();
    // On opening under 18 with a limit that is not about time: Before you save, held or not.
    const low = { ...opened, days: [{ ...opened.days[0], exercises: [{ ...tpl("back-squat", 3, "2", 120), name: exerciseById("back-squat").name }] }] };
    expect(topCard(editorChecks(low, 16, low), false, false)).toBe("reasons");
  });
  it("“Every session is within 60” is never said while a session still counts over 60 (code review, round 8)", () => {
    // Monday was saved at 75 (still saves, with its muted note); Tuesday is made too long, Save stops, then fixed.
    const long = [tpl("back-squat", 4, "8-10", 120), tpl("bench-press", 4, "8-10", 120), tpl("run-minutes", 1, "40 min")];
    const plan = { ...prog1(long, 75), days: [prog1(long, 75).days[0], { id: "t", dayLabel: "Tue", title: "Tue", estMinutes: 50, load: "moderate", exercises: [tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "20 min")] }] };
    const longer = updatePlanExercise(plan, "t", 1, { repsLow: 40, repsHigh: 40 });
    const stoppedChecks = editorChecks(longer, 16, plan);
    expect(stoppedChecks.errors).toEqual(stoppedChecks.youthTimeErrors);
    expect(stoppedChecks.errors.length).toBe(1);
    const fixed = editorChecks(plan, 16, plan);
    expect(fixed.errors).toEqual([]);
    expect(fixed.youthOver).toBe(true);
    expect(fixed.session(plan.days[0]).note).toBe("Over 60 min. You can still save, but this session can’t get longer.");
    expect(readyToSave(stoppedChecks, fixed).body).toBe("Everything listed is fixed.");
    // With no session over 60 it does fit; and from 18 nothing counts as over.
    const short = { ...plan, days: [{ ...plan.days[0], estMinutes: 40, exercises: [tpl("back-squat", 3, "8-10", 120)] }, plan.days[1]] };
    expect(editorChecks(short, 16, short).youthOver).toBe(false);
    expect(readyToSave(stoppedChecks, editorChecks(short, 16, short)).body).toBe("That fits now. Every session is within 60 min.");
    expect(editorChecks(plan, 30, plan).youthOver).toBe(false);
  });
  it("a second of an exercise already there is added, and counts as added", () => {
    const again = addPlanExercise(opened, "d", exerciseById("run-minutes"));
    expect(youthSessionBlock(again.days[0], day())).toMatchObject({ kind: "long", addedOnly: true });
  });
});
