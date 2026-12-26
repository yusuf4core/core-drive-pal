// Follow-ups 11 wiring: the rules are in core (packages/core/tests/follow-ups-11.test.mjs); these pin that the screens
// use them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("follow-ups 11", () => {
  test("How to do it from the logger opens with a Close control, read aloud", () => {
    // With the exercise sheet off, How to do it pushes the page with from: PAGE_FROM_LOGGER (exerciseOpenTarget in core).
    expect(read("app/logger/index.tsx")).toContain("openExercise(pick.pageId, e.name, { key: e.key })");
    expect(read("lib/open-exercise.ts")).toContain("exerciseOpenTarget(exerciseId, name, FEATURES.exerciseSheet, workout)");
    const page = read("app/library/[id].tsx");
    expect(page).toContain("exercisePageCloses(from) ? { headerRight: () => <IconButton");
    expect(page).toContain('label={t("screens:library.id.closeBackToWorkout")}');
    expect(page).toContain("onPress={() => router.back()}");
    // Both of the page's titles carry it, found or not.
    expect(page.match(/\.\.\.close \}/g)?.length).toBe(2);
  });

  test("the live logger words blocks of minutes through core", () => {
    const src = read("app/logger/index.tsx");
    // Logger leftovers: each part wraps whole, with its dot in the gap before it (DotLine), never at a line start.
    expect(src).toContain("<DotLine parts={liveExerciseParts(e, view)} />");
    expect(src).toContain("liveSetHeading(e.exerciseId, s.setType,");
    expect(src).toContain("set: liveSetName(e.exerciseId, s.setType,");
    // Logger follow-ups 3: Up next counts working sets, as the preview does (upNextCounts in core).
    expect(src).toContain("const { done: d, total } = upNextCounts(e);");
    expect(src).toContain("upNextLine(e.exerciseId, total, target)");
    expect(src).toContain("accessibilityLabel={upNextSpoken(e.exerciseId, e.name, d, total, target)}");
    expect(src).not.toContain('tx("screens:logger.index.setOf"');
    expect(src).not.toContain('tx("screens:logger.index.setsTarget"');
  });

  test("a past workout counts its sets as History does", () => {
    const src = read("app/workout/[id].tsx");
    expect(src).toContain("const sets = countedSets(w);");
  });

  test("a workout under way counts as main did, less blocks of minutes", () => {
    const logger = read("app/logger/index.tsx");
    expect(logger).toContain("const shown = liveSetsDone(w);");
    expect(logger).not.toContain("countedSets");
    const train = read("app/(tabs)/train/index.tsx");
    expect(train).toContain("formatSetsDone(liveSetsDone(live))");
    expect(train).not.toContain("countedSets");
  });

  test("the first glass says only what game-sync gives", () => {
    const card = read("components/today/GettingStartedCard.tsx");
    expect(card).toContain("toast(firstGlassToast(fmt.water(FIRST_GLASS_ML)));");
    expect(card).not.toContain("n10XpYourStreakStarts");
    expect(read("data/getting-started.ts")).toContain("addWater(db, localDateKey(), FIRST_GLASS_ML)");
  });
});
