import { describe, expect, it } from "bun:test";
import { fieldValue, noteFigure, refusedText, report, savedFrom, stepBy, steppedTo, stepWeightKg, typedWeightKg } from "../src/typed-field.ts";
import { belowTheBar, liftDecimals, liftWeightValue, weightToKg, weightValue } from "../src/units.ts";
import { findSet, liveEntry, startWorkout, tickSet, updateSet, focusSet, setCountKind, setInputLabels, SET_MAX_KG, SET_MAX_REPS } from "../src/workout-session.ts";
import * as typedField from "../src/typed-field.ts";

const T = Date.parse("2026-12-10T18:00:00Z");
const day = {
  id: "tailored-upper-lower-0", dayLabel: "Thu", title: "Upper A", estMinutes: 58, load: "moderate",
  exercises: [
    { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] },
    { id: "neutral-pullup", name: "Neutral-grip pull-up", sets: 2, reps: "6-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] },
  ],
};
const programme = { id: "tailored-upper-lower", deloadEvery: 6 };
const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "cable", "machine", "bodyweight"], week: 2, deloadEvery: 6 };
const start = () => {
  let w = startWorkout({ id: "live-1", programme, day, date: "2026-12-10", week: 2, now: T, ctx });
  // A known starting weight on every set: 105 kg is 231.5 lb, as in the member run.
  for (const e of w.exercises) for (const s of e.sets) w = updateSet(w, s.id, { weightKg: 105, reps: 6 });
  return w;
};
const setOf = (w, id) => findSet(w, id).set;
const id = (w, ex, i) => w.exercises[ex].sets[i].id;

const MAX = { lb: liftWeightValue(SET_MAX_KG, "lb"), kg: SET_MAX_KG };
const savedText = (w, setId, unit) => String(liftWeightValue(setOf(w, setId).weightKg, unit));
const figure = (w, setId, unit) => liftWeightValue(setOf(w, setId).weightKg, unit);

/**
 * The logger's weight field, as the app runs it: each text the phone's field reports goes through report(), the field
 * keeps exactly that text, and what it saves is saved at once (updateSet). Text that saves nothing puts back exactly the
 * kilos the set held when the field took focus (the start of the run, or after the last + or −). Returns the workout,
 * the field and the notes.
 */
function reportAll(w, setId, texts, unit, typed = null, held = null) {
  const owner = `${setId}:weight`;
  const focusKg = setOf(w, setId).weightKg;
  const notes = [];
  for (const raw of texts) {
    const next = report(owner, raw, liftDecimals(unit), MAX[unit], liftWeightValue(focusKg, unit));
    typed = next.typed;
    w = updateSet(w, setId, { weightKg: next.restored ? focusKg : typedWeightKg(next.commit, unit, setOf(w, setId).weightKg, held, focusKg) });
    if (next.why) notes.push(next.why);
  }
  return { w, draft: typed, notes };
}
/** + or − as the app runs it: the weight steps the figure it shows (stepWeightKg), and the field shows the result. */
function plusWeight(w, setId, dir, step, unit, held = null) {
  const next = updateSet(w, setId, { weightKg: stepWeightKg(setOf(w, setId).weightKg, unit, dir, step, SET_MAX_KG, held) });
  const field = steppedTo(`${setId}:weight`, liftWeightValue(setOf(next, setId).weightKg, unit), liftDecimals(unit));
  return { w: next, typed: field.typed };
}
/** Typing key by key: the field reports each longer text. */
const typeWeight = (w, setId, text, unit, typed = null) => reportAll(w, setId, [...text].map((_, i) => text.slice(0, i + 1)), unit, typed);
const shown = (w, draft, setId, unit) => fieldValue(draft, `${setId}:weight`, savedText(w, setId, unit));

