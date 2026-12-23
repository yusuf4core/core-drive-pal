// The exercise page shows a library exercise's safety note before its cues. howTo is the one source.
import { describe, expect, it } from "bun:test";
import cues from "../languages/en-GB/cues.json" with { type: "json" };
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { howTo } from "../src/exercise-library.ts";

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

  it("the notes are short and in the app’s voice", () => {
    for (const [id, note] of withNote) {
      expect([id, note.length < 140]).toEqual([id, true]);
      expect(note).not.toMatch(/—|–|'|"/);
      expect(note).not.toMatch(/cure|prevent|injur|heal|treat/i);
    }
  });
});
