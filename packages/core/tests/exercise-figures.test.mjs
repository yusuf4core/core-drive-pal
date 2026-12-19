import { describe, expect, it } from "bun:test";
import { EXERCISE_FIGURES, figureArrow, figureFor, figureKey, figureLoop, FIGURE_FADE_MS, FIGURE_HOLD_MS } from "../src/exercise-figures.ts";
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
  it("maps library ids to their clips", () => {
    expect(Object.keys(EXERCISE_FIGURES).length).toBeGreaterThanOrEqual(20);
    expect(figureFor("skullcrusher")?.clip).toBe("lying-triceps-extension");
  });
  it("draws an arrow only inside the picture, pointing along the picture's height", () => {
    for (const [id, f] of Object.entries(EXERCISE_FIGURES)) {
      for (const body of ["male", "female"]) {
        const a = figureArrow(id, body);
        if (!a) continue;
        expect(f.arrows).toBeDefined();
        for (const v of [a.x, a.tip, a.tail]) {
          expect(v).toBeGreaterThan(0);
          expect(v).toBeLessThan(1);
        }
        expect(Math.abs(a.tip - a.tail)).toBeGreaterThan(a.head);
      }
    }
    expect(figureArrow("no-such-exercise", "male")).toBeNull();
  });
  it("has none for an exercise without stills", () => {
    expect(figureFor("no-such-exercise")).toBeNull();
  });
  it("walks start, any middle, then end, in that order", () => {
    expect(figureLoop(["start", "end"])).toEqual(["start", "end"]);
    expect(figureLoop(["end", "start"])).toEqual(["start", "end"]);
    expect(figureLoop(["end", "middle", "start"])).toEqual(["start", "middle", "end"]);
  });
  it("names each still by clip, body, position and scheme", () => {
    expect(figureKey("back-squat", "female", "end", "dark")).toBe("back-squat-female-end-dark");
  });
  it("fades in about 0.6 s and pauses longer on each pose", () => {
    expect(FIGURE_FADE_MS).toBe(600);
    expect(FIGURE_HOLD_MS).toBeGreaterThan(FIGURE_FADE_MS);
  });
});
