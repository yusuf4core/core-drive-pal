import { describe, expect, it } from "bun:test";
import { cursorMoved, fieldSelection, fieldValue, HOLD_CAP_MS, readTyped, refusedText, report, stepBy, steppedTo, stepWeightKg, tappedInto, typedWeightKg, whyRefused } from "../src/typed-field.ts";
import { liftDecimals, liftWeightValue, weightToKg, weightValue } from "../src/units.ts";
import { findSet, liveEntry, startWorkout, tickSet, updateSet, focusSet, setCountKind, setInputLabels, SET_MAX_KG, SET_MAX_REPS } from "../src/workout-session.ts";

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

/**
 * The logger's weight field, as the app runs it: each text the phone's field reports goes through report(), from the
 * latest state (never a render's copy), and its number is saved at once (updateSet). Returns the workout and the field.
 */
function reportAll(w, setId, texts, unit, typed = null) {
  const owner = `${setId}:weight`;
  for (const raw of texts) {
    const next = report(typed, owner, raw, liftDecimals(unit), MAX[unit], fieldValue(typed, owner, savedText(w, setId, unit)));
    typed = next.typed;
    if (next.commit !== null) w = updateSet(w, setId, { weightKg: typedWeightKg(next.commit, unit, setOf(w, setId).weightKg) });
  }
  return { w, draft: typed };
}
/**
 * + or − as the app runs it: the weight steps the figure it shows (stepWeightKg), and while typing the field shows what the set
 * now shows, at the field's precision (steppedTo).
 */
function plusWeight(w, setId, dir, step, unit, held = null) {
  const next = updateSet(w, setId, { weightKg: stepWeightKg(setOf(w, setId).weightKg, unit, dir, step, SET_MAX_KG, held) });
  const field = steppedTo(`${setId}:weight`, liftWeightValue(setOf(next, setId).weightKg, unit), liftDecimals(unit));
  return { w: next, typed: field.typed };
}
/** Typing key by key: the field reports each longer text. */
const typeWeight = (w, setId, text, unit, typed = null) => reportAll(w, setId, [...text].map((_, i) => text.slice(0, i + 1)), unit, typed);
const shown = (w, draft, setId, unit) => fieldValue(draft, `${setId}:weight`, savedText(w, setId, unit));
/** The rule: whenever the field shows a number, it is the number saved for the set. */
function agrees(w, draft, setId, unit) {
  const text = shown(w, draft, setId, unit);
  const read = readTyped(text, liftDecimals(unit), Number.POSITIVE_INFINITY);
  if (read && read.value !== null) expect(liftWeightValue(setOf(w, setId).weightKg, unit)).toBe(read.value);
}

