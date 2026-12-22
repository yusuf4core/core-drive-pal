import { describe, expect, it } from "bun:test";
import { actionSheetOptions, alertPicks, mealMenu, pickedKey } from "../src/meal-menu.ts";

describe("the meal menu in Fuel", () => {
  it("pairs each label with its own action, in order", () => {
    expect(mealMenu(2)).toEqual([
      { key: "copyYesterday", label: "Copy from yesterday" },
      { key: "copyPast", label: "Copy a past meal" },
      { key: "saveMeal", label: "Save as a meal" },
    ]);
  });

  it("never offers Save as a meal on an empty meal", () => {
    expect(mealMenu(0).map((p) => p.key)).toEqual(["copyYesterday", "copyPast"]);
    expect(mealMenu(-1).map((p) => p.key)).not.toContain("saveMeal");
  });

  it("puts Cancel last on iOS, and Cancel picks nothing", () => {
    const picks = mealMenu(1);
    const sheet = actionSheetOptions(picks, "Cancel");
    expect(sheet).toEqual({ options: ["Copy from yesterday", "Copy a past meal", "Save as a meal", "Cancel"], cancelButtonIndex: 3 });
    expect(pickedKey(picks, sheet.cancelButtonIndex)).toBeNull();
    const short = mealMenu(0);
    expect(actionSheetOptions(short, "Cancel").cancelButtonIndex).toBe(2);
    expect(pickedKey(short, 2)).toBeNull();
  });

  it("maps every position shown back to the pick at that position", () => {
    const picks = mealMenu(3);
    expect([0, 1, 2].map((i) => pickedKey(picks, i))).toEqual(["copyYesterday", "copyPast", "saveMeal"]);
    expect(pickedKey(picks, -1)).toBeNull();
    expect(pickedKey(picks, 1.5)).toBeNull();
  });

  it("passes Android’s Alert no more than 3 buttons, and no Cancel button among them", () => {
    expect(alertPicks(mealMenu(4)).map((p) => p.label)).toEqual(["Copy from yesterday", "Copy a past meal", "Save as a meal"]);
    expect(alertPicks([...mealMenu(4), { key: "copyPast", label: "Extra" }])).toHaveLength(3);
    expect(alertPicks(mealMenu(0))).toHaveLength(2);
  });
});
