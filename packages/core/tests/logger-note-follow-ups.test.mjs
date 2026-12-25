// The line under an exercise in the logger wrapped on a narrow row with its middle dot left alone at the end of the
// line above (“6-10 reps · Stop with 2 reps left ·”, then “Rest 2 min 30 s”). Each dot now goes with the part after it.
import { describe, expect, it } from "bun:test";
import { keepDotWithNext, liveExerciseLine } from "../src/workout-session.ts";

const NBSP = " ";

describe("the dot goes with what follows it", () => {
  it("joins each dot to the next part with a no-break space, and leaves the space before it as the place to wrap", () => {
    expect(keepDotWithNext("6-10 reps · Stop with 2 reps left · Rest 2 min 30 s")).toBe(`6-10 reps ·${NBSP}Stop with 2 reps left ·${NBSP}Rest 2 min 30 s`);
    expect(keepDotWithNext("Run")).toBe("Run");
    expect(keepDotWithNext("")).toBe("");
  });

  it("on a real logger line no dot can end a line: every dot has a no-break space after it", () => {
    const e = {
      exerciseId: "machine-hack-squat",
      name: "Machine hack squat",
      targetReps: "6-10",
      targetRir: 2,
      restSec: 150,
      sets: [{ setType: "normal" }, { setType: "normal" }, { setType: "normal" }],
    };
    const line = keepDotWithNext(liveExerciseLine(e));
    expect(line).toContain("·");
    expect(line).not.toMatch(/· /);
    expect(line).not.toMatch(/·$/);
    // Nothing else in the words changes.
    expect(line.replaceAll(`·${NBSP}`, "· ")).toBe(liveExerciseLine(e));
  });
});
