// The four benchmarks (twelve-minute rounds, eight-minute thrusters, the ten-minute row and the five-minute bike) last
// their own fixed minutes each go, whatever their reps say (review 7, must-fix 1). Under 18, a session with one in it
// never passes 60 minutes through an editor change, a copy or a coach change, and adults see exactly the errors,
// warnings and coach answers they did before.
import { describe, expect, it } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { benchmarkDay, benchmarkMinutes, benchmarkPrescription } from "../src/benchmarks.ts";
import { applyPlanChange, swapPrescription, usablePlanChanges } from "../src/coach.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { goalPlanId, goalPlanState, goalSessionMinutes, KIT } from "../src/goal-plans.ts";
import { buildEnginePlan, defaultPlanAnswers, RUNNING_LEVELS, YOUTH_MAX_MINUTES } from "../src/plan-engine.ts";
import { weekdayName } from "../src/i18n.ts";
import { addPlanExercise, editorChecks, planErrors, removePlanExercise, sessionMinutes, updatePlanExercise } from "../src/plan-editor.ts";
import { copyDay } from "../src/plan-editor-extras.ts";
import { COUNT_PACES, itemMinutes, metresMinutes, readRound, roundsMinutes, sessionTotalMinutes, youthSessionBlock } from "../src/session-minutes.ts";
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