describe("a typed weight is the weight saved", () => {
  it("typed 235 lb then ticked while the field is still focused: the set saves 235, not the old 231.5", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "235", "lb");
    const ticked = tickSet(w, s1, T + 60_000);
    expect(liftWeightValue(setOf(ticked, s1).weightKg, "lb")).toBe(235);
    expect(shown(ticked, draft, s1, "lb")).toBe("235");
    // What the server is sent for the set (only ticked sets go): one write, with 235.
    const entry = liveEntry(ticked);
    expect(liftWeightValue(entry.exercises[0].sets[0].weightKg, "lb")).toBe(235);
  });

  it("typed then switched to the next set: the next set shows its own weight, never the typed one", () => {
    const w0 = start();
    const [s1, s2] = [id(w0, 0, 0), id(w0, 0, 1)];
    const { w, draft } = typeWeight(w0, s1, "235", "lb");
    const moved = focusSet(w, s2);
    expect(shown(moved, draft, s2, "lb")).toBe("231.5");
    expect(liftWeightValue(setOf(moved, s2).weightKg, "lb")).toBe(231.5);
    // And the set typed into kept what was typed.
    expect(liftWeightValue(setOf(moved, s1).weightKg, "lb")).toBe(235);
  });

  it("typed then switched exercise: the other exercise's set is untouched", () => {
    const w0 = start();
    const other = id(w0, 1, 0);
    const { w, draft } = typeWeight(w0, id(w0, 0, 0), "185", "lb");
    expect(shown(w, draft, other, "lb")).toBe("231.5");
    expect(setOf(w, other).weightKg).toBe(105);
  });

  it("typed then Back, the app put away, or Finish: the workout on the phone already has it", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w } = typeWeight(w0, s1, "185", "lb");
    // Nothing waits for the field to lose focus: the saved workout is already 185.
    expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(185);
  });

  it("typed then + : steps from the typed weight, and the field shows the result, all of it selected", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w } = typeWeight(w0, s1, "235", "lb");
    const step = plusWeight(w, s1, 1, 5, "lb");
    const plus = step.w;
    expect(liftWeightValue(setOf(plus, s1).weightKg, "lb")).toBe(240);
    expect(shown(plus, step.typed, s1, "lb")).toBe("240");
    expect(fieldSelection(step.typed, `${s1}:weight`)).toEqual({ start: 0, end: 3 });
    // Then 2, 4, 5 typed over the selection: 2, 24, 245.
    const after = reportAll(plus, s1, ["2", "24", "245"], "lb", step.typed);
    expect(liftWeightValue(setOf(after.w, s1).weightKg, "lb")).toBe(245);
    agrees(after.w, after.draft, s1, "lb");
  });

  it("+ and − never go past the most a set holds, or below 0", () => {
    expect(stepBy("a", 9998, 1, 5, SET_MAX_REPS, 0).commit).toBe(10000);
    expect(stepBy("a", 2, -1, 5, SET_MAX_REPS, 0).commit).toBe(0);
    expect(liftWeightValue(stepWeightKg(499, "lb", 1, 5, SET_MAX_KG), "lb")).toBe(1102.3);
    expect(stepWeightKg(1, "lb", -1, 5, SET_MAX_KG)).toBe(0);
    expect(stepWeightKg(499, "kg", 1, 2.5, SET_MAX_KG)).toBe(500);
  });

  it("partial text stays while typing: “110.” shows as typed and saves 110", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "110.", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("110.");
    expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(110);
  });

  it("more than a set holds (500 kg, 1102.3 lb) is refused as it is typed, so nothing is capped to another number", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "2000", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("200");
    expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(200);
    const kg = typeWeight(w0, s1, "5001", "kg");
    expect(shown(kg.w, kg.draft, s1, "kg")).toBe("500");
    expect(setOf(kg.w, s1).weightKg).toBe(500);
    expect(readTyped("10001", 0, SET_MAX_REPS)).toBeNull();
    expect(readTyped("10000", 0, SET_MAX_REPS)).toEqual({ text: "10000", value: 10000 });
  });

  it("a field left as it is saves nothing; typed again, it saves what was typed (121.3 lb)", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: 55 });
    expect(setOf(w, s1).weightKg).toBe(55);
    const typed = typeWeight(w, s1, "121.3", "lb");
    expect(liftWeightValue(setOf(typed.w, s1).weightKg, "lb")).toBe(121.3);
  });
});

