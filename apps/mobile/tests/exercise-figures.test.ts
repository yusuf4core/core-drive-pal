// Every exercise with figures has all its stills bundled (both bodies, light and dark), each under 40 KB, and no
// still is bundled for an exercise the app does not show.
import { describe, expect, test } from "bun:test";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { EXERCISE_FIGURES, figureKey } from "../../../packages/core/src/exercise-figures";

const dir = join(import.meta.dir, "..", "assets", "exercise-figures");
const files = new Set(readdirSync(dir).filter((f) => f.endsWith(".webp")));

describe("exercise figure assets", () => {
  test("each exercise has every still", () => {
    for (const { clip, positions } of Object.values(EXERCISE_FIGURES)) {
      for (const body of ["male", "female"] as const) {
        for (const pos of positions) {
          for (const scheme of ["light", "dark"] as const) {
            expect(files.has(`${figureKey(clip, body, pos, scheme)}.webp`)).toBe(true);
          }
        }
      }
    }
  });
  test("nothing extra is bundled, and each still is under 40 KB", () => {
    const clips = new Set(Object.values(EXERCISE_FIGURES).map((f) => f.clip));
    for (const f of files) {
      expect(clips.has(f.replace(/-(male|female)-(start|middle|end)-(light|dark)\.webp$/, ""))).toBe(true);
      expect(statSync(join(dir, f)).size).toBeLessThan(40 * 1024);
    }
  });
});
