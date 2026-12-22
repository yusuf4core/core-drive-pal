import { describe, expect, it } from "bun:test";
import { startLabel, tickLabel, workingSetNumber } from "../src/set-row-labels.ts";

const bench = {
  name: "Barbell bench press",
  sets: [
    { id: "w", setType: "warmup" },
    { id: "a", setType: "normal" },
    { id: "b", setType: "normal" },
  ],
};

describe("set row buttons, as a screen reader says them", () => {
  it("counts working sets from 1 without the warm-ups, as the row shows them", () => {
    expect(workingSetNumber(bench, 0)).toBeNull();
    expect(workingSetNumber(bench, 1)).toBe(1);
    expect(workingSetNumber(bench, 2)).toBe(2);
    expect(workingSetNumber(bench, 9)).toBeNull();
  });

  it("names the set and the exercise on the tick, so it makes sense out of the row", () => {
    expect(tickLabel(bench, 2, false)).toBe("Complete set 2, Barbell bench press");
    expect(tickLabel(bench, 2, true)).toBe("Set 2 done, Barbell bench press");
    expect(tickLabel(bench, 0, false)).toBe("Complete the warm-up set, Barbell bench press");
    expect(tickLabel(bench, 0, true)).toBe("Warm-up set done, Barbell bench press");
  });

  it("names the set and the exercise on Start", () => {
    expect(startLabel(bench, 1)).toBe("Start set 1, Barbell bench press");
    expect(startLabel(bench, 0)).toBe("Start the warm-up set, Barbell bench press");
  });
});
