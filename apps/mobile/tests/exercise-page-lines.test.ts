// The exercise page's history card takes its words from historyLines in core: the line while an exercise has never
// been logged, and the label for its best. Only a loaded lift mentions a best set or a 1RM (core tests the rule).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const page = readFileSync(join(import.meta.dir, "..", "src/app/library/[id].tsx"), "utf8");

describe("exercise page history lines", () => {
  test("the empty line and the best label come from historyLines", () => {
    expect(page).toMatch(/import \{[^}]*\bhistoryLines\b[^}]*\} from "@4core\/core\/exercise-library";/);
    expect(page).toContain("<Stat label={historyLines(ex, age).best} value={stats.bestSet} />");
    expect(page).toContain("<Text tone=\"muted\">{historyLines(ex, age).empty}</Text>");
  });

  test("and nowhere else: no fixed best-set label or empty line on the page", () => {
    for (const key of ["screens:library.id.bestSet", "screens:library.id.notDoneYetYourBest", "screens:library.id.notDoneYetYourBestSet", "train:exerciseLibrary.empty", "train:exerciseLibrary.best"]) {
      expect(page).not.toContain(key);
    }
    expect(page).not.toMatch(/\bshowsOneRepMax\b/);
    expect(page.match(/historyLines\(/g)?.length).toBe(2);
  });
});
