// A coach swap between exercises measured differently (review 5, should-fix): the new exercise gets its whole default
// prescription (sets, amount, rest, effort), never the old sets with the new amount, which gave adults “4 x 30 min”
// (Back squat 4 x 6-8 swapped to a run: stored at 163 min). Measured the same way, everything carries over.
import { describe, expect, it } from "bun:test";
import { applyPlanChange, swapPrescription } from "../src/coach.ts";
import { PLAN_TOOL, coachSystemPrompt } from "../src/coach-prompt.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { BENCHMARKS, benchmarkMinutes, benchmarkPrescription } from "../src/benchmarks.ts";
import { defaultTemplate } from "../src/plan-editor.ts";
import { amountKind, sessionTotalMinutes } from "../src/session-minutes.ts";

const KINDS = ["lifting", "seconds", "metres", "minutes", "calories", "rounds"];
/** A prescription that is not the default for each kind, so a kept one and a reset one look different. */
const OWN = { lifting: "6-8", seconds: "40", metres: "800", minutes: "20", calories: "12", rounds: "4" };
const library = EXERCISES.filter((e) => !e.custom);
const byKind = Object.fromEntries(KINDS.map((k) => [k, library.filter((e) => amountKind(e.id) === k)]));
const tpl = (ex, kind) => ({ id: ex.id, name: ex.name, sets: 4, reps: OWN[kind], targetRpe: 7, restSec: 120, isLower: ex.isLower, alternatives: [] });
/** A swap to a benchmark is one go at its first score, whatever it replaces (review 7, must-fix 1). */
const BENCH_FIRST = { "bench-rounds-12": "6", "bench-thruster-8": "6", "bench-row-10": "2000", "bench-bike-5": "60" };
const plan = (item) => ({ id: "p", goal: "build", name: "P", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "d", dayLabel: "Mon", title: "Day", estMinutes: 45, load: "moderate", exercises: [item, { ...defaultTemplate(exerciseById("bench-press")) }] }] });

describe("a coach swap over every pair of unit kinds", () => {
  it("every library exercise has a kind, and every kind is in the library", () => {
    for (const e of library) expect(KINDS).toContain(amountKind(e.id));
    for (const k of KINDS) expect(byKind[k].length).toBeGreaterThan(0);
  });

  for (const fromKind of KINDS) for (const toKind of KINDS) {
    it(`${fromKind} to ${toKind}`, () => {
      // Up to three exercises of each kind on each side.
      for (const from of byKind[fromKind].slice(0, 3)) for (const to of byKind[toKind].slice(0, 3)) {
        if (from.id === to.id) continue;
        const before = tpl(from, fromKind);
        const result = applyPlanChange(plan(before), { kind: "swap", dayId: "d", index: 0, from: from.id, to: to.id, why: "x" }, 30);
        expect(result.ok).toBe(true);
        const after = result.programme.days[0].exercises[0];
        expect(after.id).toBe(to.id);
        const d = defaultTemplate(to);
        const want = BENCH_FIRST[to.id] ? { sets: 1, reps: BENCH_FIRST[to.id], restSec: 0, targetRpe: 8 } : fromKind === toKind ? { sets: 4, reps: OWN[fromKind], restSec: 120, targetRpe: 7 } : { sets: d.sets, reps: d.reps, restSec: d.restSec, targetRpe: d.targetRpe };
        expect({ sets: after.sets, reps: after.reps, restSec: after.restSec, targetRpe: after.targetRpe }).toEqual(want);
        expect(swapPrescription(before, to)).toEqual(want);
        // A swap to another kind is never a long block on its own: the whole default, at most about half an hour.
        if (fromKind !== toKind) {
          const alone = { id: "x", dayLabel: "Mon", title: "x", estMinutes: 0, exercises: [after] };
          expect(sessionTotalMinutes(alone, alone)).toBeLessThanOrEqual(35);
        }
      }
    });
  }

  it("the review’s cases: Back squat 4 x 6-8 to a run, and a pull-up 4 x 6-10 to a swim, are one block of 30 min", () => {
    for (const [from, reps, to] of [["back-squat", "6-8", "run-minutes"], ["neutral-pullup", "6-10", "swim-minutes"]]) {
      expect(exerciseById(from) && exerciseById(to)).toBeTruthy();
      const item = { ...defaultTemplate(exerciseById(from)), sets: 4, reps, restSec: 180 };
      const result = applyPlanChange(plan(item), { kind: "swap", dayId: "d", index: 0, from, to, why: "x" }, 30);
      expect(result.ok).toBe(true);
      const after = result.programme.days[0].exercises[0];
      expect([after.sets, after.reps]).toEqual([1, "30"]);
      // The session with the 30-minute block in it: about an hour (round 5 stored 4 x 30 min, 163 min in all).
      expect(result.programme.days[0].estMinutes).toBeLessThanOrEqual(65);
    }
  });

  it("the model is told what a swap stores, and not to describe changes in its reply", () => {
    expect(PLAN_TOOL.function.parameters.properties.changes.items.properties.to.description).toContain("otherwise the new exercise gets its own usual sets and amount");
    // The reply does not describe changes at all, so it cannot state an amount the card disagrees with.
    for (const age of [16, 30]) expect(coachSystemPrompt(age)).toContain("Do not announce, describe or promise the changes in your reply");
  });
});

describe("defaultTemplate: a block of minutes or rounds is done once", () => {
  it("minutes, rounds and benchmarks start at 1 set, everything else at 3", () => {
    for (const e of library) expect(defaultTemplate(e).sets).toBe(e.unit === "minutes" || e.unit === "rounds" || benchmarkMinutes(e.id) !== null ? 1 : 3);
    expect(defaultTemplate(exerciseById("run-minutes"))).toMatchObject({ sets: 1, reps: "30" });
  });
  it("a benchmark added in the editor starts as a coach swap gives it: one go at its first score, no rest (round 8)", () => {
    const from = { ...defaultTemplate(exerciseById("bench-press")), sets: 4, reps: "8-10", restSec: 150 };
    for (const b of BENCHMARKS) {
      const added = defaultTemplate(exerciseById(b.id));
      expect({ sets: added.sets, reps: added.reps, restSec: added.restSec, targetRpe: added.targetRpe }).toEqual(benchmarkPrescription(b.id));
      expect(swapPrescription(from, exerciseById(b.id))).toEqual(benchmarkPrescription(b.id));
      expect(added.restSec).toBe(0);
    }
    expect(defaultTemplate(exerciseById("bench-bike-5"))).toMatchObject({ sets: 1, reps: "60", restSec: 0 });
    expect(defaultTemplate(exerciseById("bench-row-10"))).toMatchObject({ sets: 1, reps: "2000", restSec: 0 });
  });
});