describe("what a member types is what they see, to the unit's precision", () => {
  it("pounds keep the tenth typed: 110.2, 55.1 and 999.9 stay as typed (no quarter pounds)", () => {
    for (const [typed, want] of [["110.2", 110.2], ["55.1", 55.1], ["999.9", 999.9], ["1102.3", 1102.3]]) {
      const w0 = start();
      const s1 = id(w0, 0, 0);
      const { w, draft } = typeWeight(w0, s1, typed, "lb");
      expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(want);
      expect(shown(w, draft, s1, "lb")).toBe(typed);
    }
  });

  it("every pound weight to a tenth comes back the same from the kilos stored", () => {
    for (let tenths = 0; tenths <= 11023; tenths++) {
      const lb = tenths / 10;
      const kg = Math.round(weightToKg(lb, "lb") * 100) / 100; // updateSet keeps 0.01 kg, as the database does
      expect(liftWeightValue(kg, "lb")).toBe(lb);
    }
  });

  it("kilos keep two decimals: 52.37 is 52.37; a third decimal is refused", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w } = typeWeight(w0, s1, "52.375", "kg");
    expect(setOf(w, s1).weightKg).toBe(52.37);
  });

  it("refuses what is not a number, takes a comma as a point, and allows an empty field while typing", () => {
    expect(readTyped("12a", 1, 1000)).toBeNull();
    // A space is refused, never quietly removed: the field never holds other text than it shows.
    expect(readTyped("1 2", 1, 1000)).toBeNull();
    expect(readTyped("1.2.3", 2, 1000)).toBeNull();
    expect(readTyped("110.25", 1, 1000)).toBeNull();
    expect(readTyped("8.", 0, 1000)).toBeNull();
    expect(readTyped("110,2", 1, 1000)).toEqual({ text: "110,2", value: 110.2 });
    expect(readTyped("", 1, 1000)).toEqual({ text: "", value: null });
    expect(readTyped(".", 1, 1000)).toEqual({ text: ".", value: null });
    expect(readTyped("12", 0, 1000)).toEqual({ text: "12", value: 12 });
  });

  it("an empty field saves nothing, and shows empty only while it is being typed into", () => {
    const empty = report(null, "set-1:weight", "", 1, 1000, "100");
    expect(empty.commit).toBeNull();
    expect(fieldValue(empty.typed, "set-1:weight", "100")).toBe("");
    expect(fieldValue(empty.typed, "set-2:weight", "90")).toBe("90");
    expect(fieldValue(null, "set-1:weight", "100")).toBe("100");
  });
});