describe("the field shows what the member typed, and the set saves what that text saves", () => {
  it("the cursor is not the app's business: typed-field has no selection rules at all", () => {
    for (const gone of ["fieldSelection", "cursorMoved", "tappedInto", "HOLD_CAP_MS", "HOLD_MS", "readTyped", "whyRefused"]) expect(typedField[gone]).toBeUndefined();
    const next = report("s:weight", "225", 1, MAX.lb, 231.5);
    expect(Object.keys(next.typed).sort()).toEqual(["owner", "text"]);
  });

  it("typed 235 lb then ticked while the field is still focused: the set saves 235, not the old 231.5", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "235", "lb");
    const ticked = tickSet(w, s1, T + 60_000);
    expect(figure(ticked, s1, "lb")).toBe(235);
    expect(shown(ticked, draft, s1, "lb")).toBe("235");
    const entry = liveEntry(ticked);
    expect(liftWeightValue(entry.exercises[0].sets[0].weightKg, "lb")).toBe(235);
  });

  it("each key the phone reports is kept, even in a burst: 2, 22, 225 saves 225, and 23, 237 saves 237", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    // The platform's select-all replaced 231.5 with the first key; the rest go on the end.
    const a = reportAll(w0, s1, ["2", "22", "225"], "lb");
    expect(shown(a.w, a.draft, s1, "lb")).toBe("225");
    expect(figure(a.w, s1, "lb")).toBe(225);
    const b = reportAll(w0, s1, ["2", "23", "237"], "lb");
    expect(figure(tickSet(b.w, s1, T), s1, "lb")).toBe(237);
    // If the platform did not select (a key typed before the select-all), the field shows what it holds, and the set
    // saves that: never a figure other than the one on screen.
    const c = reportAll(w0, s1, ["231.52", "231.522"], "lb");
    expect(shown(c.w, c.draft, s1, "lb")).toBe("231.522");
    expect(figure(c.w, s1, "lb")).toBe(231.5);
  });

  it("typed then switched to the next set or exercise: the others show and keep their own weight", () => {
    const w0 = start();
    const [s1, s2, other] = [id(w0, 0, 0), id(w0, 0, 1), id(w0, 1, 0)];
    const { w, draft } = typeWeight(w0, s1, "235", "lb");
    const moved = focusSet(w, s2);
    expect(shown(moved, draft, s2, "lb")).toBe("231.5");
    expect(figure(moved, s2, "lb")).toBe(231.5);
    expect(shown(moved, draft, other, "lb")).toBe("231.5");
    expect(setOf(moved, other).weightKg).toBe(105);
    expect(figure(moved, s1, "lb")).toBe(235);
  });

  it("typed then + : steps from the typed weight, the field shows the result, and typing goes on from there", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w } = typeWeight(w0, s1, "235", "lb");
    const step = plusWeight(w, s1, 1, 5, "lb");
    expect(figure(step.w, s1, "lb")).toBe(240);
    expect(shown(step.w, step.typed, s1, "lb")).toBe("240");
    const after = reportAll(step.w, s1, ["2", "24", "245"], "lb", step.typed);
    expect(figure(after.w, s1, "lb")).toBe(245);
  });

  it("+ and − never go past the most a set holds, or below 0", () => {
    expect(stepBy("a", 9998, 1, 5, SET_MAX_REPS, 0).commit).toBe(10000);
    expect(stepBy("a", 2, -1, 5, SET_MAX_REPS, 0).commit).toBe(0);
    expect(liftWeightValue(stepWeightKg(499, "lb", 1, 5, SET_MAX_KG), "lb")).toBe(1102.3);
    expect(stepWeightKg(1, "lb", -1, 5, SET_MAX_KG)).toBe(0);
    expect(stepWeightKg(499, "kg", 1, 2.5, SET_MAX_KG)).toBe(500);
  });

  it("“110.” shows as typed and saves 110; on blur the field shows 110", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "110.", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("110.");
    expect(figure(w, s1, "lb")).toBe(110);
    expect(shown(w, null, s1, "lb")).toBe("110");
  });

  it("pounds keep the tenth typed: 110.2, 55.1, 999.9 and 1102.3 save as typed", () => {
    for (const typed of ["110.2", "55.1", "999.9", "1102.3"]) {
      const w0 = start();
      const s1 = id(w0, 0, 0);
      const { w, draft, notes } = typeWeight(w0, s1, typed, "lb");
      expect(figure(w, s1, "lb")).toBe(Number(typed));
      expect(shown(w, draft, s1, "lb")).toBe(typed);
      expect(notes).toEqual([]);
    }
  });

  it("every pound weight to a tenth comes back the same from the kilos stored", () => {
    for (let tenths = 0; tenths <= 11023; tenths++) {
      const lb = tenths / 10;
      const kg = Math.round(weightToKg(lb, "lb") * 100) / 100;
      expect(liftWeightValue(kg, "lb")).toBe(lb);
    }
  });
});