describe("adults: errors, warnings and coach answers are as the fixture says (written before round 7; from round 8 a benchmark added in the editor starts at one go)", () => {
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

// ---------------------------------------------------------------- Under 18

/**
 * How long a session takes at the very least, worked out apart from session-minutes.ts and with no warm-up (the
 * review’s truth): a benchmark its fixed minutes a go; written minutes as written; metres at 4:00 a km; 14 calories a
 * minute; anything else half a minute a set (or its seconds), and a minute to change over; and the rest between sets.
 */
const leastRound = (e) => {
  if (FIXED[e.id] !== undefined) return FIXED[e.id];
  const ex = exerciseById(e.id);
  const n = Number(/(\d+)\D*$/.exec(e.reps)?.[1] ?? 0);
  if (/min/.test(e.reps) || ex?.unit === "minutes") return n;
  if (ex?.unit === "metres") return n * 0.004;
  if (ex?.unit === "calories") return n / 14;
  return null;
};
const atLeast = (list) => list.reduce((sum, e) => {
  const m = leastRound(e);
  const each = m ?? Math.max(0.5, /s$|sec/.test(e.reps) || exerciseById(e.id)?.trackingType === "time" ? Number(/(\d+)\D*$/.exec(e.reps)?.[1] ?? 0) / 60 : 0.5);
  return sum + e.sets * each + (e.sets - 1) * (e.restSec / 60) + (m === null ? 1 : 0);
}, 0);
const hasBenchmark = (list) => list.some((e) => FIXED[e.id] !== undefined);

describe("each benchmark lasts its own minutes, from the exercise data", () => {
  it("every exercise named as a benchmark has its fixed minutes, the number in its name; and nothing else does", () => {
    const named = EXERCISES.filter((e) => !e.custom && /^Benchmark\b/.test(e.name));
    const WORDS = { five: 5, eight: 8, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };
    expect(named.map((e) => e.id).sort()).toEqual([...BENCH_IDS].sort());
    for (const e of named) {
      const word = /\b([a-z]+)-minute\b/.exec(e.name)?.[1];
      expect({ id: e.id, minutes: benchmarkMinutes(e.id) }).toEqual({ id: e.id, minutes: WORDS[word] });
    }
    for (const e of EXERCISES) if (!named.includes(e)) expect({ id: e.id, minutes: benchmarkMinutes(e.id) }).toEqual({ id: e.id, minutes: null });
    // Work counted in rounds is only ever a benchmark, so its rounds are always its own minutes.
    for (const e of EXERCISES.filter((x) => x.unit === "rounds")) expect(benchmarkMinutes(e.id)).not.toBeNull();
  });

  it("one go is its minutes whatever the reps say: a score, a time, calories, or a form not read", () => {
    for (const id of BENCH_IDS) for (const reps of ["6", "60", "2000", "1 min", "30 min", "100 cal", "12km", "AMRAP", "5 laps"]) {
      expect({ id, reps, round: readRound({ id, reps }) }).toEqual({ id, reps, round: { kind: "timed", minutes: FIXED[id] } });
    }
    // Ten goes of the five-minute bike with a minute between: 59 minutes, not 10 x 10 calories (and the 8-minute set-up
    // event plans count for such work).
    expect(itemMinutes([{ id: "bench-bike-5", name: "b", sets: 10, reps: "10", targetRpe: 8, restSec: 60, isLower: true, alternatives: [] }])).toBe(59 + 8);
  });

  it("event plans keep their own figures (goal-plans.ts counts a benchmark the same)", () => {
    expect(metresMinutes("bench-row-10", 2000)).toBe(10);
    expect(metresMinutes("bench-row-10", 5000, COUNT_PACES)).toBe(10);
    expect(roundsMinutes("bench-rounds-12")).toBe(12);
    expect(roundsMinutes("bench-thruster-8")).toBe(8);
  });

  it("a coach swap to a benchmark is one go at its first score, never the old sets and amount", () => {
    expect(benchmarkPrescription("bench-row-10")).toEqual({ sets: 1, reps: "2000", restSec: 0, targetRpe: 8 });
    expect(benchmarkPrescription("bench-bike-5")).toEqual({ sets: 1, reps: "60", restSec: 0, targetRpe: 8 });
    expect(benchmarkPrescription("bench-rounds-12")).toEqual({ sets: 1, reps: "6", restSec: 0, targetRpe: 8 });
    expect(benchmarkPrescription("bench-thruster-8")).toEqual({ sets: 1, reps: "6", restSec: 0, targetRpe: 8 });
    expect(benchmarkPrescription("row-distance")).toBeNull();
    // The same first score a benchmark day starts at.
    for (const id of BENCH_IDS) expect(benchmarkDay(id, null).exercises[0].reps).toBe(benchmarkPrescription(id).reps);
    const shuttles = { id: "shuttle-run", name: "Shuttle run", sets: 8, reps: "1 min", targetRpe: 8, restSec: 60, isLower: true, alternatives: [] };
    for (const id of BENCH_IDS) expect(swapPrescription(shuttles, exerciseById(id))).toEqual(benchmarkPrescription(id));
    // From a benchmark to an exercise measured the same way, the amount still carries over.
    expect(swapPrescription({ ...shuttles, id: "bench-row-10", sets: 1, reps: "2000", restSec: 0 }, exerciseById("row-distance"))).toMatchObject({ sets: 1, reps: "2000" });
  });
});

describe("the review’s three cases, at 16", () => {
  const engine = (event, days, runningLevel, sessionMinutes) => buildEnginePlan({ ...defaultPlanAnswers(), age: 16, goal: "event", event: { id: event, date: addDays(START, 7 * 20 + 5), level: {} }, days, runningLevel, sessionMinutes }, { today: START, startDate: START }).programme;
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  it("the editor: the five-minute bike added to a 50-minute Long run is one go (55 min); made three goes it is 68, and Save stops", () => {
    const opened = engine("5k", 2, "10-25", 30);
    const long = opened.days.find((d) => d.title === "Long run");
    expect([long.estMinutes, long.exercises.map((e) => `${e.sets} x ${e.reps}`)]).toEqual([50, ["1 x 50 min"]]);
    const added = addPlanExercise(opened, long.id, exerciseById("bench-bike-5"));
    // Added as one go at its first score with no rest, as a coach swap gives it (round 8): the day fits.
    const one = added.days.find((d) => d.id === long.id);
    expect([one.exercises[1].sets, one.exercises[1].reps, one.exercises[1].restSec]).toEqual([1, "60", 0]);
    expect(sessionMinutes(one, opened)).toBe(55);
    expect(planErrors(added, 16, opened)).toEqual([]);
    // Three goes with 90 s rest, as Add exercise used to give it.
    const p = updatePlanExercise(added, long.id, 1, { sets: 3, restSec: 90 });
    const now = p.days.find((d) => d.id === long.id);
    const bike = now.exercises[1];
    // Three five-minute efforts and their rests: 50 + 15 + 3 (it was counted 58, as 45 calories).
    expect(sessionMinutes(now, opened)).toBe(68);
    expect(editorChecks(p, 16, opened).session(now).tooLong).toBe(true);
    expect(planErrors(p, 16, opened)).toEqual([`${weekdayName(DAYS.indexOf(long.dayLabel) + 1)}’s session would take about 68 min. At your age, sessions stay within 60 min. Make Five-⁠minute bike shorter, or take something out.`]);
    // Copying it is stopped too, and an adult may save it.
    const free = [1, 2, 3, 4, 5, 6, 7].find((w) => !p.days.some((d) => DAYS.indexOf(d.dayLabel) + 1 === w));
    expect(copyDay(p, long.id, free, 16, opened).ok).toBe(false);
    expect(planErrors(p, 30, opened)).toEqual([]);
  });

  it("coach Apply: the bike’s reps and rest change nothing; ten goes are refused", () => {
    const exercises = [
      { id: "bench-thruster-8", name: "Benchmark: eight-minute thrusters", sets: 1, reps: "6", targetRpe: 8, restSec: 300, isLower: true, alternatives: [] },
      { id: "bench-bike-5", name: "Benchmark: five-minute bike", sets: 1, reps: "60", targetRpe: 8, restSec: 300, isLower: true, alternatives: [] },
    ];
    const day = { id: "conditioning", dayLabel: "Wed", title: "Benchmark day", estMinutes: goalSessionMinutes(exercises), load: "high", exercises };
    let prog = { id: "p", goal: "event", name: "P", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [day] };
    const at = (change) => ({ ...change, dayId: "conditioning", index: 1, from: "bench-bike-5", why: "x" });
    for (const change of [{ kind: "reps", low: 10, high: 10 }, { kind: "rest", restSec: 60 }]) {
      const r = applyPlanChange(prog, at(change), 16);
      expect(r.ok).toBe(true);
      // Still one go of five minutes: the session is no longer than it was.
      expect(r.programme.days[0].estMinutes).toBe(day.estMinutes);
      prog = r.programme;
    }
    const ten = applyPlanChange(prog, at({ kind: "sets", sets: 10 }), 16);
    expect(ten).toEqual({ ok: false, reason: "This would take Wednesday’s session over 60 min. At your age, sessions stay within 60 min. Take something out of Wednesday’s session first, then tap Apply again, or ask me to swap one exercise for another.", youthTime: true });
    expect(usablePlanChanges(prog, [at({ kind: "sets", sets: 10 })], 16)).toEqual([]);
    // An adult’s goes through, counted as ten goes of five minutes with a minute between, and the thrusters.
    const adult = applyPlanChange(prog, at({ kind: "sets", sets: 10 }), 30);
    expect(adult.ok).toBe(true);
    expect(adult.programme.days[0].estMinutes).toBeGreaterThanOrEqual(67);
  });

  it("coach Apply: Shuttle run 8 x 1 min swapped to the ten-minute row is one 10-minute go, not eight", () => {
    const prog = engine("team-season", 2, "none", 30);
    const day = prog.days.find((d) => d.title === "Speed and agility");
    const index = day.exercises.findIndex((e) => e.id === "shuttle-run");
    expect([day.estMinutes, day.exercises[index].sets, day.exercises[index].reps]).toEqual([31, 8, "1 min"]);
    const swap = { kind: "swap", dayId: day.id, index, from: "shuttle-run", to: "bench-row-10", why: "x" };
    const r = applyPlanChange(prog, swap, 16);
    expect(r.ok).toBe(true);
    const row = r.programme.days.find((d) => d.id === day.id).exercises[index];
    expect([row.sets, row.reps, row.restSec]).toEqual([1, "2000", 0]);
    // 31, less the shuttles’ 15 minutes, plus one 10-minute row.
    expect(r.programme.days.find((d) => d.id === day.id).estMinutes).toBe(26);
    expect(usablePlanChanges(prog, [swap], 16)).toEqual([swap]);
    // Eight goes of the row are refused.
    expect(applyPlanChange(r.programme, { kind: "sets", dayId: day.id, index, from: "bench-row-10", sets: 8, why: "x" }, 16).ok).toBe(false);
    // The count alone is right even with the old prescription kept: “8 x 1 min” of the row is about 87, not 31.
    const kept = { ...day, exercises: day.exercises.map((e, i) => (i === index ? { ...e, id: "bench-row-10", name: "Benchmark: ten-minute row" } : e)) };
    expect(youthSessionBlock(kept, day)).toMatchObject({ kind: "long" });
    expect(sessionTotalMinutes(kept, day)).toBeGreaterThanOrEqual(87);
  });
});

describe("under 18: no change makes a session with a benchmark in it longer than 60", () => {
  it("16 and 17, seeds 7, 8 and 11: editor chains (add, sets, reps, rest, remove, copy) and coach changes (swap, sets, reps, rest)", () => {
    const tally = { plans: 0, editorSaved: 0, editorStopped: 0, copiesRefused: 0, coachAccepted: 0, coachRefused: 0, overRefused: 0, withBenchmark: 0 };
    const bad = [];
    for (const seed of [7, 8, 11]) for (const age of [16, 17]) {
      const r = rng(seed * 100 + age);
      for (const { label, programme: opened } of benchmarkPlans(age, r)) {
        tally.plans++;
        for (const step of changesOn(age, opened, r)) {
          if (step.kind === "copy-refused") { tally.copiesRefused++; continue; }
          if (step.kind === "editor") {
            const day = step.p.days.find((d) => d.id === step.dayId);
            const source = opened.days.find((d) => d.id === (step.source ?? step.dayId));
            const truth = atLeast(day.exercises);
            if (planErrors(step.p, age, opened).length) {
              tally.editorStopped++;
              if (truth > YOUTH_MAX_MINUTES) tally.overRefused++;
              continue;
            }
            tally.editorSaved++;
            if (hasBenchmark(day.exercises)) tally.withBenchmark++;
            if (truth > YOUTH_MAX_MINUTES + 1e-9 && truth > atLeast(source.exercises) + 1e-9) bad.push(`editor ${label} ${source.title} ${step.label}: ${Math.ceil(truth)}${hasBenchmark(day.exercises) ? " (benchmark)" : ""}`);
            continue;
          }
          const source = opened.days.find((d) => d.id === step.dayId);
          const was = atLeast(step.before.days.find((d) => d.id === step.dayId).exercises);
          if (!step.res.ok) {
            tally.coachRefused++;
            if (step.res.youthTime) tally.overRefused++;
            continue;
          }
          tally.coachAccepted++;
          const after = step.res.programme.days.find((d) => d.id === step.dayId).exercises;
          if (hasBenchmark(after)) tally.withBenchmark++;
          const now = atLeast(after);
          if (now > YOUTH_MAX_MINUTES + 1e-9 && now > was + 1e-9) bad.push(`coach ${label} ${source.title} ${step.label}: ${Math.ceil(was)} -> ${Math.ceil(now)}${hasBenchmark(after) ? " (benchmark)" : ""}`);
        }
      }
    }
    console.log(`under-18 benchmarks: ${JSON.stringify(tally)}`);
    expect(tally.plans).toBeGreaterThan(500);
    expect(tally.editorSaved).toBeGreaterThan(1000);
    expect(tally.coachAccepted).toBeGreaterThan(1000);
    expect(tally.withBenchmark).toBeGreaterThan(1000);
    expect(tally.overRefused).toBeGreaterThan(1000);
    expect(bad).toEqual([]);
  }, LONG);
});
