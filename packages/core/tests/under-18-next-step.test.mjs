// Under 18, a session that would go over 60 minutes says what to do next, and never asks for what cannot be done
// (first-time member run, round 9): a benchmark is one go of fixed minutes, and an exercise at one set is as short as
// it goes. Also the first-use line about the limit, the “fits now” line, and the coach’s next steps.
import { describe, expect, it } from "bun:test";
import { replyBreaks, replyWithNoChanges, withoutApplyPromise } from "../src/coach.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { t, weekdayName } from "../src/i18n.ts";
import { addPlanExercise, editorChecks, exerciseLimits, fitsNow, keepWhole, LIMITS, planErrors, readyToSave, sessionMinutes, stepperBounds, updatePlanExercise, youthLimitLine } from "../src/plan-editor.ts";
import { itemMinutes, shortestAlready } from "../src/session-minutes.ts";

const NB = "-\u2060";
const tpl = (id, sets, reps, restSec = 0) => ({ id, name: exerciseById(id).name, sets, reps, targetRpe: 7, restSec, isLower: true, alternatives: [] });
const prog1 = (exercises, estMinutes) => ({ id: "p", goal: "build", name: "P", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "d", dayLabel: "Mon", title: "Mon", estMinutes, load: "moderate", exercises }] });
// Lifting and a run, saved at 58: anything added takes it over 60.
const opened = prog1([tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "28 min")], 58);
const added = (id) => addPlanExercise(opened, "d", exerciseById(id));
const last = (p) => p.days[0].exercises.length - 1;

describe("shortestAlready: whether the steppers can make an item take less time", () => {
  it("a benchmark at one go is fixed; at more goes it can lose one", () => {
    expect(shortestAlready(tpl("bench-bike-5", 1, "60"))).toBe("fixed");
    expect(shortestAlready(tpl("bench-row-10", 1, "2000"))).toBe("fixed");
    expect(shortestAlready(tpl("bench-bike-5", 3, "60", 60))).toBeNull();
  });
  it("a lift or a short hold at one set is as short as it goes; at more sets it is not", () => {
    expect(shortestAlready(tpl("back-squat", 1, "8-10", 120))).toBe("shortest");
    expect(shortestAlready(tpl("front-plank", 1, "30-45 sec", 60))).toBe("shortest");
    expect(shortestAlready(tpl("back-squat", 2, "8-10", 0))).toBeNull();
    expect(shortestAlready(tpl("front-plank", 3, "30-45 sec", 60))).toBeNull();
  });
  it("timed work and a long hold can come down, even at one set", () => {
    expect(shortestAlready(tpl("run-minutes", 1, "20 min"))).toBeNull();
    expect(shortestAlready(tpl("front-plank", 1, "120 sec"))).toBeNull();
  });
  it("the fewest sets is the stepper’s own", () => {
    expect(LIMITS.sets[0]).toBe(1);
    expect(shortestAlready(tpl("back-squat", 2, "8-10"), 2)).toBe("shortest");
  });
});

