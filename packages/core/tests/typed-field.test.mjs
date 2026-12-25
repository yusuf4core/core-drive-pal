import { describe, expect, it } from "bun:test";
import { fieldText, toCommit, typeInto } from "../src/typed-field.ts";
import { liftDecimals, liftWeightValue, weightToKg } from "../src/units.ts";
import { findSet, liveEntry, startWorkout, tickSet, updateSet, focusSet } from "../src/workout-session.ts";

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

/**
 * The logger's weight field, as the app runs it: each keystroke goes through typeInto, and a number different from the
 * saved one is saved at once (updateSet). Returns the workout and the field's draft.
 */
function typeWeight(w, setId, typed, unit) {
  const owner = `${setId}:weight`;
  let draft = null;
  for (let i = 1; i <= typed.length; i++) {
    const next = typeInto(owner, typed.slice(0, i), liftDecimals(unit));
    if (!next) continue;
    draft = next;
    const commit = toCommit(next, liftWeightValue(setOf(w, setId).weightKg, unit));
    if (commit !== null) w = updateSet(w, setId, { weightKg: weightToKg(commit, unit) });
  }
  return { w, draft };
}
const shown = (w, draft, setId, unit) => fieldText(draft, `${setId}:weight`, liftWeightValue(setOf(w, setId).weightKg, unit), String(liftWeightValue(setOf(w, setId).weightKg, unit)));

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

  it("typed then + : steps from the typed weight, and the field shows the result", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "235", "lb");
    const plus = updateSet(w, s1, { weightKg: weightToKg(liftWeightValue(setOf(w, s1).weightKg, "lb") + 5, "lb") });
    expect(liftWeightValue(setOf(plus, s1).weightKg, "lb")).toBe(240);
    expect(shown(plus, draft, s1, "lb")).toBe("240");
  });

  it("partial text stays while typing: “110.” shows as typed and saves 110", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "110.", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("110.");
    expect(liftWeightValue(setOf(w, s1).weightKg, "lb")).toBe(110);
  });

  it("a value the set caps (500 kg) shows as saved, not as typed", () => {
    const w0 = start();
    const s1 = id(w0, 0, 0);
    const { w, draft } = typeWeight(w0, s1, "2000", "lb");
    expect(shown(w, draft, s1, "lb")).toBe("1102.3");
  });

  it("a field left as it is saves nothing new (55 kg stays exactly 55 kg, shown 121.3 lb)", () => {
    let w = start();
    const s1 = id(w, 0, 0);
    w = updateSet(w, s1, { weightKg: 55 });
    const same = typeInto(`${s1}:weight`, "121.3", 1);
    expect(toCommit(same, liftWeightValue(55, "lb"))).toBeNull();
    // Typed again key by key, it saves what was typed: 121.3 lb.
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
    expect(typeInto("a", "12a", 1)).toBeNull();
    expect(typeInto("a", "1.2.3", 2)).toBeNull();
    expect(typeInto("a", "110.25", 1)).toBeNull();
    expect(typeInto("a", "8.", 0)).toBeNull();
    expect(typeInto("a", "110,2", 1)).toEqual({ owner: "a", text: "110,2", value: 110.2 });
    expect(typeInto("a", "", 1)).toEqual({ owner: "a", text: "", value: null });
    expect(typeInto("a", ".", 1)).toEqual({ owner: "a", text: ".", value: null });
    expect(typeInto("a", "12", 0)).toEqual({ owner: "a", text: "12", value: 12 });
  });

  it("an empty field saves nothing, and shows empty only while it is being typed into", () => {
    const empty = typeInto("set-1:weight", "", 1);
    expect(toCommit(empty, 100)).toBeNull();
    expect(fieldText(empty, "set-1:weight", 100, "100")).toBe("");
    expect(fieldText(empty, "set-2:weight", 90, "90")).toBe("90");
    expect(fieldText(null, "set-1:weight", 100, "100")).toBe("100");
  });
});
