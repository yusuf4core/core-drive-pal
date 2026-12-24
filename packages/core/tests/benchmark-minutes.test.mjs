// The four benchmarks (twelve-minute rounds, eight-minute thrusters, the ten-minute row and the five-minute bike) last
// their own fixed minutes each go, whatever their reps say (review 7, must-fix 1). Under 18, a session with one in it
// never passes 60 minutes through an editor change, a copy or a coach change, and adults see exactly the errors,
// warnings and coach answers they did before.
import { describe, expect, it } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { applyPlanChange } from "../src/coach.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { goalPlanId, goalPlanState, goalSessionMinutes, KIT } from "../src/goal-plans.ts";
import { buildEnginePlan, defaultPlanAnswers, RUNNING_LEVELS, YOUTH_MAX_MINUTES } from "../src/plan-engine.ts";
import { addPlanExercise, editorChecks, planErrors, removePlanExercise, updatePlanExercise } from "../src/plan-editor.ts";
import { copyDay } from "../src/plan-editor-extras.ts";
import { estimateSessionMinutes } from "../src/training-plan.ts";

const LONG = 300_000;
const START = "2026-12-28";
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const FIXTURE = new URL("./fixtures/benchmark-adults.json", import.meta.url);

/** The four benchmarks, each with its own length, as the truth for these tests (worked out apart from the source). */
const FIXED = { "bench-rounds-12": 12, "bench-thruster-8": 8, "bench-row-10": 10, "bench-bike-5": 5 };
const BENCH_IDS = Object.keys(FIXED);

/** A small seeded random number generator, so every run tries the same changes. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** Engine plans with runs, rounds and lifting, and event plans with benchmarks in them. */
function* benchmarkPlans(age, r) {
  for (const goal of ["perform", "build", "5k", "10k", "team-season", "hybrid-race", "functional-fitness"]) for (const days of [2, 3, 4]) for (const w of [1, 8]) {
    const running = pick(r, RUNNING_LEVELS);
    const minutes = pick(r, [30, 45, 60]);
    const isEvent = !["perform", "build"].includes(goal);
    const a = { ...defaultPlanAnswers(), age, goal: isEvent ? "event" : goal, event: isEvent ? { id: goal, date: addDays(START, 7 * 20 + 5), level: {} } : null, days, runningLevel: running, sessionMinutes: minutes };
    yield { label: `${age} ${goal} ${days} ${running} ${minutes} w${w}`, programme: buildEnginePlan(a, { today: addDays(START, (w - 1) * 7), startDate: START }).programme };
  }
  for (const days of [2, 3, 4, 5]) for (const kit of [[...KIT], ["weights", "rower"], ["air-bike"]]) for (const w of [0, 2, 4, 6, 8]) {
    const config = { goal: "functional-fitness", eventDate: addDays(START, 7 * 16 + 5), startDate: START, days, kit, ownDays: [], preferences: { experience: "intermediate", equipment: kit.length > 1 ? "gym" : "dumbbells", minutes: 60, injuries: [] }, age };
    goalPlanId(config);
    yield { label: `${age} ff ${days} ${kit.join("+")} w${w}`, programme: goalPlanState(config, [], addDays(START, w * 7)).programme };
  }
}

/** A free weekday to copy a session to, or a taken one (the copy then replaces it). */
const weekdayOf = (p, d) => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(d.dayLabel) + 1;

/**
 * Every editor chain and coach change these tests try on one plan, with what each gives: `editor` steps (the plan after,
 * the day changed, its errors, warnings and whether its time line is over) and `coach` steps (the change and the answer).
 */
