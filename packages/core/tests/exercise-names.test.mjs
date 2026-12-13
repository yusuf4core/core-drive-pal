import { describe, expect, it } from "bun:test";
import { sentenceCase } from "../src/exercise-names.ts";
import { EXERCISES } from "../src/exercises.ts";

describe("exercise names in sentence case", () => {
  it("lowers every word after the first", () => {
    expect(sentenceCase("Barbell Bench Press")).toBe("Barbell bench press");
    expect(sentenceCase("Single-Leg Romanian deadlift")).toBe("Single-leg Romanian deadlift");
    expect(sentenceCase("Farmer’s Carry")).toBe("Farmer’s carry");
    expect(sentenceCase("Push-up")).toBe("Push-up");
    expect(sentenceCase("barbell row")).toBe("Barbell row");
    expect(sentenceCase("Run (Intervals)")).toBe("Run (intervals)");
  });
  it("keeps proper nouns, abbreviations and brands", () => {
    expect(sentenceCase("Dumbbell RDL")).toBe("Dumbbell RDL");
    expect(sentenceCase("EZ-Bar Curl")).toBe("EZ-bar curl");
    expect(sentenceCase("T-Bar Row")).toBe("T-bar row");
    expect(sentenceCase("Bulgarian Split Squat")).toBe("Bulgarian split squat");
    expect(sentenceCase("Arnold Press")).toBe("Arnold press");
    expect(sentenceCase("Pallof Press")).toBe("Pallof press");
    expect(sentenceCase("SkiErg Intervals")).toBe("SkiErg intervals");
    expect(sentenceCase("Zone 2 Run")).toBe("Zone 2 run");
    expect(sentenceCase("DB Bench Press")).toBe("DB bench press");
  });
  it("is how every exercise in the library is named", () => {
    for (const e of EXERCISES) expect(e.name).toBe(sentenceCase(e.name));
  });
});
