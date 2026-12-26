// Fuel, Describe and badges follow-ups: the screens use the rules in core (tests in
// packages/core/tests/fuel-describe-badges-follow-ups.test.mjs). These pin the wiring.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");

describe("1 and 2. water messages keep clear of what was tapped", () => {
  test("Removing an entry keeps the message clear of the entries and Glass and Bottle, on both Fuel screens", () => {
    // Small batch 13: Undo restores every entry removed while the message showed (restoreAll).
    expect(read("data/fuel.ts")).toContain('toast(message, "default", { ...(clearOf ? { clearOf } : {}), action: { label: t("screens:data.fuel.undo"), onPress: restoreAll }');
    // Since small batch 11 the Removed message keeps clear of the figures and Drinks rows too, by the order in core
    // (WaterFigures). Since its round 3 it is measured once the tapped entry has gone and the screen has settled
    // (waterRemovedMeasure, which waits while w.id is still drawn and then measures the entries left).
    const rows = "waterRemovedMeasure({ ...figures(), row: waterRow, gone: () => !waterChipViews.current.has(w.id), entries: () => waterChipViews.current.values() })";
    const after = "const waterChipRef = (id: string) => (v: ComponentRef<typeof View> | null) => { if (v) waterChipViews.current.set(id, v); else waterChipViews.current.delete(id); };";
    for (const [file, call] of [["app/(tabs)/fuel/index.tsx", "actions.removeWater(w, "], ["components/fuel/FuelDayLayout.tsx", "on.removeWater(w, "]] as const) {
      const src = read(file);
      // Since small batch 12 round 3 the touch time follows it (unseenRemoval in core).
      expect(src).toContain(`${call}${rows}, tap`);
      expect(src).toContain(after);
      // Each entry registers its own view under its id, so the removed one can be left out.
      expect(src).toContain("<View key={w.id} ref={waterChipRef(w.id)}><Chip ");
      // The whole chips area (with the tapped chip in it) is no longer what the message keeps clear of.
      expect(src).not.toContain("edgesInWindow(waterChips.current)");
    }
    // The total and its bar are one measured view on both screens.
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("<View ref={waterTotal} style={{ gap: space.md }}>");
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("<View ref={waterTotal} style={{ gap: space.md }}>");
  });

  // Since the fuel, badges and forms follow-ups round 2, Custom carries the same clearOf as Glass and Bottle (the
  // buttons, the entries and the total): tests/fuel-badges-forms-follow-ups.test.ts.
  test("Custom carries what the Added message keeps clear of, and the water sheet's toast keeps clear of it", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain('router.push({ pathname: "/log/water", params: waterSheetParams(clearOfAdded()) })');
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("on.customWater(clearOfAdded())");
    const water = read("app/log/water.tsx");
    expect(water).toContain("return waterSheetClearOf(params, useWindowDimensions().height);");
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
    expect(src).toContain("const asksFirst = !leaving && describeAsksBeforeLeaving({ found: found.length, onTop });");
    expect(src).toContain("usePreventRemove(asksFirst, ({ repeat }) => (leaveChosen.current ? repeat() : askToLeave(repeat)));");
    expect(src).toContain('{ text: t("fuel:describeLeave.stay"), style: "cancel" }');
    expect(src).toContain("{ cancelable: true }");
  });

  test("Search back to food search asks first, and nothing is set on the screen below before the answer", () => {
    const fn = src.slice(src.indexOf("const search = (said: string) => {"), src.indexOf("return (", src.indexOf("const search = (said: string) => {")));
    // The search below is changed only inside goBack...
    const body = fn.slice(fn.indexOf("const goBack = () => {"), fn.indexOf("if (!asksFirst)"));
    expect(body).toContain("CommonActions.setParams(describedSearchParams(said))");
    expect(fn.split("CommonActions.setParams").length).toBe(2);
    // ...which runs straight away with no found foods (or none to ask about), and otherwise only on Leave.
    expect(fn).toContain("if (!asksFirst) return goBack();");
    // Leave from Search marks the choice, so the back it starts goes through without a second ask.
    expect(fn).toContain("askToLeave(() => { leaveChosen.current = true; goBack(); });");
    // Stay runs nothing: only Leave's onPress calls go.
    expect(src).toContain('{ text: t("fuel:describeLeave.leave"), style: "destructive", onPress: () => { setLeaving(true); go(); } }');
  });
  test("the support reply's own file is untouched by this", () => {
    expect(read("components/coach/SupportReply.tsx")).not.toContain("describeLeave");
  });
});

describe("5. Quick add's energy example", () => {
  test("reads For example, 450 (or 1900 in kJ) from the fuel namespace", () => {
    expect(read("app/log/food.tsx")).toContain('placeholder={tx("fuel:quickAdd.energyExample", { value: fmt.units.energy === "kj" ? "1900" : "450" })}');
  });
});

describe("7. best lifts", () => {
  test("Progress asks before closing with unsaved lifts; the sheet itself only reports them", () => {
    const route = read("app/progress/best-lifts.tsx");
    expect(route).toContain("usePreventRemove(unsaved && !leaving, ({ repeat }) => {");
    expect(route).toContain("if (saved.current) return repeat();");
    expect(route).toContain("onUnsavedChange={setUnsaved}");
    // A save that worked closes without asking.
    expect(route).toMatch(/saved\.current = true;\s*setLeaving\(true\);\s*router\.back\(\);/);
    const sheet = read("components/progress/BestLiftsSheet.tsx");
    // Save stays off while every selected chip is empty, so it never says Saved for nothing.
    expect(sheet).toContain("const nothingToSave = !liftFormHasSomething(value);");
    expect(sheet).toContain("disabled={nothingToSave}");
    expect(sheet).not.toContain("usePreventRemove");
    expect(sheet).not.toContain("Alert");
  });

  test("a chip change uses each chip's own memory only where revised is passed; onboarding passes nothing new", () => {
    const form = read("components/progress/BestLiftsForm.tsx");
    expect(form).toContain("const next = liftChipSwap(chips, lift, value[lift], exerciseId);");
    // Onboarding clears the boxes, as on main.
    expect(form).toContain('return onChange({ ...value, [lift]: { weight: "", reps: "", exerciseId } });');
    expect(form).not.toContain("liftRowAfterSwap");
    // Progress and Train settings both pass revised.
    expect(read("components/progress/BestLiftsSheet.tsx")).toMatch(/<BestLiftsForm [^\n]*revised \/>/);
    expect(read("app/plan/fine-tune.tsx")).toMatch(/<BestLiftsForm [^\n]*revised \/>/);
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