describe("the reason never asks for what cannot be done", () => {
  it("the five-minute bike alone: it always takes 5 min, and what to do to keep it", () => {
    const p = added("bench-bike-5");
    expect(p.days[0].exercises.at(-1).sets).toBe(1);
    expect(sessionMinutes(p.days[0], opened)).toBeGreaterThan(60);
    const [line] = planErrors(p, 16, opened);
    expect(line).toStartWith("Monday’s session would take about ");
    expect(line).toEndWith(`At your age, sessions stay within 60 min. Five${NB}minute bike is a test that always takes 5 min. To keep it, take a set off another exercise, or remove it here and add it to another day.`);
    expect(line).not.toContain("shorter");
    expect(line).not.toContain("Benchmark:");
  });
  it("the bike at three goes can lose some: “Make Five-minute bike shorter”", () => {
    const p = updatePlanExercise(added("bench-bike-5"), "d", 2, { sets: 3 });
    expect(planErrors(p, 16, opened)[0]).toEndWith(`Make Five${NB}minute bike shorter, or take something out.`);
  });
  it("a plank at three sets can be shorter; at one set it is as short as it goes", () => {
    const p = added("front-plank");
    if (planErrors(p, 16, opened).length) expect(planErrors(p, 16, opened)[0]).toEndWith("Make Forearm plank shorter, or take something out.");
    const heavy = { ...opened, days: [{ ...opened.days[0], estMinutes: 60 }] };
    const atOne = addPlanExercise(heavy, "d", exerciseById("front-plank"));
    const plankOne = updatePlanExercise(atOne, "d", last(atOne), { sets: 1 });
    expect(sessionMinutes(plankOne.days[0], heavy)).toBeGreaterThan(60);
    expect(planErrors(plankOne, 16, heavy)).toEqual(["Monday’s session would take about " + sessionMinutes(plankOne.days[0], heavy) + " min. At your age, sessions stay within 60 min. Forearm plank is already as short as it goes. Take a set off another exercise, or take something out."]);
  });
  it("two added, one can be shorter: only that one is named", () => {
    const heavy = { ...opened, days: [{ ...opened.days[0], estMinutes: 60 }] };
    const two = addPlanExercise(addPlanExercise(heavy, "d", exerciseById("bench-bike-5")), "d", exerciseById("goblet-squat"));
    const line = planErrors(two, 16, heavy)[0];
    expect(line).toEndWith("Make Goblet squat shorter, or take something out.");
  });
  it("two added, neither can be shorter: both named, as short as they go", () => {
    const heavy = { ...opened, days: [{ ...opened.days[0], estMinutes: 60 }] };
    let two = addPlanExercise(addPlanExercise(heavy, "d", exerciseById("bench-bike-5")), "d", exerciseById("goblet-squat"));
    two = updatePlanExercise(two, "d", last(two), { sets: 1 });
    expect(planErrors(two, 16, heavy)[0]).toEndWith(`Five${NB}minute bike and Goblet squat are already as short as they go. Take a set off another exercise, or take something out.`);
  });
  it("every exercise in the library, added at one set: “Make X shorter” only when X can be made shorter", () => {
    const heavy = { ...opened, days: [{ ...opened.days[0], estMinutes: 60 }] };
    let checked = 0;
    // A second of one already in the session shares its name, so the line may mean either: left out here.
    for (const ex of EXERCISES.filter((x) => !heavy.days[0].exercises.some((e) => e.id === x.id))) {
      const p = addPlanExercise(heavy, "d", ex);
      for (const sets of [1, p.days[0].exercises.at(-1).sets]) {
        const q = updatePlanExercise(p, "d", last(p), { sets });
        const item = q.days[0].exercises.at(-1);
        const line = planErrors(q, 16, heavy)[0];
        if (!line) continue;
        checked++;
        const can = shortestAlready(item) === null;
        expect(line.includes(" shorter, or take something out.")).toBe(can);
        if (!can) expect(line).toMatch(/always takes|already as short as it goes/);
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
  it("an adult never gets a time line", () => {
    expect(planErrors(added("bench-bike-5"), 30, opened)).toEqual([]);
  });
});

describe("keepWhole: a hyphenated name never breaks across two lines (a word joiner after the hyphen)", () => {
  it("between letters only", () => {
    expect(keepWhole("Five-minute bike")).toBe(`Five${NB}minute bike`);
    expect(keepWhole("Pull-up and Push-up")).toBe(`Pull${NB}up and Push${NB}up`);
    expect(keepWhole("3 x 6-10")).toBe("3 x 6-10");
  });
});

describe("the first-use line about the limit", () => {
  it("under 18 only: never for adults or while the age is loading", () => {
    expect(youthLimitLine(16)).toBe("At your age, sessions stay within 60 min.");
    expect(youthLimitLine(17)).toBe("At your age, sessions stay within 60 min.");
    for (const age of [18, 30, 65, null]) expect(youthLimitLine(age)).toBeNull();
  });
});

describe("when the day fits again, it says so", () => {
  it("fitsNow: was too long, no reason now and within 60", () => {
    const p = added("bench-bike-5");
    const was = editorChecks(p, 16, opened).session(p.days[0]);
    const now = editorChecks(opened, 16, opened).session(opened.days[0]);
    expect(was.tooLong).toBe(true);
    expect(fitsNow(was, now)).toBe(true);
    expect(fitsNow(now, now)).toBe(false);
    expect(fitsNow(null, now)).toBe(false);
    expect(fitsNow(was, { tooLong: false, minutes: 66 })).toBe(false);
    expect(t("plan:planEditor.fitsNow")).toBe("That fits now.");
  });
  it("Ready to save says it fits now", () => {
    const p = added("bench-bike-5");
    expect(readyToSave(editorChecks(p, 16, opened), editorChecks(opened, 16, opened))).toEqual({ title: "Ready to save", body: "That fits now. Every session is within 60 min." });
  });
});

describe("the coach’s next steps are plain and pass its own checks", () => {
  const prog = prog1([tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "40 min")], 58);
  const tooLong = { kind: "sets", dayId: "d", index: 0, from: "back-squat", sets: 10, why: "x" };
  it("nothing to apply: says what the member can do next", () => {
    const youth = replyWithNoChanges("Keep the same days and add an extra set.", prog, [tooLong], 0, 16);
    expect(youth).toBe("Keep the same days and add an extra set.\n\nThat would take a session over 60 min, so there’s nothing to apply. To make room, take something out of your plan (Train, then Edit or switch plan), then ask again.");
    const adult = replyWithNoChanges("Try this.", prog, [{ ...tooLong, from: "bench-press" }], 0, 30);
    expect(adult).toBe("Try this.\n\nThat change doesn’t fit your plan as it is now, so there’s nothing to apply. Ask for a different change, or make it yourself: Train, then Edit or switch plan.");
    expect(replyBreaks(youth, { age: 16, eating: false })).toEqual([]);
    expect(replyBreaks(adult, { age: 30, eating: false })).toEqual([]);
  });
  it("no jargon in our lines", () => {
    const lines = [t("coach:plan.youthLong", { day: "Monday", max: 60 }), t("coach:plan.youthAlreadyLong", { day: "Monday", max: 60 }), t("coach:plan.noneToApply"), t("coach:plan.noneToApplyYouth", { max: 60 })];
    for (const l of lines) {
      expect(l).not.toMatch(/like-for-like|volume|\bRIR\b|split/i);
      expect(replyBreaks(l, { age: 16, eating: false })).toEqual([]);
    }
    expect(lines[0]).toEndWith("Take something out of Monday’s session first, then tap Apply again, or ask me to swap one exercise for another.");
    expect(lines[1]).toEndWith("Take something out of Monday’s session first, then tap Apply again, or ask me to swap one exercise for another.");
  });
  it("round 11: the day reads as a possessive for every weekday, and the lines pass the reply checks", () => {
    for (const [i, day] of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].entries()) {
      expect(weekdayName(i + 1)).toBe(day);
      for (const key of ["coach:plan.youthLong", "coach:plan.youthAlreadyLong"]) {
        const line = t(key, { day: weekdayName(i + 1), max: 60 });
        expect(line).toEndWith(`Take something out of ${day}’s session first, then tap Apply again, or ask me to swap one exercise for another.`);
        expect(replyBreaks(line, { age: 16, eating: false })).toEqual([]);
      }
    }
  });
});

// Round 10 (UX look at round 9): a cut the member just made is never named as something to undo, measured work at the
// steppers' floor is as short as it goes, and the next steps name controls that exist.
describe("a cut is never something to undo", () => {
  // Lifting and a 30-minute run, saved at 60.
  const at60 = prog1([tpl("back-squat", 4, "8-10", 120), tpl("run-minutes", 1, "30 min")], 60);
  const bike = () => addPlanExercise(at60, "d", exerciseById("bench-bike-5"));
  it("add the benchmark (over), take a set off another exercise (still over): still the benchmark line", () => {
    const over = bike();
    expect(sessionMinutes(over.days[0], at60)).toBe(65);
    const first = planErrors(over, 16, at60)[0];
    expect(first).toContain("Five" + NB + "minute bike is a test that always takes 5 min.");
    const cut = updatePlanExercise(over, "d", 0, { sets: 3 });
    expect(sessionMinutes(cut.days[0], at60)).toBe(62);
    const [line] = planErrors(cut, 16, at60);
    expect(line).toBe("Monday’s session would take about 62 min. At your age, sessions stay within 60 min. Five" + NB + "minute bike is a test that always takes 5 min. To keep it, take a set off another exercise, or remove it here and add it to another day.");
    expect(line).not.toContain("Undo");
    expect(line).not.toContain("Back squat");
    expect(line).not.toContain("Benchmark:");
  });
  it("with a plank at one set too: both are as short as they go, and the cut squat is not named", () => {
    const withPlank = addPlanExercise(bike(), "d", exerciseById("front-plank"));
    const atOne = updatePlanExercise(withPlank, "d", 3, { sets: 1 });
    const [line] = planErrors(updatePlanExercise(atOne, "d", 0, { sets: 3 }), 16, at60);
    expect(line).toEndWith("Five" + NB + "minute bike and Forearm plank are already as short as they go. Take a set off another exercise, or take something out.");
  });
  it("an exercise made longer is still named to undo, never one that was cut", () => {
    const longer = updatePlanExercise(updatePlanExercise(at60, "d", 1, { repsLow: 40, repsHigh: 40 }), "d", 0, { sets: 3 });
    const [line] = planErrors(longer, 16, at60);
    expect(line).toContain("Undo your change to Run, or take something out.");
    expect(line).not.toContain("Back squat");
  });
  it("property: no reason ever names an item whose minutes went down", () => {
    let seed = 7;
    const rand = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
    // What may be added: none of them is in the session as it opened, so their names never clash with a cut one.
    const pool = ["bench-bike-5", "front-plank", "row-minutes", "ride-minutes", "bench-row-10", "walk-minutes"].map(exerciseById).filter(Boolean);
    const base = prog1([tpl("back-squat", 4, "8-10", 120), tpl("rdl", 3, "8-10", 90), tpl("run-minutes", 1, "25 min")], 55);
    let checked = 0;
    for (let n = 0; n < 400; n++) {
      let p = base;
      const cut = new Set();
      const grew = new Set();
      for (let step = 0; step < 4; step++) {
        const k = rand(3);
        if (k === 0) p = addPlanExercise(p, "d", pool[rand(pool.length)]);
        else {
          const i = rand(3);
          const e = p.days[0].exercises[i];
          const down = k === 1 && !grew.has(i);
          if (!down && cut.has(i)) continue;
          const patch = rand(2) ? { sets: e.sets + (down ? -1 : 1) } : { restSec: Math.max(0, e.restSec + (down ? -30 : 30)) };
          p = updatePlanExercise(p, "d", i, patch);
          (down ? cut : grew).add(i);
        }
      }
      for (const line of planErrors(p, 16, base)) {
        checked++;
        for (const i of cut) expect(line).not.toContain(keepWhole(base.days[0].exercises[i].name));
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

describe("measured work at the steppers' floor is as short as it goes", () => {
  const heavy = { ...opened, days: [{ ...opened.days[0], estMinutes: 60 }] };
  // What one stepper move can take off, as the editor moves it: a set, the rest, or the amount down to its floor.
  // Thirty copies, so rounding to whole minutes cannot hide a small change.
  const copies = (e) => Array.from({ length: 30 }, () => e);
  const canGoDown = (q, e) => {
    const b = stepperBounds(e, exerciseLimits(e, 16));
    const [lo, hi] = (e.reps.match(/\d+/g) ?? []).map(Number);
    const moves = [{ sets: e.sets - 1 }, { restSec: 0 }, { repsLow: b.reps[0], repsHigh: b.reps[0] }];
    const now = itemMinutes(copies(e));
    return moves.some((m) => {
      if (m.sets !== undefined && e.sets <= b.sets[0]) return false;
      if (m.repsLow !== undefined && Math.max(lo ?? 0, hi ?? 0) <= b.reps[0]) return false;
      const moved = updatePlanExercise(q, "d", last(q), m).days[0].exercises.at(-1);
      return itemMinutes(copies(moved)) < now;
    });
  };
  it("a 1-minute bike ride says so, not “Make Bike ride shorter”", () => {
    const ride = addPlanExercise(heavy, "d", exerciseById("ride-minutes"));
    const atFloor = updatePlanExercise(ride, "d", last(ride), { sets: 1, repsLow: 1, repsHigh: 1 });
    const item = atFloor.days[0].exercises.at(-1);
    expect(shortestAlready(item, 1, 1)).toBe("shortest");
    expect(shortestAlready(item, 1, 2)).toBe("shortest");
    expect(shortestAlready({ ...item, reps: "2" }, 1, 1)).toBeNull();
    const [line] = planErrors(atFloor, 16, heavy);
    expect(line).toEndWith(`${exerciseById("ride-minutes").name} is already as short as it goes. Take a set off another exercise, or take something out.`);
  });
  it("every exercise in the library, at one set and its usual amount or at the floor: the line matches what a stepper can do", () => {
    let checked = 0;
    let atFloor = 0;
    for (const ex of EXERCISES.filter((x) => !heavy.days[0].exercises.some((e) => e.id === x.id))) {
      const p = addPlanExercise(heavy, "d", ex);
      const one = updatePlanExercise(p, "d", last(p), { sets: 1 });
      const floor = stepperBounds(ex, exerciseLimits(ex, 16)).reps[0];
      for (const q of [one, updatePlanExercise(one, "d", last(one), { repsLow: floor, repsHigh: floor })]) {
        const item = q.days[0].exercises.at(-1);
        const can = canGoDown(q, item);
        expect(shortestAlready(item, LIMITS.sets[0], floor) === null).toBe(can);
        const line = planErrors(q, 16, heavy)[0];
        if (!line) continue;
        checked++;
        if (!can) atFloor++;
        expect(line.includes(" shorter, or take something out.")).toBe(can);
        if (!can) expect(line).toMatch(/always takes|already as short as it goes/);
      }
    }
    expect(checked).toBeGreaterThan(50);
    expect(atFloor).toBeGreaterThan(10);
  });
});

describe("the coach's next steps name the way in, from the app's own words", () => {
  it("both lines say Train, then Edit or switch plan, as the tab and the button are named", () => {
    const way = `${t("screens:tabs.layout.train")}, then ${t("screens:tabs.train.editOrSwitchPlan")}`;
    expect(t("coach:plan.noneToApplyYouth", { max: 60 })).toContain(`(${way})`);
    expect(t("coach:plan.noneToApply")).toEndWith(`: ${way}.`);
    expect(t("coach:plan.noneToApply")).not.toContain("Edit plan");
  });
  it("both are still taken out of a reply sent back to the model", () => {
    for (const line of [t("coach:plan.noneToApplyYouth", { max: 60 }), t("coach:plan.noneToApply")]) {
      expect(withoutApplyPromise(`Keep going.\n\n${line}`)).toBe("Keep going.");
    }
  });
});