describe("the field is never rewritten under the cursor, and a refused key never leaves it out of step", () => {
  it("kilos, the reviewer’s run: 82.375 shows 82.37 with the cursor at the end; Delete and 4 save 82.34, never 482.37", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const owner = `${s1}:weight`;
    const typed = typeWeight(w0, s1, "82.375", "kg");
    expect(shown(typed.w, typed.draft, s1, "kg")).toBe("82.37");
    expect(setOf(typed.w, s1).weightKg).toBe(82.37);
    // The text before the refused key goes back with the cursor set at its end, in the same update.
    expect(fieldSelection(typed.draft, owner)).toEqual({ start: 5, end: 5 });
    // So Delete takes the 7 and the 4 goes on the end.
    const after = reportAll(typed.w, s1, ["82.3", "82.34"], "kg", typed.draft);
    expect(shown(after.w, after.draft, s1, "kg")).toBe("82.34");
    expect(setOf(after.w, s1).weightKg).toBe(82.34);
    expect(fieldSelection(after.draft, owner)).toBeUndefined();
  });

  it("pounds, the reviewer’s run: 110.25 shows 110.2; Delete and 3 save 110.3, never 1102.3", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const typed = typeWeight(w0, s1, "110.25", "lb");
    expect(shown(typed.w, typed.draft, s1, "lb")).toBe("110.2");
    const after = reportAll(typed.w, s1, ["110.", "110.3"], "lb", typed.draft);
    expect(shown(after.w, after.draft, s1, "lb")).toBe("110.3");
    expect(liftWeightValue(setOf(after.w, s1).weightKg, "lb")).toBe(110.3);
  });

  it("a Delete that lands before the field went back (it still held the refused digit) removes that digit", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const typed = typeWeight(w0, s1, "110.25", "lb");
    // The phone reports 110.2 again: the refused 5 deleted from its own text.
    const after = reportAll(typed.w, s1, ["110.2"], "lb", typed.draft);
    expect(shown(after.w, after.draft, s1, "lb")).toBe("110.2");
    expect(liftWeightValue(setOf(after.w, s1).weightKg, "lb")).toBe(110.2);
  });

  it("137.4 typed faster than the screen redraws saves 137.4: each report is read from the latest one, not a render", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "137.4", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("137.4");
    expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(137.4);
    // A paste arrives as one report.
    const pasted = reportAll(w0, s1, ["137.4"], "lb");
    expect(liftWeightValue(setOf(pasted.w, s1).weightKg, "lb")).toBe(137.4);
  });

  it("a number equal to one saved before is still saved, so an older copy of the saved number never skips a save", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    // 137, 137.4, then Delete back to "137.": 137 must be saved again.
    const { w, draft } = reportAll(w0, s1, ["137", "137.", "137.4", "137."], "lb");
    expect(shown(w, draft, s1, "lb")).toBe("137.");
    expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(137);
  });

  it("any order of reports, repeated or out of order, with refused ones among them, never saves a number the field does not show", () => {
    const texts = ["1", "13", "137", "137.", "137.4", "137.46", "137.4", "137.4", "13", "1374", "137.", "3110.2", "110.2", "", ".", "5", "55.1", "55.17", "1102.3", "1102.4", "99", "abc", "9,5", "9,55"];
    // Deterministic shuffles: each run is a different order and length of the same reports.
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const unit of ["lb", "kg"]) {
      for (let run = 0; run < 200; run++) {
        const order = [...texts].sort(() => rand() - 0.5).slice(0, 1 + Math.floor(rand() * texts.length));
        let w = start();
        const s1 = id(w, 0, 0);
        let draft = null;
        for (const raw of order) {
          ({ w, draft } = reportAll(w, s1, [raw], unit, draft));
          agrees(w, draft, s1, unit);
          // The field is given back the text it reported, or (refused) the text before it with the cursor at its end.
          const sel = fieldSelection(draft, `${s1}:weight`);
          if (sel) expect(sel).toEqual({ start: draft.text.length, end: draft.text.length });
          else expect(shown(w, draft, s1, unit)).toBe(raw);
        }
      }
    }
  });

  it("the cursor is set only after a refused key, and let go as soon as it moves", () => {
    const owner = "s:weight";
    const ok = report(null, owner, "82.3", 2, 500, "80");
    expect(fieldSelection(ok.typed, owner)).toBeUndefined();
    const refused = report(ok.typed, owner, "82.3x", 2, 500, "82.3");
    expect(refused.commit).toBeNull();
    expect(refused.typed.text).toBe("82.3");
    expect(fieldSelection(refused.typed, owner)).toEqual({ start: 4, end: 4 });
    // Refused twice running: still the same text, still the end.
    const again = report(refused.typed, owner, "82.399", 2, 500, "82.3");
    expect(again.typed.text).toBe("82.3");
    expect(fieldSelection(again.typed, owner)).toEqual({ start: 4, end: 4 });
    expect(fieldSelection(cursorMoved(again.typed), owner)).toBeUndefined();
    expect(cursorMoved(null)).toBeNull();
    // Another set's field is never given a cursor.
    expect(fieldSelection(again.typed, "other:weight")).toBeUndefined();
  });

  it("a refused first key goes back to what the field showed", () => {
    const refused = report(null, "s:weight", "80.555", 2, 500, "80.55");
    expect(refused.typed.text).toBe("80.55");
    expect(refused.typed.value).toBe(80.55);
    expect(refused.commit).toBeNull();
  });
});