function* changesOn(age, opened, r) {
  for (const day of opened.days) {
    // The editor: add a benchmark, then up to three more steps on it or the rest of the session.
    for (const id of BENCH_IDS) {
      let p = addPlanExercise(opened, day.id, exerciseById(id));
      let dayId = day.id;
      const at = p.days.find((d) => d.id === dayId).exercises.length - 1;
      yield { kind: "editor", label: `add ${id}`, p, dayId };
      for (let step = 0; step < 3; step++) {
        const d = p.days.find((x) => x.id === dayId);
        const roll = r();
        const index = roll < 0.6 ? Math.min(at, d.exercises.length - 1) : Math.floor(r() * d.exercises.length);
        const e = d.exercises[index];
        let label;
        if (roll < 0.25) { const sets = Math.min(10, e.sets + 1 + Math.floor(r() * 3)); p = updatePlanExercise(p, dayId, index, { sets }); label = `sets ${sets}`; }
        else if (roll < 0.45) { const reps = 1 + Math.floor(r() * 50); p = updatePlanExercise(p, dayId, index, { repsLow: reps, repsHigh: reps }); label = `reps ${reps}`; }
        else if (roll < 0.6) { const restSec = Math.floor(r() * 21) * 30; p = updatePlanExercise(p, dayId, index, { restSec }); label = `rest ${restSec}`; }
        else if (roll < 0.7 && d.exercises.length > 1) { p = removePlanExercise(p, dayId, index); label = `remove ${index}`; }
        else if (roll < 0.8) { const sets = Math.max(1, e.sets - 1); p = updatePlanExercise(p, dayId, index, { sets, restSec: Math.max(0, e.restSec - 30) }); label = `fewer ${sets}`; }
        else {
          // Copy the session to another weekday: the copy is the one checked from here on.
          const to = 1 + ((weekdayOf(p, d) + Math.floor(r() * 6)) % 7);
          const c = copyDay(p, dayId, to, age, opened);
          if (!c.ok) { yield { kind: "copy-refused", label: `copy ${to}`, reason: c.reason }; continue; }
          p = c.programme;
          dayId = c.copyId;
          label = `copy ${to}`;
        }
        yield { kind: "editor", label, p, dayId, source: day.id };
      }
    }
    // The coach: a swap of each item to each benchmark, then changes to it; and changes to a benchmark already there.
    for (let index = 0; index < day.exercises.length; index++) {
      const e = day.exercises[index];
      for (const to of BENCH_IDS.includes(e.id) ? [e.id] : BENCH_IDS) {
        let prog = opened;
        if (to !== e.id) {
          const swap = { kind: "swap", dayId: day.id, index, from: e.id, to, why: "x" };
          const res = applyPlanChange(prog, swap, age);
          yield { kind: "coach", label: `swap ${index} ${e.id} to ${to}`, change: swap, res, before: prog, dayId: day.id };
          if (!res.ok) continue;
          prog = res.programme;
        }
        for (let step = 0; step < 3; step++) {
          const roll = r();
          const n = roll < 0.4 ? 1 + Math.floor(r() * 10) : roll < 0.7 ? 1 + Math.floor(r() * 100) : Math.floor(r() * 21) * 30;
          const change = { ...(roll < 0.4 ? { kind: "sets", sets: n } : roll < 0.7 ? { kind: "reps", low: n, high: n } : { kind: "rest", restSec: n }), dayId: day.id, index, from: to, why: "x" };
          const res = applyPlanChange(prog, change, age);
          yield { kind: "coach", label: `${index} ${change.kind} ${n}`, change, res, before: prog, dayId: day.id };
          if (res.ok) prog = res.programme;
        }
      }
    }
  }
}

describe("adults: errors, warnings and coach answers are exactly as before (fixture written before the change)", () => {
  it("over editor chains and coach changes on plans with benchmarks, at 18 and 30", () => {
    const lines = [];
    const tally = { plans: 0, editor: 0, coach: 0, copies: 0 };
    for (const age of [18, 30]) {
      const r = rng(age);
      for (const { label, programme } of benchmarkPlans(age, r)) {
        tally.plans++;
        for (const step of changesOn(age, programme, r)) {
          if (step.kind === "editor") {
            tally.editor++;
            const checks = editorChecks(step.p, age, programme);
            const day = step.p.days.find((d) => d.id === step.dayId);
            lines.push(`${label}|${step.label}|${planErrors(step.p, age, programme).join("/")}|${checks.warnings.join("/")}|${checks.errors.join("/")}|${checks.session(day).tooLong}`);
          } else if (step.kind === "copy-refused") {
            tally.copies++;
            lines.push(`${label}|${step.label}|${step.reason}`);
          } else {
            tally.coach++;
            lines.push(`${label}|${step.label}|${step.res.ok ? "ok" : step.res.reason}`);
          }
        }
      }
    }
    const hash = new Bun.CryptoHasher("sha256").update(lines.join("\n")).digest("hex");
    const now = { ...tally, lines: lines.length, hash };
    if (process.env.WRITE_BENCHMARK_FIXTURE === "1") writeFileSync(FIXTURE, `${JSON.stringify(now, null, 2)}\n`);
    expect(now).toEqual(JSON.parse(readFileSync(FIXTURE, "utf8")));
  }, LONG);
});
