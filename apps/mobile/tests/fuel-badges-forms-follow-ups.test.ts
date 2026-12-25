// Follow-ups from the reviews and first-time member runs of #218 and #225 (rules in core:
// packages/core/tests/fuel-badges-forms-follow-ups.test.mjs). These pin how the app uses them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("Undo on a removed water entry puts it back as it was", () => {
  const data = read("data/fuel.ts");
  test("only the Undo after a removal sends the entry's own logged time; a new glass leaves it to the server", () => {
    expect(data).toContain("mutationFn: ({ row, restore }: WaterVars) => addWater(db, row.logged_on, row.amount_ml, { id: row.id, ...(restore ? { loggedAt: row.logged_at } : {}) }),");
    expect(data.match(/restore: true/g)?.length).toBe(1);
    expect(data).toContain("saveOrSay(addWaterM.mutateAsync, { uid, row, restore: true }, say(t(\"screens:data.fuel.restoreThat\")))");
    // A new glass: the same call as before, with no time sent.
    expect(data).toContain("saveOrSay(addWaterM.mutateAsync, { uid, row }, () => toast(waterNotAdded(), \"error\"));");
  });
});

describe("the Added message keeps clear of the entries and the total", () => {
  test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"])("%s hands Glass and Bottle, the entries with room for one more, the total and the bar's edge", (file) => {
    const src = read(file);
    expect(src).toContain("clearOfRows([edgesInWindow(waterRow.current), chipsAfterAdding([...waterChipViews.current.values()].map(edgesInWindow), space.sm)], { keep: edgesInWindow(waterTotal.current), under: headerHeight }) ?? edgesInWindow(waterRow.current)");
  });
  test("each tap still calls the water action once", () => {
    const fuel = read("app/(tabs)/fuel/index.tsx");
    expect(fuel).toContain("onPress={() => addWater(250)}");
    expect(fuel).toContain("onPress={() => addWater(500)}");
    const layout = read("components/fuel/FuelDayLayout.tsx");
    expect(layout).toContain("onPress={() => on.addWater(250, clearOfAdded())}");
    expect(layout).toContain("onPress={() => on.addWater(500, clearOfAdded())}");
  });
});

describe("best lifts", () => {
  const form = read("components/progress/BestLiftsForm.tsx");
  test("Progress and Train settings say when another chip holds numbers that will not be saved; onboarding is unchanged", () => {
    expect(form).toContain("const aside = revised ? liftNumbersAsideLine(chips, lift, row) : null;");
    expect(form).toContain("{aside ? <Text variant=\"caption\" tone=\"muted\">{aside}</Text> : null}");
  });
  test("a chip tapped with the keyboard up acts on the first tap (Progress and Train settings only)", () => {
    expect(form).toContain("<ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps={revised ? \"handled\" : undefined}");
  });
  test("Train settings' Save and rebuild stays off while nothing would be sent", () => {
    expect(read("app/plan/fine-tune.tsx")).toContain("disabled={busy !== null || lifts === null || !liftFormHasSomething(liftsShown)} onPress={saveLifts}");
  });
});

test("the badge celebration reads its done line in the member's weight unit", () => {
  const screen = read("components/celebrate/CelebrationScreen.tsx");
  expect(screen).toContain("const look = celebrationText(x, (code) => celebratedBadge(code, unit));");
  expect(screen).toContain("const unit = useUnits().weight;");
});