describe("what a text saves (savedFrom)", () => {
  it("more decimals than the unit shows: the extra digits are ignored, never rounded, and the note says why", () => {
    expect(savedFrom("110.25", 1, MAX.lb)).toEqual({ value: 110.2, why: "decimals" });
    expect(savedFrom("110.29", 1, MAX.lb)).toEqual({ value: 110.2, why: "decimals" });
    expect(savedFrom("82.375", 2, MAX.kg)).toEqual({ value: 82.37, why: "decimals" });
    expect(savedFrom("8.5", 0, SET_MAX_REPS)).toEqual({ value: 8, why: "whole" });
    expect(savedFrom("8.", 0, SET_MAX_REPS)).toEqual({ value: 8, why: null });
  });

  it("the field keeps 110.25 as typed, the row shows 110.2, and after blur the field shows 110.2", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft, notes } = typeWeight(w0, s1, "110.25", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("110.25");
    expect(figure(w, s1, "lb")).toBe(110.2);
    expect(notes).toEqual(["decimals"]);
    expect(shown(w, null, s1, "lb")).toBe("110.2");
    // Delete then 3: 110.2, 110.23 (still 110.2), then Delete, Delete, 3: 110.3. Every key is in the field.
    const after = reportAll(w, s1, ["110.2", "110.", "110.3"], "lb", draft);
    expect(shown(after.w, after.draft, s1, "lb")).toBe("110.3");
    expect(figure(after.w, s1, "lb")).toBe(110.3);
  });

  it("more than a set holds, or not a number, is not saved: the set goes back to the weight it held at focus, and the note says why", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const over = typeWeight(w0, s1, "1103", "lb");
    expect(shown(over.w, over.draft, s1, "lb")).toBe("1103");
    // 1, 11 and 110 were saved on the way; 1103 is more than a set holds, so the set is back to the 105 kg it held.
    expect(setOf(over.w, s1).weightKg).toBe(105);
    expect(over.notes).toEqual(["max"]);
    expect(shown(over.w, null, s1, "lb")).toBe("231.5");
    expect(savedFrom("5001", 2, MAX.kg)).toEqual({ value: null, why: "max" });
    expect(savedFrom("1234567", 2, 1e9)).toEqual({ value: 1234567, why: null });
    expect(savedFrom("10001", 0, SET_MAX_REPS)).toEqual({ value: null, why: "max" });
    expect(savedFrom("10000", 0, SET_MAX_REPS)).toEqual({ value: 10000, why: null });
    for (const raw of ["12a", "1 2", "1.2.3", "-5", " 12", "e5", "١٢"]) expect(savedFrom(raw, 1, MAX.lb)).toEqual({ value: null, why: "number" });
    const letters = reportAll(w0, s1, ["1", "12", "12a"], "lb");
    expect(shown(letters.w, letters.draft, s1, "lb")).toBe("12a");
    expect(setOf(letters.w, s1).weightKg).toBe(105);
    expect(letters.notes).toEqual(["number"]);
  });

  it("an empty field or a lone point goes back to the held weight quietly; a comma counts as a point", () => {
    expect(savedFrom("", 1, MAX.lb)).toEqual({ value: null, why: null });
    expect(savedFrom(".", 1, MAX.lb)).toEqual({ value: null, why: null });
    expect(savedFrom(",", 1, MAX.lb)).toEqual({ value: null, why: null });
    expect(savedFrom("110,2", 1, MAX.lb)).toEqual({ value: 110.2, why: null });
    expect(savedFrom(".5", 1, MAX.lb)).toEqual({ value: 0.5, why: null });
    expect(savedFrom("007", 0, SET_MAX_REPS)).toEqual({ value: 7, why: null });
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const emptied = reportAll(w0, s1, ["231.", "231", "23", "2", ""], "lb");
    expect(shown(emptied.w, emptied.draft, s1, "lb")).toBe("");
    expect(setOf(emptied.w, s1).weightKg).toBe(105);
    expect(emptied.notes).toEqual([]);
    const point = reportAll(w0, s1, ["."], "lb");
    expect(setOf(point.w, s1).weightKg).toBe(105);
  });

  it("the on-screen try 12: 225 appended to 110 (no select-all) passes 1102 but ends at 110, never 1102", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: weightToKg(110, "lb") });
    const focusKg = setOf(w, s1).weightKg;
    expect(figure(w, s1, "lb")).toBe(110);
    const seen = [];
    let typed = null;
    for (const raw of ["1102", "11022", "110225"]) {
      const next = report(`${s1}:weight`, raw, 1, MAX.lb, liftWeightValue(focusKg, "lb"));
      typed = next.typed;
      w = updateSet(w, s1, { weightKg: next.restored ? focusKg : typedWeightKg(next.commit, "lb", setOf(w, s1).weightKg, null, focusKg) });
      seen.push(figure(w, s1, "lb"));
    }
    // 1102 is a weight a set can hold, so it shows while the field reads 1102; once the text moves past it to something
    // no set holds, the set is back at 110, and stays there.
    expect(seen).toEqual([1102, 110, 110]);
    expect(setOf(w, s1).weightKg).toBe(focusKg);
    expect(shown(w, typed, s1, "lb")).toBe("110225");
    expect(shown(w, null, s1, "lb")).toBe("110");
  });

  it("the on-screen try 13: 180 appended to 110 ends at 110 with the note, and the field shows 110 after blur", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: weightToKg(110, "lb") });
    const focusKg = setOf(w, s1).weightKg;
    const run = reportAll(w, s1, ["1101", "11018", "110180"], "lb");
    expect(shown(run.w, run.draft, s1, "lb")).toBe("110180");
    expect(setOf(run.w, s1).weightKg).toBe(focusKg);
    expect(run.notes).toEqual(["max", "max"]);
    expect(shown(run.w, null, s1, "lb")).toBe("110");
  });

  it("+ or − moves the held weight: text that saves nothing after a press goes back to the stepped weight", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const step = plusWeight(w0, s1, 1, 5, "lb");
    expect(figure(step.w, s1, "lb")).toBe(236.5);
    const run = reportAll(step.w, s1, ["236.59", "236.599x"], "lb", step.typed);
    expect(figure(run.w, s1, "lb")).toBe(236.5);
    expect(setOf(run.w, s1).weightKg).toBe(setOf(step.w, s1).weightKg);
  });

  it("each focus or touch takes the held figure again from the set as stored: weight, 1, reps, weight, 1351 goes back to 1", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const first = figure(w0, s1, "lb");
    // Focus the weight, type 1: the set saves 1 lb.
    const a = typeWeight(w0, s1, "1", "lb");
    expect(figure(a.w, s1, "lb")).toBe(1);
    // Focus reps: the weight is left alone.
    const b = reportAll(a.w, s1, [], "lb");
    expect(figure(b.w, s1, "lb")).toBe(1);
    // Tap the weight again (a focus, or a touch in a field the platform never reported losing): the held figure is
    // the set's stored figure now, 1. The keys go in before the old 1 (Android placed the cursor at the tap).
    const c = reportAll(b.w, s1, ["11", "131", "1351"], "lb", null);
    expect(c.draft.text).toBe("1351");
    expect(c.notes).toEqual(["max"]);
    expect(figure(c.w, s1, "lb")).toBe(1);
    expect(setOf(c.w, s1).weightKg).toBe(setOf(a.w, s1).weightKg);
    // The figure from the first focus is never the one put back.
    expect(first).not.toBe(1);
    // The same on iPhone, where the keys go on the end: 1, then 135 fast, reads 1135 and keeps 1.
    const d = reportAll(b.w, s1, ["11", "113", "1135"], "lb", null);
    expect(d.draft.text).toBe("1135");
    expect(figure(d.w, s1, "lb")).toBe(1);
  });

  it("text that saves nothing says what the set kept, in the field's own words", () => {
    expect(refusedText("max", "lb", 180)).toBe("Kept 180 lb. That’s the most one set holds.");
    expect(refusedText("max", "lb", 1102.3)).toBe("Kept 1,102.3 lb. That’s the most one set holds.");
    expect(refusedText("max", "kg", 82.37)).toBe("Kept 82.37 kg. That’s the most one set holds.");
    expect(refusedText("number", "kg", 100.25)).toBe("Kept 100.25 kg. Numbers only here.");
    expect(refusedText("max", "reps", 10)).toBe("Kept 10 reps. That’s the most one set holds.");
    expect(refusedText("max", "reps", 1)).toBe("Kept 1 rep. That’s the most one set holds.");
    expect(refusedText("number", "seconds", 45)).toBe("Kept 45 sec. Numbers only here.");
    expect(refusedText("max", "metres", 800)).toBe("Kept 800 m. That’s the most one set holds.");
    expect(refusedText("max", "minutes", 30)).toBe("Kept 30 min. That’s the most one set holds.");
    expect(refusedText("max", "rounds", 6)).toBe("Kept 6 rounds. That’s the most one set holds.");
    expect(refusedText("max", "calories", 15)).toBe("Kept 15 cal. That’s the most one set holds.");
  });

  it("every note says what the set holds: “Saved” for a new figure, “Kept” when it is the one held at the tap", () => {
    // Extra decimals and a point in a whole number save what is left. A new figure is “Saved”.
    expect(refusedText("decimals", "lb", 110.2, 100)).toBe("Saved 110.2 lb. Pounds go to one decimal place.");
    expect(refusedText("decimals", "kg", 82.37, 80)).toBe("Saved 82.37 kg. Kilos go to two decimal places.");
    expect(refusedText("decimals", "lb", 1102.3, 0)).toBe("Saved 1,102.3 lb. Pounds go to one decimal place.");
    expect(refusedText("whole", "reps", 10, 8)).toBe("Saved 10 reps. Reps are whole numbers.");
    expect(refusedText("whole", "seconds", 30, 45)).toBe("Saved 30 sec. Seconds are whole numbers.");
    expect(refusedText("whole", "metres", 800, 400)).toBe("Saved 800 m. Metres are whole numbers.");
    // The same figure the set already had is “Kept”.
    expect(refusedText("decimals", "lb", 231.5, 231.5)).toBe("Kept 231.5 lb. Pounds go to one decimal place.");
    expect(refusedText("whole", "reps", 1, 1)).toBe("Kept 1 rep. Reps are whole numbers.");
    // Too much or not a number always goes back to the held figure, so it is always “Kept”.
    expect(refusedText("max", "lb", 180, 180)).toBe("Kept 180 lb. That’s the most one set holds.");
  });

  it("the tester's case: 231.5 with 225 typed on the end says the set kept 231.5", () => {
    // iPhone, keys added to the old number after a fast tap: “231.5225”. The note used to say only “Pounds go to one
    // decimal place.”, and the member could not tell the set had kept 231.5.
    const next = report("s1:weight", "231.5225", 1, 1102.3, 231.5);
    expect(next.commit).toBe(231.5);
    expect(next.restored).toBe(false);
    expect(refusedText(next.why, "lb", noteFigure(next, 231.5, false), 231.5)).toBe("Kept 231.5 lb. Pounds go to one decimal place.");
    // 110.25 over a set that held 100 saves 110.2, and says so.
    const typed = report("s1:weight", "110.25", 1, 1102.3, 100);
    expect(refusedText(typed.why, "lb", noteFigure(typed, 100, false), 100)).toBe("Saved 110.2 lb. Pounds go to one decimal place.");
    // 2000 goes back to the held figure.
    const big = report("s1:weight", "2000", 1, 1102.3, 225);
    expect(refusedText(big.why, "lb", noteFigure(big, 225, false), 225)).toBe("Kept 225 lb. That’s the most one set holds.");
  });

  it("an empty weight showing its placeholder ends its note with no figure; a figure typed into it does", () => {
    const big = report("s1:weight", "2000", 1, 1102.3, 0);
    expect(noteFigure(big, 0, true)).toBe(null);
    expect(refusedText(big.why, "lb", noteFigure(big, 0, true), 0)).toBe("That’s the most one set holds.");
    const fine = report("s1:weight", "60.25", 2, 500, 0);
    expect(noteFigure(fine, 0, true)).toBe(60.25);
    const extra = report("s1:weight", "60.255", 2, 500, 0);
    expect(refusedText(extra.why, "kg", noteFigure(extra, 0, true), 0)).toBe("Saved 60.25 kg. Kilos go to two decimal places.");
    // Without a placeholder, 0 is a real figure.
    expect(noteFigure(big, 0, false)).toBe(0);
  });

  it("the words for each reason come from the language file", () => {
    expect(refusedText("decimals", "lb")).toBe("Pounds go to one decimal place.");
    expect(refusedText("decimals", "kg")).toBe("Kilos go to two decimal places.");
    expect(refusedText("whole", "reps")).toBe("Reps are whole numbers.");
    expect(refusedText("max", "lb")).toBe("That’s the most one set holds.");
    expect(refusedText("number", "kg")).toBe("Numbers only here.");
  });

  it("a point in a whole-number field names what the field counts, in its label's words", () => {
    const cases = [
      ["bench-press", "Barbell bench press", "reps", "Reps", "Reps are whole numbers."],
      ["push-up", "Push-up", "reps", "Reps", "Reps are whole numbers."],
      ["front-plank", "Forearm plank", "seconds", "Seconds", "Seconds are whole numbers."],
      ["farmers-carry", "Dumbbell farmer’s carry", "seconds", "Seconds", "Seconds are whole numbers."],
      ["run-distance", "Run", "metres", "Metres", "Metres are whole numbers."],
      ["sled-push-distance", "Weighted sled push", "metres", "Metres", "Metres are whole numbers."],
      ["run-minutes", "Run", "minutes", "Minutes", "Minutes are whole numbers."],
      ["bench-rounds-12", "Benchmark: twelve-minute rounds", "rounds", "Rounds", "Rounds are whole numbers."],
      ["row-calories", "Row", "calories", "Calories", "Calories are whole numbers."],
    ];
    for (const [exId, name, kind, label, words] of cases) {
      expect(setCountKind(exId, name)).toBe(kind);
      expect(setInputLabels(exId, name, "lb").reps).toBe(label);
      const next = report(`s:${kind}`, "30.5", 0, 10000, 12);
      expect(next.typed.text).toBe("30.5");
      expect(next.commit).toBe(30);
      expect(refusedText(next.why, kind)).toBe(words);
      expect(refusedText("max", kind)).toBe("That’s the most one set holds.");
      expect(refusedText("number", kind)).toBe("Numbers only here.");
    }
  });

  it("a weight under the empty bar is below the bar, not “just the bar”", () => {
    expect(belowTheBar(5, 45)).toBe(true);
    expect(belowTheBar(44.9, 45)).toBe(true);
    expect(belowTheBar(45, 45)).toBe(false);
    expect(belowTheBar(19.99, 20)).toBe(true);
    expect(belowTheBar(20, 20)).toBe(false);
    expect(belowTheBar(weightValue(20.41, "lb", 2), 45)).toBe(false);
  });
});

