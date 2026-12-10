import { describe, expect, it } from "bun:test";
import { fmtPortion, massUnitOf, nounFor, parseServingLabel, servingsCount, servingsText, spaceUnits } from "../src/portion.ts";

describe("portions", () => {
  it("puts a space between a number and its unit", () => {
    expect(spaceUnits("1 bowl (80g)")).toBe("1 bowl (80 g)");
    expect(spaceUnits("250ml · 30mg · 300kcal · 20kg · 0.35g/kg")).toBe("250 ml · 30 mg · 300 kcal · 20 kg · 0.35 g/kg");
    expect(spaceUnits("120 g")).toBe("120 g");
    expect(spaceUnits("5% Fat Beef Mince")).toBe("5% Fat Beef Mince");
  });

  it("pluralises the last word, leaving sizes and units alone", () => {
    expect(nounFor("bowl", 1.5)).toBe("bowls");
    expect(nounFor("bowl", 1)).toBe("bowl");
    expect(nounFor("slices", 1)).toBe("slice");
    expect(nounFor("grab bag", 2)).toBe("grab bags");
    expect(nounFor("punnet half", 2)).toBe("punnet halves");
    expect(nounFor("sandwich", 2)).toBe("sandwiches");
    expect(nounFor("berry", 3)).toBe("berries");
    expect(nounFor("medium", 1.5)).toBe("medium");
    expect(nounFor("tbsp", 2)).toBe("tbsp");
  });

  it("reads serving labels", () => {
    expect(parseServingLabel("1 bowl (80g)")).toEqual({ count: 1, noun: "bowl", mass: 80, unit: "g" });
    expect(parseServingLabel("2 slices (90 g)")).toEqual({ count: 2, noun: "slice", mass: 90, unit: "g" });
    expect(parseServingLabel("1 bottle (500ml)")).toEqual({ count: 1, noun: "bottle", mass: 500, unit: "ml" });
    expect(parseServingLabel("150g")).toEqual({ count: null, noun: "", mass: 150, unit: "g" });
    expect(parseServingLabel("Half tin (200g)")).toEqual({ count: null, noun: "Half tin", mass: 200, unit: "g" });
    expect(parseServingLabel("1 can")).toEqual({ count: 1, noun: "can", mass: null, unit: null });
  });

  it("says what was eaten", () => {
    expect(servingsText("1 bowl (80g)", 1.5)).toBe("1.5 bowls (120 g)");
    expect(servingsText("1 bowl (80g)", 1)).toBe("1 bowl (80 g)");
    expect(servingsText("2 slices (90g)", 0.5)).toBe("1 slice (45 g)");
    expect(servingsText("2 slices (90g)", 1)).toBe("2 slices (90 g)");
    expect(servingsText("1 medium (120g)", 2)).toBe("2 medium (240 g)");
    expect(servingsText("150g", 2)).toBe("300 g");
    expect(servingsText("250ml", 1)).toBe("250 ml");
    expect(servingsText("1 can", 2)).toBe("2 cans");
    expect(servingsText("Half tin (200g)", 1)).toBe("Half tin (200 g)");
    expect(servingsText("Half tin (200g)", 2)).toBe("2 × half tin (400 g)");
    expect(servingsText("1 scoop (30g)", 0.3)).toBe("0.3 scoops (9 g)");
    expect(servingsText("Large", 1)).toBe("Large");
  });

  it("gives a count for the total line", () => {
    expect(servingsCount("1 bowl (80g)", 1.5)).toBe("1.5 bowls");
    expect(servingsCount("Half tin (200g)", 1)).toBe("1 serving");
    expect(servingsCount("150g", 2.5)).toBe("2.5 servings");
  });

  it("rounds amounts the way people say them", () => {
    expect(fmtPortion(120.4)).toBe("120");
    expect(fmtPortion(7.46)).toBe("7.5");
    expect(fmtPortion(1)).toBe("1");
  });

  it("measures drinks in millilitres", () => {
    expect(massUnitOf("1 bottle (500ml)")).toBe("ml");
    expect(massUnitOf("1 bowl (80g)")).toBe("g");
    expect(massUnitOf("1 can", true)).toBe("ml");
  });
});
