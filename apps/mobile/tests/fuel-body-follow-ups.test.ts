// Fuel and body follow-ups: the app's side of packages/core/tests/fuel-body-follow-ups.test.mjs. Glass and Bottle keep
// their toast clear of them, one water percentage, the note under each body chart, the best lifts mistakes outside
// onboarding, and Assisted's equipment.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("a quick second tap on Glass or Bottle lands", () => {
  test("the toast takes the edges of the buttons it must keep clear of, and is placed through core", () => {
    const toast = read("ui/Toast.tsx");
    expect(toast).toContain("clearOf?: Clear");
    expect(toast).toContain("toastBottomClearOf({ windowHeight, bottom: usual, toastHeight, clearOf: toast.clearOf ?? null");
    // The tap hold after it goes stays where the toast was, so it never sits over the buttons it was lifted off.
    expect(toast).toContain("setShield({ ...frame.current, bottom: placed.current });");
    // A toast with no edges is drawn where it always was.
    expect(toast).toContain("const usual = keyboard > 0 ? keyboard + space.md : insets.bottom + TOAST_LIFT;");
  });

  test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"])("%s hands the Glass and Bottle row's edges to the water toast", (file) => {
    const src = read(file);
    expect(src).toContain("<View ref={waterRow} style={{ flexDirection: \"row\", flexWrap: \"wrap\", gap: space.sm }}>");
    expect(src.match(/edgesInWindow\(waterRow\.current\)/g)?.length).toBeGreaterThanOrEqual(1);
  });

  test("one tap is one write: the water action is called once per press, as before", () => {
    const src = read("app/(tabs)/fuel/index.tsx");
    expect(src).toContain("const addWater = (ml: number) => actions.addWater(ml, undefined, edgesInWindow(waterRow.current));");
    expect(src).toContain("onPress={() => addWater(250)}");
    expect(src).toContain("onPress={() => addWater(500)}");
    expect(read("data/fuel.ts")).toContain('toast(t("screens:data.fuel.addedWater", { amount: fmt.water(row.amount_ml) }), "default", { ...(clearOf ? { clearOf } : {}), action:');
  });

  test("+ Log's water buttons are unchanged (the finding was on Fuel)", () => {
    const plus = read("app/log/index.tsx");
    expect(plus).toContain("onPress={() => actions.addWater(250)} />");
    expect(plus).not.toContain("edgesInWindow");
  });
});

test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"])("%s shows the water percentage from core", (file) => {
  const src = read(file);
  expect(src).toContain('t("screens:tabs.fuel.ofTarget", { waterPct: fmt.waterPercent(hydrationTotal, targets?.waterMl ?? 0) })');
  expect(src).not.toContain("Math.floor(waterPct)");
});

test("each body chart has the note that applies to it", () => {
  const src = read("app/body/index.tsx");
  expect(src).toContain("{metricNote(shown)}");
  expect(src).not.toContain("SCALES_VARY");
  // Today's Body card shows weight: the scales note stays.
  expect(read("components/today/BodyCards.tsx")).toContain("{SCALES_VARY()}");
});

describe("best lifts mistakes: per lift in Progress and Train settings, main's clear-all in onboarding", () => {
  test.each(["components/progress/BestLiftsSheet.tsx", "app/plan/fine-tune.tsx"])("%s keeps another lift's mistake", (file) => {
    expect(read(file)).toMatch(/onChange=\{\((next|v)\) => \{ set(Lift)?Errors\(\(e\) => liftErrorsAfterChange\((value|liftsShown), (next|v), e\)\); setRepsErrors\(\(e\) => liftErrorsAfterChange\((value|liftsShown), (next|v), e\)\);/);
  });

  test.each(["components/onboarding/steps.tsx", "components/onboarding/question-steps.tsx"])("%s (onboarding) is as on main", (file) => {
    const src = read(file);
    expect(src).toContain("onChange={(bestLifts) => { setErrors({}); setRepsErrors({}); update({ bestLifts }); }}");
    expect(src).not.toContain("liftErrorsAfterChange");
  });
});

test("New exercise: choosing a kind sets the equipment through core", () => {
  expect(read("app/library/new.tsx")).toContain("onPress={() => { setKind(k.id); setEquipment((e) => equipmentForKind(k.id, e)); }}");
});