describe("any sequence of reports keeps the contract (generator)", () => {
  // A small seeded generator, so a failure always replays.
  let seed = 20261225;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
  const KEYS = ["0", "1", "2", "3", "4", "5", "7", "9", ".", ".", ",", "a", " ", "-"];
  const PASTES = ["225", "110.25", "1103", "82.375", "", ".", "12a", "1 2", "0.5", "99999999", "1,5", "5001"];

  /** The next text the phone reports, from what the field holds now: a key, Delete, a mid edit, select-all then type, a paste. */
  function edit(text) {
    const at = Math.floor(rnd() * (text.length + 1));
    switch (Math.floor(rnd() * 7)) {
      case 0: case 1: return text + pick(KEYS);
      case 2: return text.slice(0, -1);
      case 3: return text.slice(0, at) + pick(KEYS) + text.slice(at);
      case 4: return text.slice(0, Math.max(0, at - 1)) + text.slice(at);
      case 5: return pick(KEYS);
      default: return pick(PASTES);
    }
  }

  it("200,000 reports over weight and reps fields, in pounds and kilos, with + and −, focus, blur and moving set", () => {
    let checks = 0;
    for (const unit of ["lb", "kg"]) {
      let w = start();
      const sets = [id(w, 0, 0), id(w, 0, 1), id(w, 0, 2), id(w, 1, 0), id(w, 1, 1)];
      let set = sets[0];
      let kind = "weight";
      let typed = null;
      let focused = false;
      // What the field holds to go back to: the set's kilos or count when it took focus, or after the last + or −.
      let focusKg = 0;
      let focusReps = 0;
      const hold = (x) => { focusKg = setOf(x, set).weightKg; focusReps = setOf(x, set).reps; };
      const heldFigure = () => (kind === "weight" ? liftWeightValue(focusKg, unit) : focusReps);
      const held = new Map(sets.map((s) => [s, setOf(w, s).weightKg]));
      const decimals = () => (kind === "weight" ? liftDecimals(unit) : 0);
      const max = () => (kind === "weight" ? MAX[unit] : SET_MAX_REPS);
      const owner = () => `${set}:${kind}`;
      const savedOf = (x) => (kind === "weight" ? figure(x, set, unit) : setOf(x, set).reps);
      const fieldText = (x) => fieldValue(typed, owner(), String(savedOf(x)));
      for (let n = 0; n < 100_000; n++) {
        const others = sets.filter((s) => s !== set).map((s) => JSON.stringify(setOf(w, s)));
        const r = rnd();
        if (!focused || r < 0.02) {
          // Blur, maybe to another field or set: the field shows the saved figure.
          typed = null;
          if (focused && fieldText(w) !== String(savedOf(w))) throw new Error("after blur the field is not the saved figure");
          if (rnd() < 0.5) set = pick(sets);
          kind = rnd() < 0.7 ? "weight" : "reps";
          focused = true;
          hold(w);
          continue;
        }
        if (r < 0.08) {
          const dir = rnd() < 0.5 ? 1 : -1;
          if (kind === "weight") {
            const step = unit === "lb" ? 5 : 2.5;
            w = updateSet(w, set, { weightKg: stepWeightKg(setOf(w, set).weightKg, unit, dir, step, SET_MAX_KG, held.get(set)) });
            typed = steppedTo(owner(), figure(w, set, unit), decimals()).typed;
          } else {
            const next = stepBy(owner(), setOf(w, set).reps, dir, 1, SET_MAX_REPS, 0);
            w = updateSet(w, set, { reps: next.commit });
            typed = next.typed;
          }
          if (fieldText(w) !== String(savedOf(w))) throw new Error(`+/− field ${fieldText(w)} vs saved ${savedOf(w)}`);
          hold(w);
        } else {
          const raw = edit(fieldText(w));
          const next = report(owner(), raw, decimals(), max(), heldFigure());
          typed = next.typed;
          if (kind === "weight") {
            w = updateSet(w, set, { weightKg: next.restored ? focusKg : typedWeightKg(next.commit, unit, setOf(w, set).weightKg, held.get(set), focusKg) });
          } else {
            w = updateSet(w, set, { reps: next.commit });
          }
          // (a) the field is handed exactly the text it reported.
          if (fieldText(w) !== raw) throw new Error(`field ${fieldText(w)} vs reported ${raw}`);
          // (b) the saved figure is the savable reading of the last text, or else the held figure (the exact kilos):
          // never a typed prefix or anything else.
          const want = savedFrom(raw, decimals(), max()).value;
          if (savedOf(w) !== (want === null ? heldFigure() : want)) throw new Error(`${unit} ${kind} "${raw}": saved ${savedOf(w)}, want ${want ?? heldFigure()}`);
          if (want === null && kind === "weight" && setOf(w, set).weightKg !== focusKg) throw new Error(`${unit} "${raw}": kilos ${setOf(w, set).weightKg}, held ${focusKg}`);
        }
        // (d) nothing is written to another set.
        sets.filter((s) => s !== set).forEach((s, i) => { if (JSON.stringify(setOf(w, s)) !== others[i]) throw new Error("another set changed"); });
        checks++;
      }
    }
    expect(checks).toBeGreaterThan(150_000);
  }, 30_000);
});

