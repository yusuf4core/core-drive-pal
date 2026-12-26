import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Small batch 15: the wiring the core rule cannot see. Each water entry's tap measures where the list's top is on
// screen, in the tap's handler, and the removal keeps it for the next tap (unseenRemoval in core).
const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");
const MEASURE = "edgesInWindow(waterList.current)?.top ?? null";

describe("the water list's place on screen", () => {
  test("both Fuel screens measure the list when an entry is tapped, never while drawing", () => {
    for (const file of ["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"]) {
      const source = read(file);
      expect(source).toContain("const waterList = useRef<ComponentRef<typeof View> | null>(null);");
      // The list's own view, kept as a native view on Android so it can be measured.
      expect(source).toContain(`<View ref={waterList} collapsable={false} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>`);
      // Read only inside an onPress handler.
      expect(source.split(MEASURE).length).toBe(2);
      expect(source).not.toContain("waterListHeight");
    }
    expect(read("app/(tabs)/fuel/index.tsx")).toContain(`const removeWater = (w: Parameters<typeof actions.removeWater>[0], tapAt: number, position: number) => actions.removeWater(w, waterRemovedMeasure({ ...figures(), row: waterRow, gone: () => !waterChipViews.current.has(w.id), entries: () => waterChipViews.current.values() }), tapAt, position, ${MEASURE}, page.now());`);
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain(`onPress={(e) => on.removeWater(w, waterRemovedMeasure({ ...figures(), row: waterRow, gone: () => !waterChipViews.current.has(w.id), entries: () => waterChipViews.current.values() }), tapMoment(e.nativeEvent.timestamp, performance.now()), i, ${MEASURE})}`);
  });

  test("the removal keeps the list's place, and checks the next tap against it before anything is written", () => {
    const data = read("data/fuel.ts");
    const removal = data.slice(data.indexOf("removeWater: (row: WaterRow"), data.indexOf("saveOwnFood:"));
    const check = removal.indexOf("if (unseenRemoval(lastWaterRemoval, at, position, listTop, page?.scrolledAt)) {");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(removal.indexOf("saveOrSay(deleteWaterM.mutateAsync"));
    expect(removal).toContain("position: position ?? null, listTop: listTop ?? null };");
    expect(removal).not.toContain("roomBelow");
  });
});
