// The exercise page draws "How to do it" only when core gives it something to show under it. Core withholds general
// cues and mistakes that do not fit an exercise (exercise-fit.ts), so some library exercises have none: their page has
// no card with an empty heading.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXERCISES } from "@4core/core/exercises";
import { howTo } from "@4core/core/exercise-library";

const page = readFileSync(join(import.meta.dir, "..", "src/app/library/[id].tsx"), "utf8");
const GUARD = "{how.safety || how.cues.length || how.mistakes.length || how.own ? (";

describe("exercise page with nothing under How to do it", () => {
  test("the card and its heading are drawn only behind the guard", () => {
    const guard = page.indexOf(GUARD);
    const heading = page.indexOf('t("screens:library.id.howToDoIt")');
    expect(guard).toBeGreaterThan(-1);
    expect(heading).toBeGreaterThan(guard);
    expect(page.match(/screens:library\.id\.howToDoIt/g)?.length).toBe(1);
    // The card closes before the guard does.
    expect(page.indexOf("</Card>\n      ) : null}", heading)).toBeGreaterThan(heading);
  });

  test("core leaves some exercises with nothing to show, and they would hit the guard", () => {
    const empty = EXERCISES.filter((ex) => {
      const how = howTo(ex);
      return !how.safety && !how.cues.length && !how.mistakes.length && !how.own;
    });
    expect(empty.map((e) => e.id)).toContain("nordic-curl");
    expect(empty.map((e) => e.id)).toContain("sled-push");
    // Every one of them has no general cues note either.
    for (const ex of empty) expect(howTo(ex).general).toBe(false);
  });

  test("an exercise with lines still gets the card", () => {
    const how = howTo(EXERCISES.find((e) => e.id === "bench-press")!);
    expect(Boolean(how.safety || how.cues.length || how.mistakes.length || how.own)).toBe(true);
  });
});