describe("+ and − show the number at the field's precision", () => {
  it("pounds, a set holding 60 kg: + shows 137.3 in the field, as on the row, never 137.28", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: 60 });
    expect(stepBy(`${s1}:weight`, weightValue(60, "lb", 2), 1, 5, MAX.lb, liftDecimals("lb")).typed.text).toBe("137.3");
    const plus = plusWeight(w, s1, 1, 5, "lb");
    expect(shown(plus.w, plus.typed, s1, "lb")).toBe("137.3");
    expect(String(figure(plus.w, s1, "lb"))).toBe("137.3");
    const after = reportAll(plus.w, s1, ["137.", "137.5"], "lb", plus.typed);
    expect(shown(after.w, after.draft, s1, "lb")).toBe("137.5");
    expect(figure(after.w, s1, "lb")).toBe(137.5);
  });

  it("every 0.01 kg up to 495, pounds and kilos: + gives a figure the field takes, and + then − gives back exactly the kilos", () => {
    for (const [unit, step] of [["lb", 5], ["lb", 2.5], ["kg", 2.5], ["kg", 1.25]]) {
      for (let hundredths = 0; hundredths <= 49500; hundredths++) {
        const kg = hundredths / 100;
        const up = stepWeightKg(kg, unit, 1, step, SET_MAX_KG);
        const field = steppedTo("s:weight", liftWeightValue(up, unit), liftDecimals(unit));
        const read = savedFrom(field.typed.text, liftDecimals(unit), Number.POSITIVE_INFINITY);
        if (read.why !== null || read.value !== liftWeightValue(up, unit)) throw new Error(`${unit} ${kg}: ${field.typed.text}`);
        const down = stepWeightKg(up, unit, -1, step, SET_MAX_KG, kg);
        if (down !== kg) throw new Error(`${unit} ${step}: ${kg} + then − gave ${down}`);
      }
    }
  });
});

