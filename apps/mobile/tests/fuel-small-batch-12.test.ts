// Small batch 12, round 2: the wiring the core rules cannot see.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const src = join(import.meta.dir, "..", "src");
const read = (p: string) => readFileSync(join(src, p), "utf8");

describe("the rest countdown left by a closed app", () => {
  const lws = read("components/LiveWorkoutSync.tsx");

  test("is cleared late only on iOS, at launch (outsideClearDelayMs with the platform)", () => {
    expect(lws).toContain("const wait = outsideClearDelayMs(launched.current, Platform.OS);");
  });

  test("the late clear is skipped when a rest has started in the meantime, and cancelled with the effect", () => {
    expect(lws).toContain("const later = setTimeout(() => {\n        if (lateOutsideClear(!!getLive()?.rest)) restActivity.end();\n      }, wait);\n      return () => clearTimeout(later);");
  });
});

describe("hooks are never called inside another hook's arguments", () => {
  // `f(a && useX())` calls useX only sometimes: a crash when `a` changes, and the React Compiler gives up on the file.
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [join(dir, d.name)] : []));
  test("no `&& useX(`, `|| useX(` or `? useX(` anywhere in src", () => {
    const found = files(src).flatMap((f) => (readFileSync(f, "utf8").match(/(&&|\|\||\?\?|\?)\s*!?use[A-Z]\w*\(/g) ?? []).map((m) => `${f}: ${m}`));
    expect(found).toEqual([]);
  });
});

describe("layering", () => {
  test("data does not import from components", () => {
    const data = readdirSync(join(src, "data")).filter((f) => /\.tsx?$/.test(f));
    expect(data.filter((f) => read(`data/${f}`).includes('from "@/components/'))).toEqual([]);
  });

  test("the food message's wait is stopped when Fuel closes", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("useEffect(() => stopFoodDrawnWait, []);");
  });
});

// Round 2, after the UX review: the wiring the core rules cannot see.
describe("two quick taps on the water entries", () => {
  const fuel = read("data/fuel.ts");

  test("each entry passes when it was touched, on Fuel and on an earlier day", () => {
    // Small batch 13: and its place in the list (i), so an entry the last removal did not move goes at once.
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("onPress={(e) => removeWater(w, tapMoment(e.nativeEvent.timestamp, performance.now()), i)}");
    // Its round 2: the past-day layout also passes how tall the list is (classic Fuel adds it in its removeWater).
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("tapMoment(e.nativeEvent.timestamp, performance.now()), i, edgesInWindow(waterList.current)?.top ?? null)} />");
    // Small batch 14: FuelDayScreen adds the page the entries are on, as classic Fuel does.
    expect(read("components/fuel/FuelDayScreen.tsx")).toContain("removeWater: (w, clearOf, tapAt, position, listTop) => actions.removeWater(w, clearOf, tapAt, position, listTop, page.now()),");
  });

  test("a removal tapped before the last one showed removes nothing, before anything is written or said", () => {
    const body = fuel.slice(fuel.indexOf("removeWater: (row: WaterRow"), fuel.indexOf("saveOwnFood:"));
    // Small batch 13: with the entry's place in the list, and a light tick before the false.
    // Small batch 14: and when the page last scrolled.
    const check = body.indexOf("if (unseenRemoval(lastWaterRemoval, at, position, listTop, page?.scrolledAt)) {\n        haptic.selection();\n        return false;\n      }");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(body.indexOf("deleteWaterM.mutateAsync"));
    expect(check).toBeLessThan(body.indexOf("haptic.warning()"));
    // Its result counts as seen once the Removed message is measured with the entry gone.
    expect(body).toContain("if (edges !== false) removal.shownAt = performance.now();");
  });

  test("no timing logs are left in the removal path", () => {
    expect(fuel).not.toMatch(/console\.(log|warn|info)/);
    expect(fuel).not.toContain("__rmRule");
  });
});

describe("a food message next to its meal", () => {
  test("Fuel gives the meal's card and the meal cards next to it (card and beside in core)", () => {
    const fuel = read("app/(tabs)/fuel/index.tsx");
    expect(fuel).toContain("const cardOf = (slot: string) => edgesSpan([part(`${slot}:buttons`), part(`${slot}:rows`), part(`${slot}:copy`)]);");
    expect(fuel).toContain("within: undefined, card, beside: card ? otherMealCards(slots.map(cardOf), card) : []");
  });
});

describe("the pinned button on number-pad sheets", () => {
  const kb = read("ui/keyboard.tsx");

  test("moves to its room over the keyboard's time, and at once with Reduce Motion", () => {
    expect(kb).toContain("const ms = pinnedFooterRoomMs(useReduceMotion());");
    expect(kb).toContain("paddingBottom: ms > 0 ? withTiming(to, { duration: ms, easing: ease.inOut }) : to");
  });

  test("SheetScreen still reads the keyboard on every draw", () => {
    expect(read("components/fuel/SheetScreen.tsx")).toContain("const keyboardOpen = useKeyboardOpen();\n  const inlineRoom = usePinnedFooterRoom(0, numberPad && !keyboardOpen);");
  });
});
