// The exercise page shows a library exercise's safety note before its cues. howTo is the one source.
import { describe, expect, it } from "bun:test";
import cues from "../languages/en-GB/cues.json" with { type: "json" };
import { cuesFor, customExerciseFromRow } from "../src/custom-exercises.ts";
import { DEFAULT_CUES, EXERCISES, exerciseById } from "../src/exercises.ts";
import { exercisePageFor, howTo } from "../src/exercise-library.ts";

const withNote = Object.entries(cues.exercises).filter(([, v]) => typeof v.safety === "string").map(([id, v]) => [id, v.safety]);

describe("safety notes on the exercise page", () => {
  it("every exercise with a note returns it from howTo", () => {
    expect(withNote.length).toBe(12);
    for (const [id, note] of withNote) expect([id, howTo(exerciseById(id)).safety]).toEqual([id, note]);
    expect(howTo(exerciseById("table-row")).safety).toBe("Only under a heavy, sturdy table that can’t tip or slide. Test it with your weight first.");
  });

  it("no exercise without a note returns one", () => {
    const ids = new Set(withNote.map(([id]) => id));
    for (const ex of EXERCISES) {
      if (ids.has(ex.id)) continue;
      expect([ex.id, "safety" in howTo(ex)]).toEqual([ex.id, false]);
    }
  });

  it("a member’s own exercise is unchanged", () => {
    const row = { id: "11111111-1111-1111-1111-111111111111", name: "Prowler", primary_muscles: ["quads"], secondary_muscles: [], equipment: "machine", kind: "weight_reps" };
    expect(howTo(customExerciseFromRow(row))).toEqual({ cues: [], mistakes: [], general: false, own: true });
    expect(howTo(customExerciseFromRow({ ...row, cues: ["Arms locked"] }))).toEqual({ cues: ["Arms locked"], mistakes: [], general: false, own: true });
  });

  it("a note never changes the how-to it sits on", () => {
    for (const [id] of withNote) {
      const ex = exerciseById(id);
      const { safety, ...rest } = howTo(ex);
      expect([id, rest]).toEqual([id, cuesFor(ex)]);
      expect([id, rest.cues.length > 0]).toEqual([id, true]);
    }
  });

  it("a member’s own exercise never shows a note, even if one is set on it", () => {
    const row = { id: "22222222-2222-2222-2222-222222222222", name: "Sled push", primary_muscles: ["quads"], secondary_muscles: [], equipment: "machine", kind: "weight_reps" };
    expect("safety" in howTo({ ...customExerciseFromRow(row), safety: "x" })).toBe(false);
  });

  it("the glute bridge has floor bridge cues of its own and a real safety note", () => {
    const how = howTo(exerciseById("glute-bridge"));
    expect(how.general).toBe(false);
    expect(how.cues[0]).toBe("Lie on your back, knees bent, feet flat on the floor and hip-width apart.");
    for (const cue of DEFAULT_CUES.hinge) expect(how.cues).not.toContain(cue);
    expect(how.safety).toBe("Use a mat or a soft floor. Stop if your lower back aches.");
    // Still not a home option, so bodyweight plans treat it as before.
    expect(exerciseById("glute-bridge").home).toBeUndefined();
  });

  it("the Nordic negative note agrees with its cues: something heavy or a helper, and the catch", () => {
    const how = howTo(exerciseById("nordic-negative"));
    expect(how.cues[0]).toContain("held by someone");
    expect(how.safety).toBe("Anchor your heels under something heavy that can’t move, or have someone hold them. Catch yourself with your hands.");
    // The rep count moved from the note to the steps, so nothing was lost.
    expect(how.cues[1]).toContain("Start with 3 to 5 reps.");
    expect(how.cues[2]).toContain("Catch yourself with your hands");
  });

  it("the session preview finds each planned move’s page and the same note as its page", () => {
    for (const ex of EXERCISES) {
      expect(exercisePageFor(ex.id, ex.name)).toEqual({ id: ex.id, safety: howTo(ex).safety ?? null });
    }
    expect(exercisePageFor("table-row", "Table inverted row").safety).toBe(howTo(exerciseById("table-row")).safety);
    expect(exercisePageFor("bench-press", "Barbell bench press").safety).toBeNull();
    expect(exercisePageFor("no-such-move", "Nothing we know")).toBeNull();
  });

  it("the notes are short and in the app’s voice", () => {
    for (const [id, note] of withNote) {
      expect([id, note.length < 140]).toEqual([id, true]);
      expect(note).not.toMatch(/—|–|'|"/);
      expect(note).not.toMatch(/cure|prevent|injur|heal|treat/i);
    }
  });
});