describe("typing back the figure a set shows keeps its kilos (fix round 2)", () => {
  it("22.25 kg shows 49.1 lb; typed back it stays 22.25 kg, never 22.27", () => {
    expect(liftWeightValue(22.25, "lb")).toBe(49.1);
    expect(typedWeightKg(49.1, "lb", 22.25)).toBe(22.25);
    // A different figure is its own conversion, as before.
    expect(typedWeightKg(49.2, "lb", 22.25)).toBe(weightToKg(49.2, "lb"));
  });

  it("typed back key by key over the selected figure (4, 49, 49., 49.1): it ends at the kilos the set opened with", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: 22.25 });
    const held = setOf(w, s1).weightKg;
    const typed = reportAll(w, s1, ["4", "49", "49.", "49.1"], "lb", null, held);
    expect(shown(typed.w, typed.draft, s1, "lb")).toBe("49.1");
    expect(setOf(typed.w, s1).weightKg).toBe(22.25);
  });

  it("every 0.01 kg from 0 to 500: typing back the pound figure shown keeps the kilos identical; any other figure saves its own conversion", () => {
    for (let hundredths = 0; hundredths <= 50000; hundredths++) {
      const kg = hundredths / 100;
      const lb = liftWeightValue(kg, "lb");
      if (typedWeightKg(lb, "lb", kg) !== kg) throw new Error(`${kg} kg shown ${lb} lb, typed back gave ${typedWeightKg(lb, "lb", kg)}`);
      if (typedWeightKg(lb, "lb", 0, kg) !== kg && lb !== 0) throw new Error(`${kg} kg held, typed back gave another weight`);
      const other = Math.round((lb + 0.1) * 10) / 10;
      if (typedWeightKg(other, "lb", kg) !== weightToKg(other, "lb")) throw new Error(`${other} lb over ${kg} kg is not its own conversion`);
      if (typedWeightKg(kg, "kg", kg) !== kg) throw new Error(`${kg} kg typed back changed`);
    }
  });
});

