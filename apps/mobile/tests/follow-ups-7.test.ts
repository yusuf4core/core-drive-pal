// Follow-ups 7: the screens use the rules in core (tests in packages/core/tests/follow-ups-7.test.mjs).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("Follow-ups 7 wiring", () => {
  test("1. every water formatter on screen is the one rule in core", () => {
    const units = src("lib/units.ts");
    expect(units).not.toMatch(/formatLitres|formatLiquid|formatWaterAmount/);
    for (const name of ["liquid", "water", "liquidTotal"]) expect(units).toMatch(new RegExp(`${name}: \\(ml: number\\) => formatWater\\(ml, u\\.liquid\\)`));
  });

  test("1. the Hydration line follows a change in Units while on screen: the unit comes through the prefs hook", () => {
    const fuel = src("data/fuel.ts");
    const hook = fuel.slice(fuel.indexOf("export function useTodayCores"), fuel.indexOf("// ---------------------------------------------------------------- Writes"));
    // useUnits is usePrefs().units, a subscription (useSyncExternalStore), so a switch to fl oz redraws the line.
    expect(hook).toContain("const liquidUnit = useUnits().liquid;");
    expect(hook).toMatch(/coresFrom\(\{[^)]*liquidUnit \}, day\)/);
    expect(hook).not.toContain("currentPrefs()");
    expect(fuel).toContain("    liquidUnit: s.liquidUnit,");
    expect(src("lib/prefs.ts")).toContain("export const useUnits = (): Units => usePrefs().units;");
    expect(src("lib/prefs.ts")).toContain("export const usePrefs = (): Prefs => useSyncExternalStore(subscribe");
  });

  test("1. every water total drawn against a target goes through the one rule (shownWaterTotal), written and spoken", () => {
    // With the amounts listed (small batch 10): in fl oz the total is their shown sum.
    expect(src("lib/units.ts")).toContain("waterTotalOf: (totalMl: number, targetMl: number, parts?: readonly number[]) => formatWater(shownWaterTotal(totalMl, targetMl, u.liquid, parts), u.liquid)");
    expect(src("lib/units.ts")).toContain("waterTotalOfSpoken: (totalMl: number, targetMl: number, parts?: readonly number[]) => spokenWater(shownWaterTotal(totalMl, targetMl, u.liquid, parts), u.liquid)");
    // The three places a day's water total sits beside its target.
    expect(src("app/(tabs)/fuel/index.tsx")).toContain("{fmt.waterTotalOf(hydrationTotal, targets?.waterMl ?? 0, hydrationParts)} <Text");
    expect(src("app/(tabs)/fuel/index.tsx")).toContain("accessibilityLabel={fmt.waterOfSpoken(hydrationTotal, targets?.waterMl ?? 0, hydrationParts)}");
    expect(src("app/log/index.tsx")).toContain("{ total: fmt.waterTotalOf(waterMl, cores.targets.waterMl, waterParts), target: fmt.liquidTotal(cores.targets.waterMl) }");
    expect(src("app/log/index.tsx")).toContain("{ total: fmt.waterTotalOfSpoken(waterMl, cores.targets.waterMl, waterParts), target: fmt.waterSpoken(cores.targets.waterMl) }");
    expect(src("app/log/water.tsx")).toContain('<Text variant="display">{fmt.waterTotalOf(total, target, parts)}</Text>');
    expect(src("app/log/water.tsx")).toContain("accessibilityLabel={`${fmt.waterTotalOfSpoken(total, target, parts)}, ");
    // Anywhere else in the app: a screen that writes a water target never writes a day total the plain way.
    const files = new Bun.Glob("**/*.tsx").scanSync({ cwd: join(import.meta.dir, "..", "src") });
    const plain = /fmt\.(?:liquidTotal|liquid|water|waterSpoken)\(([^()]*(?:\([^()]*\))?[^()]*)\)/g;
    const totals = /total|hydration|waterMl\b|sum|drunk/i;
    const offenders: string[] = [];
    for (const file of files) {
      const text = src(file);
      if (!/fmt\.(?:liquidTotal|waterSpoken)\([^)]*[Tt]arget/.test(text)) continue;
      for (const m of text.matchAll(plain)) {
        const arg = m[1]!;
        if (/[Tt]arget/.test(arg) || !totals.test(arg)) continue;
        // + Log with no target known yet says only the total.
        const before = text.slice(Math.max(0, m.index! - 60), m.index!);
        if (before.includes('"screens:log.index.today", { total: ')) continue;
        offenders.push(`${file}: ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("2. the toast stacks at accessibility sizes, grows with its words and keeps a 44 pt Undo", () => {
    const toast = src("ui/Toast.tsx");
    expect(toast).toContain("toastStacked(fontScale)");
    expect(toast).toMatch(/minHeight: 44, minWidth: 44/);
    expect(toast).not.toMatch(/numberOfLines/);
    expect(src("app/log/food.tsx")).toContain("loggedToast({ names: [entry.name]");
    expect(src("app/log/confirm.tsx")).toContain("loggedToast({ names: entries.map((e) => e.name)");
  });

  test("4. the macro boxes wrap into rows by text size", () => {
    expect(src("components/fuel/DraftEditor.tsx")).toContain("macroBoxColumns(fontScale)");
  });

  test("7. History gives up waiting and the preview has a Back button", () => {
    const train = src("app/(tabs)/train/index.tsx");
    expect(train).toContain("setTimeout(() => setWaitedTooLong(true), HISTORY_FIRST_READ_WAIT_MS)");
    expect(train).toContain("historyFirstRead({ ...readState, waitedTooLong })");
    expect(src("app/dev/history.tsx")).toContain("onPress={() => router.back()}");
    // The wait running out says “Try again in a moment”, not “Check your connection”.
    expect(train).toContain("<HistoryCouldNotLoad reason={historyFirstReadError({ ...readState, waitedTooLong })}");
    expect(src("components/train/HistoryStates.tsx")).toContain('reason === "slow" ? t("train:historyList.takingLonger")');
  });

  test("8. Fuel's list ends clear of the toast", () => {
    expect(src("app/(tabs)/fuel/index.tsx")).toContain("<Screen nativeHeader logButton clearToast");
    expect(src("ui/Screen.tsx")).toContain("toastClearPadding(listBottom");
  });

  test("9. volumes are spoken in words on the water sheet, Fuel, + Log and in toasts", () => {
    expect(src("app/log/water.tsx")).toContain("accessibilityLabel={tx(\"screens:log.water.customAmountSpoken\"");
    expect(src("app/log/water.tsx")).toContain("accessibilityLabel={fmt.waterSpoken(amount)}");
    expect(src("app/(tabs)/fuel/index.tsx")).toContain("accessibilityLabel={fmt.waterOfSpoken(");
    expect(src("app/log/index.tsx")).toContain("fmt.waterSpoken(250)");
    expect(src("ui/Toast.tsx")).toContain("spokenVolumes(message)");
  });

  // The fuel-text preview's guard walks everything it imports: dev-fuel-text-preview.test.ts.
  test("the fuel-text preview says its toast buttons do nothing", () => {
    expect(src("app/dev/fuel-text.tsx")).toContain("Undo and other buttons in these toasts do nothing here.");
  });

  test("10. the water sheet's Add is off while its field shows an error", () => {
    const water = src("app/log/water.tsx");
    expect(water).toContain("waterAddDisabled({ typed: text, ml, unit: fmt.units.liquid, tried })");
    expect(water).toContain("disabled={addOff}");
    // Button sets accessibilityState.disabled from `disabled`.
    expect(src("ui/Button.tsx")).toContain("accessibilityState={{ disabled: inactive");
  });
});
