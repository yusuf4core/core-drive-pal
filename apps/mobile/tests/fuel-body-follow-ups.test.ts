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
    expect(toast).toContain("toastBottomClearOf({ containerBottom: hostBottom ?? windowHeight, bottom: usual, toastHeight, clearOf: toast.clearOf ?? null");
    // The tap hold after it goes stays where the toast was, so it never sits over the buttons it was lifted off.
    expect(toast).toContain("setShield({ ...frame.current, bottom: placed.current });");
    // A toast with no edges is drawn where it always was.
    expect(toast).toContain("const usual = keyboard > 0 ? keyboard + space.md : insets.bottom + TOAST_LIFT;");
  });

  test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"])("%s hands the Glass and Bottle row's edges to the water toast", (file) => {
    const src = read(file);
    expect(src).toContain("<View ref={waterRow} style={{ flexDirection: \"row\", flexWrap: \"wrap\", gap: space.sm }}>");
    // Since small batch 11 both water messages measure the row in water-added.tsx (row: waterRow).
    expect(src.match(/row: waterRow, /g)?.length).toBe(2);
  });

  test("one tap is one write: the water action is called once per press, as before", () => {
    const src = read("app/(tabs)/fuel/index.tsx");
    // Small batch 11: with the moment it was touched, so a repeat made before the first showed adds nothing more.
    expect(src).toContain("const addWater = (ml: number, tapAt: number) => actions.addWater(ml, undefined, clearOfAdded(), tapAt);");
    expect(src).toContain("onPress={(at) => addWater(250, at)}");
    expect(src).toContain("onPress={(at) => addWater(500, at)}");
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

describe("Fuel, Today's Hydration tile and the Hydration core screen call the one rule (waterPercent)", () => {
  test("Fuel's water card calls waterPercent through useFormat", () => {
    expect(read("lib/units.ts")).toContain("waterPercent: (totalMl: number, targetMl: number) => waterPercent(totalMl, targetMl, u.liquid)");
  });

  test("Today's tile writes hydrationShown (waterPercent in liveCores); the rings keep the core's progress", () => {
    const src = read("app/(tabs)/(today)/index.tsx");
    expect(src).toContain("const shown: Record<CoreKey, number> = { ...values, hydration: cores?.hydrationShown ?? 0 };");
    expect(src).toContain("<CountUp value={shown[key]} format=\"percent\"");
    expect(src).toContain("value: Math.round(shown[key]) })}");
    expect(src).toContain("<CoreRings values={values}");
  });

  test("the Hydration core screen writes hydrationShown", () => {
    expect(read("app/core/[id].tsx")).toContain('const pct = id === "hydration" ? (today.cores?.hydrationShown ?? 0) : clampCorePct(today.cores?.[id] ?? 0);');
  });

  test("hydrationShown is waterPercent, in core", () => {
    const core = readFileSync(join(import.meta.dir, "../../../packages/core/src/fuel.ts"), "utf8");
    expect(core).toContain('hydrationShown: waterPercent(hydrationTotalMl(input.waterMl, canCount), targets.waterMl, input.liquidUnit ?? "ml"),');
  });
});

test("the toast is placed from its own view's bottom edge in the window, measured as the buttons are", () => {
  const toast = read("ui/Toast.tsx");
  expect(toast).toContain("host.current?.measureInWindow((_x, y, _w, h) => { if (h > 0) setHostBottom(y + h); });");
  expect(toast).toContain("<View ref={host} pointerEvents=\"none\"");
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