describe("a run of + or − stays on the step (fix round 3)", () => {
  // As main stepped kilos: from the kilos, one step, to 0.01 kg.
  const mainKg = (kg, dir, step) => Math.min(SET_MAX_KG, Math.max(0, Math.round((kg + dir * step) * 100) / 100));
  const stored = (kg) => Math.round(kg * 100) / 100; // as updateSet keeps it

  it("from 45 lb, + reads 50, 55, … 100, 105, 110, never 105.1; from 135, the 10th press reads 185", () => {
    let kg = stored(weightToKg(45, "lb"));
    const held = kg;
    const seen = [];
    for (let n = 1; n <= 19; n++) {
      kg = stepWeightKg(kg, "lb", 1, 5, SET_MAX_KG, held);
      seen.push(liftWeightValue(kg, "lb"));
    }
    expect(seen).toEqual(Array.from({ length: 19 }, (_, i) => 50 + i * 5));
    kg = stored(weightToKg(135, "lb"));
    for (let n = 1; n <= 10; n++) kg = stepWeightKg(kg, "lb", 1, 5, SET_MAX_KG);
    expect(liftWeightValue(kg, "lb")).toBe(185);
  });

  it("every whole and half pound from 0 to 1,000, 40 presses of + and of −, 5 and 2.5 lb: each figure is the start plus n steps", () => {
    const top = liftWeightValue(SET_MAX_KG, "lb");
    for (const step of [5, 2.5]) {
      for (let halves = 0; halves <= 2000; halves++) {
        const start = halves / 2;
        for (const dir of [1, -1]) {
          let kg = stored(weightToKg(start, "lb"));
          const held = kg;
          for (let n = 1; n <= 40; n++) {
            kg = stepWeightKg(kg, "lb", dir, step, SET_MAX_KG, held);
            const want = Math.min(top, Math.max(0, Math.round((start + dir * n * step) * 10) / 10));
            if (liftWeightValue(kg, "lb") !== want) throw new Error(`${start} lb, ${dir > 0 ? "+" : "−"}${step} × ${n}: ${liftWeightValue(kg, "lb")}, not ${want}`);
          }
        }
      }
    }
  });

  it("+ then − from any stored 0.01 kg gives back the identical kilos, in pounds and kilos", () => {
    for (const [unit, step] of [["lb", 5], ["lb", 2.5], ["kg", 2.5], ["kg", 1.25], ["kg", 5]]) {
      for (let hundredths = 0; hundredths <= 49000; hundredths++) {
        const kg = hundredths / 100;
        const up = stepWeightKg(kg, unit, 1, step, SET_MAX_KG, kg);
        const back = stepWeightKg(up, unit, -1, step, SET_MAX_KG, kg);
        if (back !== kg) throw new Error(`${unit} ${step}: ${kg} kg, + then − gave ${back}`);
      }
    }
  });

  it("kilo members step exactly as on main, for every 0.01 kg from 0 to 500", () => {
    for (const step of [1.25, 2.5, 5]) {
      for (let hundredths = 0; hundredths <= 50000; hundredths++) {
        const kg = hundredths / 100;
        for (const dir of [1, -1]) {
          if (stepWeightKg(kg, "kg", dir, step, SET_MAX_KG, kg) !== mainKg(kg, dir, step)) throw new Error(`kg ${kg} ${dir} ${step}`);
        }
      }
    }
  });
});

describe("how long the note stays", () => {
  it("holds 2.5 seconds at ordinary text sizes and 4 seconds from 1.35 times the default", () => {
    expect(typedField.refusedNoteMs(1)).toBe(2500);
    expect(typedField.refusedNoteMs(0.82)).toBe(2500);
    expect(typedField.refusedNoteMs(1.235)).toBe(2500);
    expect(typedField.refusedNoteMs(1.34)).toBe(2500);
    expect(typedField.refusedNoteMs(1.35)).toBe(4000);
    expect(typedField.refusedNoteMs(1.53)).toBe(4000);
    expect(typedField.refusedNoteMs(3.12)).toBe(4000);
    expect(typedField.REFUSED_NOTE_LONG_MS).toBeGreaterThan(typedField.REFUSED_NOTE_MS);
  });
});