describe("+ and − while typing show the number at the field's precision (fix round 2)", () => {
  it("pounds, a set holding 60 kg: + shows 137.3 in the field, as on the row, never 137.28; a digit after it is taken", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: 60 });
    // Called as the Stepper calls it, with its value weightValue(kg, "lb", 2) = 132.28: still one decimal.
    expect(stepBy(`${s1}:weight`, weightValue(60, "lb", 2), 1, 5, MAX.lb, liftDecimals("lb")).typed.text).toBe("137.3");
    const plus = plusWeight(w, s1, 1, 5, "lb");
    expect(shown(plus.w, plus.typed, s1, "lb")).toBe("137.3");
    expect(String(liftWeightValue(setOf(plus.w, s1).weightKg, "lb"))).toBe("137.3");
    expect(fieldSelection(plus.typed, `${s1}:weight`)).toEqual({ start: 0, end: 5 });
    agrees(plus.w, plus.typed, s1, "lb");
    // The cursor put at the end after the hold, then Delete then 5: "137." then "137.5", taken, not refused back.
    const after = reportAll(plus.w, s1, ["137.", "137.5"], "lb", plus.typed);
    expect(shown(after.w, after.draft, s1, "lb")).toBe("137.5");
    expect(liftWeightValue(setOf(after.w, s1).weightKg, "lb")).toBe(137.5);
  });

  it("every 0.01 kg up to 495, pounds and kilos: + gives a figure the field takes, and + then − gives back exactly the kilos", () => {
    for (const [unit, step] of [["lb", 5], ["lb", 2.5], ["kg", 2.5], ["kg", 1.25]]) {
      for (let hundredths = 0; hundredths <= 49500; hundredths++) {
        const kg = hundredths / 100;
        const up = stepWeightKg(kg, unit, 1, step, SET_MAX_KG);
        const field = steppedTo("s:weight", liftWeightValue(up, unit), liftDecimals(unit));
        if (readTyped(field.typed.text, liftDecimals(unit), Number.POSITIVE_INFINITY) === null) throw new Error(`${unit} ${kg}: ${field.typed.text}`);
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
    let typed = null;
    for (const raw of ["4", "49", "49.", "49.1"]) {
      const next = report(typed, `${s1}:weight`, raw, 1, MAX.lb, fieldValue(typed, `${s1}:weight`, savedText(w, s1, "lb")));
      typed = next.typed;
      if (next.commit !== null) w = updateSet(w, s1, { weightKg: typedWeightKg(next.commit, "lb", setOf(w, s1).weightKg, held) });
      agrees(w, typed, s1, "lb");
    }
    expect(setOf(w, s1).weightKg).toBe(22.25);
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

describe("a number box a newcomer can type into (fix round 4)", () => {
  const owner = "s:weight";

  it("tapped into, the whole number is selected, and typing 225 over 235 replaces it", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: weightToKg(235, "lb") });
    const open = tappedInto(`${s1}:weight`, savedText(w, s1, "lb"), 1, 1000);
    expect(fieldSelection(open, `${s1}:weight`)).toEqual({ start: 0, end: 3 });
    // The phone replaces the selection with each key: 2, 22, 225. Each is an ordinary accepted report.
    const typed = reportAll(w, s1, ["2", "22", "225"], "lb", open);
    expect(shown(typed.w, typed.draft, s1, "lb")).toBe("225");
    expect(liftWeightValue(setOf(typed.w, s1).weightKg, "lb")).toBe(225);
    expect(fieldSelection(typed.draft, `${s1}:weight`)).toBeUndefined();
  });

  it("an empty weight (Pick) tapped into selects nothing to replace, and typing goes in", () => {
    const open = tappedInto(owner, "", 1, 0);
    expect(fieldSelection(open, owner)).toEqual({ start: 0, end: 0 });
    expect(open.value).toBeNull();
    expect(report(open, owner, "6", 1, 1000, "").commit).toBe(6);
  });

  it("the phone placing the cursor as the field opens cannot undo the selection; the member's later tap can", () => {
    const open = tappedInto(owner, "235", 1, 1000);
    // The focusing tap puts the cursor at the end before the phone reports the selection: kept, so React Native
    // selects all again.
    const held = cursorMoved(open, { start: 3, end: 3 }, 1050);
    expect(fieldSelection(held, owner)).toEqual({ start: 0, end: 3 });
    // The phone reports the selection asked for: now seen.
    const seen = cursorMoved(held, { start: 0, end: 3 }, 1080);
    expect(seen.seen).toBe(true);
    expect(fieldSelection(seen, owner)).toEqual({ start: 0, end: 3 });
    // Reported again: nothing changes.
    expect(cursorMoved(seen, { start: 0, end: 3 }, 1090)).toBe(seen);
    // A second tap inside: let go, so the cursor stays where the member tapped.
    const tapped = cursorMoved(seen, { start: 1, end: 1 }, 1600);
    expect(fieldSelection(tapped, owner)).toBeUndefined();
    // Then 8 typed there, between 2 and 3: ordinary editing, "2835" is accepted.
    expect(report(tapped, owner, "2835", 1, 10000, "235").commit).toBe(2835);
    // Let go at once when nothing is given (the old way).
    expect(fieldSelection(cursorMoved(open), owner)).toBeUndefined();
    expect(cursorMoved(null, { start: 0, end: 0 }, 0)).toBeNull();
  });

  // The phone's own placing of the cursor, `late` ms after the field asked for the whole number, then the selection
  // reported back as React Native sets it again, then whatever the member does next.
  const opened = (late) => {
    const open = tappedInto(owner, "235", 1, 1000);
    const placed = cursorMoved(open, { start: 3, end: 3 }, 1000 + late);
    return cursorMoved(placed, { start: 0, end: 3 }, 1000 + late + 30);
  };

  it("a slow phone: its own cursor arriving 300 ms, 600 ms or 1.2 s after the tap still leaves the number selected", () => {
    for (const late of [300, 600, 1200]) {
      const open = tappedInto(owner, "235", 1, 1000);
      const placed = cursorMoved(open, { start: 3, end: 3 }, 1000 + late);
      expect(fieldSelection(placed, owner)).toEqual({ start: 0, end: 3 });
      // Placed at the start instead, or reported twice: still held.
      expect(fieldSelection(cursorMoved(placed, { start: 0, end: 0 }, 1000 + late + 10), owner)).toEqual({ start: 0, end: 3 });
      const again = opened(late);
      expect(again.seen).toBe(true);
      // So 225 typed next replaces the number.
      const typed = report(again, owner, "2", 1, 1102.3, "235", 1000 + late + 100);
      expect(typed.commit).toBe(2);
      expect(typed.why).toBeNull();
    }
  });

  it("a fast member: a tap once the phone has reported the selection back is honoured at once, with no dead time", () => {
    for (const late of [0, 20, 300, 1200]) {
      const seen = opened(late);
      // 5 ms after the report-back, well inside the old 400 ms.
      const tapped = cursorMoved(seen, { start: 1, end: 1 }, 1000 + late + 35);
      expect(fieldSelection(tapped, owner)).toBeUndefined();
      expect(report(tapped, owner, "2835", 1, 10000, "235").commit).toBe(2835);
    }
    // Phone reports the selection straight away, the member taps 10 ms later.
    const open = tappedInto(owner, "235", 1, 1000);
    const seen = cursorMoved(open, { start: 0, end: 3 }, 1001);
    expect(fieldSelection(cursorMoved(seen, { start: 2, end: 2 }, 1011), owner)).toBeUndefined();
  });

  it("a phone that never reports the selection back lets it go after HOLD_CAP_MS, and not before", () => {
    const open = tappedInto(owner, "235", 1, 1000);
    expect(HOLD_CAP_MS).toBe(1500);
    expect(fieldSelection(cursorMoved(open, { start: 1, end: 1 }, 1000 + HOLD_CAP_MS - 1), owner)).toEqual({ start: 0, end: 3 });
    expect(fieldSelection(cursorMoved(open, { start: 1, end: 1 }, 1000 + HOLD_CAP_MS), owner)).toBeUndefined();
    // + or − asks again, and its own report-back starts its own hold.
    const step = stepBy(owner, 235, 1, 5, 1102.3, 1, 5000);
    expect(fieldSelection(cursorMoved(step.typed, { start: 3, end: 3 }, 5900), owner)).toEqual({ start: 0, end: 3 });
    const stepSeen = cursorMoved(step.typed, { start: 0, end: 3 }, 5010);
    expect(fieldSelection(cursorMoved(stepSeen, { start: 3, end: 3 }, 5020), owner)).toBeUndefined();
    // A refusal's cursor at the end holds the same way, then the member's tap after its report-back is theirs.
    const refused = report(null, owner, "110.25", 1, 1102.3, "110.2", 7000).typed;
    expect(fieldSelection(cursorMoved(refused, { start: 0, end: 0 }, 7100), owner)).toEqual({ start: 5, end: 5 });
    const refusedSeen = cursorMoved(refused, { start: 5, end: 5 }, 7020);
    expect(fieldSelection(cursorMoved(refusedSeen, { start: 2, end: 2 }, 7040), owner)).toBeUndefined();
    // Any accepted key lets the selection go, seen or not.
    expect(fieldSelection(report(open, owner, "9", 1, 1102.3, "235", 1010).typed, owner)).toBeUndefined();
  });

  it("+ or − while typing selects the new number, so the next key replaces it, as a tap does", () => {
    const step = stepBy(owner, 226.5, -1, 5, 1102.3, 1, 2000);
    expect(step.typed.text).toBe("221.5");
    expect(fieldSelection(step.typed, owner)).toEqual({ start: 0, end: 5 });
    const typed = report(step.typed, owner, "2", 1, 1102.3, "221.5", 2100);
    expect(typed.commit).toBe(2);
    expect(typed.why).toBeNull();
  });

  it("a refused key still puts the cursor at the end, and a key over a selection is never taken for a refusal", () => {
    const open = tappedInto(owner, "110.2", 1, 0);
    // 9 over the selection: "9", accepted.
    expect(report(open, owner, "9", 1, 1102.3, "110.2").why).toBeNull();
    // With the cursor at the end instead: "110.25" is refused, back to 110.2 with the cursor at its end.
    const refused = report({ ...open, select: null }, owner, "110.25", 1, 1102.3, "110.2", 500);
    expect(refused.commit).toBeNull();
    expect(refused.why).toBe("decimals");
    expect(fieldSelection(refused.typed, owner)).toEqual({ start: 5, end: 5 });
  });

  it("says why a key is refused: too precise, a point in reps, more than a set holds, not a number", () => {
    expect(report(null, owner, "110.25", 1, 1102.3, "110.2").why).toBe("decimals");
    expect(report(null, owner, "82.375", 2, 500, "82.37").why).toBe("decimals");
    expect(report(null, "s:reps", "8.", 0, 10000, "8").why).toBe("whole");
    expect(report(null, owner, "1103", 1, 1102.3, "110").why).toBe("max");
    expect(report(null, owner, "5001", 2, 500, "500").why).toBe("max");
    expect(report(null, owner, "1234567", 2, 1e9, "123456").why).toBe("max");
    expect(report(null, owner, "12a", 1, 1102.3, "12").why).toBe("number");
    expect(report(null, owner, "1 2", 1, 1102.3, "12").why).toBe("number");
    expect(report(null, owner, "1.2.3", 2, 500, "1.2").why).toBe("number");
    expect(whyRefused("110,25", 1)).toBe("decimals");
    // Accepted reports have no reason.
    expect(report(null, owner, "110.2", 1, 1102.3, "110").why).toBeNull();
  });

  it("the words for each reason come from the language file", () => {
    expect(refusedText("decimals", "lb")).toBe("Pounds go to one decimal place.");
    expect(refusedText("decimals", "kg")).toBe("Kilos go to two decimal places.");
    expect(refusedText("whole", "reps")).toBe("Reps are whole numbers.");
    expect(refusedText("max", "lb")).toBe("That’s the most one set holds.");
    expect(refusedText("max", "reps")).toBe("That’s the most one set holds.");
    expect(refusedText("number", "kg")).toBe("Numbers only here.");
  });

  it("a point in a whole-number field names what the field counts, in its label's words (fix round 5)", () => {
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
    for (const [id, name, kind, label, words] of cases) {
      expect(setCountKind(id, name)).toBe(kind);
      // The line starts with the word on the field's own caption.
      expect(setInputLabels(id, name, "lb").reps).toBe(label);
      const why = report(null, `s:${kind}`, "30.", 0, 10000, "30").why;
      expect(why).toBe("whole");
      expect(refusedText(why, kind)).toBe(words);
      expect(words.startsWith(label)).toBe(true);
      // The other reasons do not depend on the field.
      expect(refusedText("max", kind)).toBe("That’s the most one set holds.");
      expect(refusedText("number", kind)).toBe("Numbers only here.");
    }
  });
});
