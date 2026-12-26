// Small batch 10 (rules in core: packages/core/tests/fuel-today-small-batch-10.test.mjs). These pin how the app uses
// them: the fl oz total from the amounts listed, the Added message's rows and route values, the toast's motion, the
// badge list's streak, and the check-in's line on Today.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("1. every water total in the app is the sum of the amounts listed", () => {
  test("Fuel, the earlier-day layout, + Log and both water sheets pass the parts", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("const hydrationParts = hydrationPartsMl(water.data ?? [], todayEntries);");
    expect(read("components/fuel/FuelDayLayout.tsx")).toContain("const hydrationParts = hydrationPartsMl(water, entries);");
    const plus = read("app/log/index.tsx");
    expect(plus).toContain("hydrationPartsMl(water.data ?? [], log.filter((e) => e.date === today))");
    expect(plus).toContain('t("screens:log.index.today", { total: fmt.waterTotal(waterMl, waterParts) })');
    expect(plus).toContain('t("screens:log.index.today", { total: fmt.waterTotalSpoken(waterMl, waterParts) })');
    const sheet = read("app/log/water.tsx");
    expect(sheet).toContain("const parts = hydrationPartsMl(water.data ?? [], todayFood);");
    expect(sheet).toContain("const parts = hydrationPartsMl(water.data ?? [], dayFood);");
  });

  test("Today's tile and the Hydration core screen get the glasses through liveCores; the core still counts waterMl", () => {
    const data = read("data/fuel.ts");
    expect(data).toContain("    waterMl: waterTotalMl(s.water ?? []),\n");
    expect(data).toContain("    waterPartsMl: (s.water ?? []).map((w) => w.amount_ml),\n");
  });
});

describe("2. the Added message", () => {
  test("the water sheet holds the route's values to the window", () => {
    expect(read("app/log/water.tsx")).toContain("return waterSheetClearOf(params, useWindowDimensions().height);");
  });

  test("the toast's motion comes from core and follows Reduce Motion", () => {
    const toast = read("ui/Toast.tsx");
    expect(toast).toContain("const still = useReduceMotion();");
    expect(toast).toContain("entering={{ rise: FadeInDown.duration(200), fade: FadeIn.duration(200), none: undefined }[toastMotion({ placed: !!toast.clearOf, still })]}");
    expect(toast).toContain("exiting={{ rise: FadeOutDown.duration(160), fade: FadeOut.duration(160), none: undefined }[toastMotion({ placed: !!toast.clearOf, still })]}");
  });
});

describe("3. the badge list knows the member's longest streak", () => {
  test("from game_state, the higher of best and current, passed to badgeSections", () => {
    const data = read("data/badges.ts");
    expect(data).toContain("const streakDays = Math.max(game?.best_streak ?? 0, game?.streak_days ?? 0);");
    expect(data).toContain("select: (earned) => badgeSections(earned, undefined, unit, streakDays),");
    // A new key: the old one held finished sections, this one the saved badges.
    expect(data).toContain('queryKey: [uid ?? "-", "badges", "earned-list"],');
  });
});
