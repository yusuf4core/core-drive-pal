// Fuel, Describe and badges follow-ups: the screens use the rules in core (tests in
// packages/core/tests/fuel-describe-badges-follow-ups.test.mjs). These pin the wiring.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");

describe("1 and 2. water messages keep clear of what was tapped", () => {
  test("Removing an entry keeps the message clear of the entries and Glass and Bottle, on both Fuel screens", () => {
    expect(read("data/fuel.ts")).toContain('"default", { ...(clearOf ? { clearOf } : {}), action: { label: t("screens:data.fuel.undo"), onPress: () => ok(row.logged_on) && saveOrSay(addWaterM.mutateAsync');
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("actions.removeWater(w, clearOfRows(edgesInWindow(waterRow.current), edgesInWindow(waterChips.current)))");
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("on.removeWater(w, clearOfRows(edgesInWindow(waterRow.current), edgesInWindow(waterChips.current)))");
  });

  test("Custom carries Glass and Bottle's edges, and the water sheet's toast keeps clear of them", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain('router.push({ pathname: "/log/water", params: clearOfParams(edgesInWindow(waterRow.current)) })');
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("on.customWater(edgesInWindow(waterRow.current))");
    const water = read("app/log/water.tsx");
    expect(water).toContain("return clearOfFromParams(params.clearTop, params.clearBottom);");
    expect(water).toContain("actions.addWater(amount, undefined, clearOf);");
    expect(water).toContain("actions.addWater(amount, to, clearOf);");
    // + Log's own Custom passes nothing: its toast stays where it was.
    expect(read("app/log/index.tsx")).toContain('onPress={() => go("/log/water")} />');
  });
});

describe("3, 4 and 6. Describe a meal", () => {
  const src = read("app/log/describe.tsx");
  test("the match chip goes under the line at accessibility sizes", () => {
    expect(src).toContain("const stacked = stackBesideFigure(useWindowDimensions().fontScale);");
    expect(src).toContain("numberOfLines={stacked ? undefined : 1}>{t(\"coach:describe.said\"");
  });
  test("leaving results with found foods asks once, with Stay as the cancel", () => {
    expect(src).toContain("usePreventRemove(!leaving && describeAsksBeforeLeaving({ found: found.length, onTop }), ({ repeat }) => {");
    expect(src).toContain('{ text: t("fuel:describeLeave.stay"), style: "cancel" }');
    expect(src).toContain("{ cancelable: true }");
  });
  test("the support reply's own file is untouched by this", () => {
    expect(read("components/coach/SupportReply.tsx")).not.toContain("describeLeave");
  });
});

describe("5. Quick add's energy example", () => {
  test("reads e.g. 450 (or 1900 in kJ) from the fuel namespace", () => {
    expect(read("app/log/food.tsx")).toContain('placeholder={tx("fuel:quickAdd.energyExample", { value: fmt.units.energy === "kj" ? "1900" : "450" })}');
  });
});

describe("7. best lifts", () => {
  test("Progress asks before closing with unsaved lifts; the sheet itself only reports them", () => {
    const route = read("app/progress/best-lifts.tsx");
    expect(route).toContain("const allowLeave = usePreventRemove(unsaved && !leaving,");
    expect(route).toContain("onUnsavedChange={setUnsaved}");
    // A save that worked closes without asking.
    expect(route).toMatch(/setLeaving\(true\);\s*allowLeave\(\);\s*router\.back\(\);/);
    const sheet = read("components/progress/BestLiftsSheet.tsx");
    expect(sheet).not.toContain("usePreventRemove");
    expect(sheet).not.toContain("Alert");
  });

  test("a chip change keeps the numbers only where revised is passed; onboarding passes nothing new", () => {
    expect(read("components/progress/BestLiftsForm.tsx")).toContain("liftRowAfterSwap(value[lift], exerciseId, revised)");
    for (const file of ["components/onboarding/steps.tsx", "components/onboarding/question-steps.tsx"]) {
      const line = read(file).split("\n").find((l) => l.includes("<BestLiftsForm"));
      expect(line).toBeDefined();
      expect(line).not.toContain("revised");
    }
  });
});

describe("10. Today waits for what sets its targets", () => {
  test("useTodayCores is loading until the plan and week's workouts are read too", () => {
    expect(read("data/fuel.ts")).toContain("loading: liveCoresLoading({ profile: profile.isPending, food: food.isPending, water: water.isPending, plan: plan.isPending, workouts: workouts.isPending })");
  });
});
