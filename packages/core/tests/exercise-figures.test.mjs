import { describe, expect, it } from "bun:test";
import { EXERCISE_FIGURES, figureFor, figureKey, figureLoop, FIGURE_FADE_MS, FIGURE_HOLD_MS } from "../src/exercise-figures.ts";
import { EXERCISES } from "../src/exercises.ts";

describe("exercise figures", () => {
  it("only names exercises in the library, each with a start and an end", () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const [id, f] of Object.entries(EXERCISE_FIGURES)) {
      expect(ids.has(id)).toBe(true);
      expect(f.positions).toContain("start");
      expect(f.positions).toContain("end");
    }
  });
  it("bundles the first 20 only", () => {
    expect(Object.keys(EXERCISE_FIGURES).length).toBe(20);
    expect(figureFor("back-squat")).toBeNull();
    expect(figureFor("db-rdl")?.clip).toBe("dumbbell-rdl");
  });
  it("has none for an exercise without stills", () => {
    expect(figureFor("no-such-exercise")).toBeNull();
  });
  it("walks start to end, through a middle and back through it", () => {
    expect(figureLoop(["start", "end"])).toEqual(["start", "end"]);
    expect(figureLoop(["end", "start"])).toEqual(["start", "end"]);
    expect(figureLoop(["start", "middle", "end"])).toEqual(["start", "middle", "end", "middle"]);
  });
  it("names each still by clip, body, position and scheme", () => {
    expect(figureKey("back-squat", "female", "end", "dark")).toBe("back-squat-female-end-dark");
  });
  it("fades in about 0.6 s and pauses longer on each pose", () => {
    expect(FIGURE_FADE_MS).toBe(600);
    expect(FIGURE_HOLD_MS).toBeGreaterThan(FIGURE_FADE_MS);
  });
});
