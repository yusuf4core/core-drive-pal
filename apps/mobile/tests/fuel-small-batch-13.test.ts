import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Small batch 13: the wiring the core rules (repeat-tap.ts, water-removals.ts) cannot see.
const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");
const fuel = read("data/fuel.ts");
const removal = fuel.slice(fuel.indexOf("removeWater: (row: WaterRow"), fuel.indexOf("saveOwnFood:"));

describe("1. a quick second removal on an entry that did not move", () => {
  test("the removed entry's place is kept with the removal, and the tap's place is checked against it", () => {
    expect(removal).toContain("if (unseenRemoval(lastWaterRemoval, at, position, listHeight)) {");
    // Round 2: the list's height is kept with the removal, and each screen measures it on the list itself.
    expect(removal).toContain("position: position ?? null, listHeight: listHeight ?? null };");
    for (const file of ["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"]) {
      expect(read(file)).toContain(`<View onLayout={(e) => { waterListHeight.current = e.nativeEvent.layout.height; }} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>`);
    }
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("tapAt, position, waterListHeight.current);");
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("tapMoment(e.nativeEvent.timestamp, performance.now()), i, waterListHeight.current)} />");
    expect(read("components/fuel/FuelDayScreen.tsx")).toContain("actions.removeWater(w, clearOf, tapAt, position, listHeight)");
    expect(removal).toContain("position: position ?? null, listHeight: listHeight ?? null };");
  });

  test("a dropped tap gets the logger's lightest tick and nothing else: no write, no message", () => {
    const dropped = removal.slice(removal.indexOf("if (unseenRemoval("), removal.indexOf("const removal: LastRemoval"));
    expect(dropped).toContain("haptic.selection();");
    expect(dropped).toContain("return false;");
    expect(dropped).not.toContain("toast(");
    expect(dropped).not.toContain("mutateAsync");
    // The same tick the logger gives a press its guard swallows.
    expect(read("app/logger/index.tsx")).toContain('if (press === "ignore") return void haptic.selection();');
  });
});

describe("2. one Undo for removals made while a Removed message shows", () => {
  test("removals join one run while its message is on screen, and the message says how many", () => {
    // Round 2: a run belongs to the member who removed its entries (never joined across a sign-out).
    expect(removal).toContain("const member = uid === \"-\" ? null : uid;");
    expect(removal).toContain("const run = joinRemovalRun(waterRemovalRun.run, waterRemovalRun.showing, member, row.logged_on, row);");
    expect(removal).toContain("const message = removedRunMessage(run.rows.length, single, run.day, localDateKey(), FEATURES.fuelPastDay);");
    // The single message is the one it always was.
    expect(removal).toContain('const single = removedFromDay(row.logged_on, fmt.water(row.amount_ml)) ?? t("screens:data.fuel.removedWater", { amount: fmt.water(row.amount_ml) });');
  });

  test("Undo restores each entry of the run as its own write, with its own time, checked on the tap", () => {
    expect(removal).toContain("for (const row of rowsToRestore(run, member)) void (ok(row.logged_on) && saveOrSay(addWaterM.mutateAsync, { uid, row, restore: true }, say(t(\"screens:data.fuel.restoreThat\"))));");
    // Each removal is still its own delete, made at once.
    expect(removal).toContain("saveOrSay(deleteWaterM.mutateAsync, { uid, row }, say(t(\"screens:data.fuel.removeThat\")));");
  });

  test("the run ends when its message goes, by whatever way", () => {
    expect(removal).toContain("onEnd: () => { shown.showing = false; }");
    const toast = read("ui/Toast.tsx");
    // Replaced: told before the new message takes its place. Gone (time, Undo, dismissed, new screen): told once.
    expect(toast).toMatch(/ended\(\);\s*ending\.current = options\.onEnd \?\? null;\s*setToast\(/);
    expect(toast).toMatch(/useEffect\(\(\) => \{\s*if \(!toast\) ended\(\);\s*\}, \[toast, ended\]\);/);
    expect(toast).toContain("ending.current = null;");
  });
});
