// Follow-ups 22: the app's side of packages/core/tests/follow-ups-22.test.mjs. One water total wherever water is
// shown, Glass and Bottle as equal choices, one weight-range sentence, the Body trend and waist through core, the best
// lifts form's 0, and a Chats back button that never names the wrong tab.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("one water total for the day", () => {
  test("the Hydration core's water input is summed in core", () => {
    expect(read("data/fuel.ts")).toContain("waterMl: waterTotalMl(s.water ?? []),");
  });

  test.each(["app/log/index.tsx", "app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx", "app/log/water.tsx"])("%s counts glasses and cans through core", (file) => {
    const src = read(file);
    expect(src).toContain("dayHydrationMl(");
    // No total summed on the screen any more.
    expect(src).not.toMatch(/reduce\(\(n, w\) => n \+ w\.amount_ml/);
  });
});

describe("Glass and Bottle are equal choices", () => {
  test("+ Log draws neither as the primary button", () => {
    const src = read("app/log/index.tsx");
    const row = src.slice(src.indexOf('testID="water-250"') - 400, src.indexOf('testID="water-custom"'));
    expect(row).not.toMatch(/\bprimary\b/);
  });

  test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"])("%s says entry, not glass", (file) => {
    const src = read(file);
    expect(src).toContain("screens:tabs.fuel.tapAnEntryToRemove");
    expect(src).toContain("screens:tabs.fuel.removesThisEntry");
    expect(src).not.toContain("tapAGlassToRemove");
  });
});

describe("one weight-range sentence", () => {
  test("Log weight uses weightRangeLine", () => {
    const src = read("app/log/weight.tsx");
    expect(src).toContain("weightRangeLine(unit)");
    expect(src).not.toContain("enterAWeightFromTo");
  });
});

describe("Body metrics through core", () => {
  test.each(["app/body/index.tsx", "components/today/BodyCards.tsx"])("%s writes the trend with bodyTrendLine", (file) => {
    const src = read(file);
    expect(src).toContain("bodyTrendLine(");
    expect(src).not.toContain("screens:body.perWeek");
  });

  test("waist follows the height setting, stored in cm", () => {
    const add = read("app/body/add.tsx");
    expect(add).toContain("waistUnitFor(units.height)");
    expect(add).toContain("waistToCm(waistText, waistUnit)");
    expect(add).toContain("entryErrorsIn(entry, check, unit, waistUnit)");
    expect(read("components/body/format.ts")).toContain("formatWaist(v, waistUnit, dp)");
  });
});

describe("the best lifts form's new words: in Progress and Train settings, main's words in onboarding", () => {
  test("the form uses them only with revised, and otherwise calls core as main does", () => {
    const form = read("components/progress/BestLiftsForm.tsx");
    expect(form).toContain("revised = false");
    expect(form).toContain("error={revised ? liftErrorIn(errors[lift], unit, row.weight) : liftErrorIn(errors[lift], unit)}");
    expect(form).toContain("const words = revised ? revisedSwapWords(chosen, unit) : { hint: liftSwapHint(chosen, unit), estimate: chosen.estimate };");
  });

  test.each(["components/progress/BestLiftsSheet.tsx", "app/plan/fine-tune.tsx"])("%s uses the new words", (file) => {
    expect(read(file)).toMatch(/<BestLiftsForm [^\n]*\brevised \/>/);
  });

  test.each(["components/onboarding/steps.tsx", "components/onboarding/question-steps.tsx"])("%s (onboarding) keeps main's words", (file) => {
    const src = read(file);
    expect(src).toContain("<BestLiftsForm ");
    expect(src).not.toMatch(/\brevised\b/);
  });
});

test("Body metrics explains the two rates under the check-in heading, with the rule's own weeks", () => {
  const src = read("app/body/index.tsx");
  expect(src).toContain('t("screens:body.checkInBasis", { count: CHECKIN_WEEKS })');
});

test("+ Log's Custom button reads as Fuel's", () => {
  expect(read("app/log/index.tsx")).toContain('accessibilityLabel={t("screens:tabs.fuel.customWaterAmount")} testID="water-custom"');
});

test("the trend names the weeks it was worked out on, and Today shows the short form", () => {
  expect(read("data/body.ts")).toContain("spanDays: trendSpanDays(points, today)");
  // Body metrics: the full line with its span; the chart's label reads it with plain spaces.
  const body = read("app/body/index.tsx");
  expect(body).toContain("trend.spanDays)");
  expect(body).toContain('t("screens:body.chartTrend", { trend: changeText.replace(/\\u00a0/g, " ") })');
  // Today: one line, as on main, with no span and no check-in caption on the Body card. Since small batch 10 the
  // check-in card above it carries Body metrics' line, only when the two trends read differently (checkInBasisOnToday).
  const today = read("components/today/BodyCards.tsx");
  expect(today).toContain("trend.spanDays, { short: true })");
  const bodyCard = today.slice(today.indexOf("export function BodyCard()"), today.indexOf("export function CheckInCard()"));
  expect(bodyCard).not.toContain("checkInBasis");
  const checkInCard = today.slice(today.indexOf("export function CheckInCard()"), today.indexOf("export function PlanChangeCard()"));
  expect(checkInCard).toContain("checkInBasisOnToday({ checkInKgWeek: checkIn.kgPerWeek, bodyPerWeekKg: trend.change?.perWeek, unit: units.weight })");
  expect(checkInCard).toContain('{basis ? <Text variant="caption" tone="muted">{t("screens:body.checkInBasis", { count: CHECKIN_WEEKS })}</Text> : null}');
});

test("Chats never says Squad on its back button", () => {
  const line = read("app/_layout.tsx").split("\n").find((l) => l.includes('name="squad/chats"'))!;
  expect(line).not.toContain('"Squad"');
  expect(line).toContain('headerBackButtonDisplayMode: "minimal"');
});
