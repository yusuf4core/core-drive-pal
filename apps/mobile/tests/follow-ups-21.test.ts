// Follow-ups 21: every water quick add names a glass or a bottle (waterQuickLabel in core, tested in
// packages/core/tests/follow-ups-21.test.mjs), on Fuel, on an earlier day's Fuel and on + Log.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("water quick adds say glass and bottle", () => {
  test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx", "app/log/index.tsx"])("%s", (file) => {
    const src = read(file);
    expect(src).toContain('waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250))');
    expect(src).toContain('waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500))');
    // The bare “+250 ml” label is gone, written and spoken.
    expect(src).not.toMatch(/addAmount", \{ amount: fmt\.(liquid|waterSpoken)\((250|500)\)/);
    expect(src).not.toContain('"screens:tabs.fuel.addWater"');
  });
});

describe("the fewer days card counts the plan as This week does", () => {
  test("planDays for the plan, the chosen days for what Apply sets", () => {
    const src = read("data/body.ts");
    expect(src).toContain("const days = plan.data ? planDays(plan.data.programme) : 0;");
    expect(src).toContain("bigChange({ today, planDays: days, trainingDays: plan.data.programme.daysPerWeek,");
  });
});
