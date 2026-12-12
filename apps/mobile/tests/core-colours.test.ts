// The 4 Cores' colours are written down once, in src/ui/tokens.ts. Anything else that writes one out fails here,
// so a change to the tokens reaches every ring, icon, chart, celebration and share card.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { coreColours } from "../src/ui/tokens";

const repo = join(import.meta.dir, "..", "..", "..");
const TOKENS = "apps/mobile/src/ui/tokens.ts";
const dirs = ["apps/mobile/src", "apps/mobile/modules", "apps/mobile/scripts", "apps/mobile/app.config.ts", "packages/core/src", "packages/api/src", "supabase/functions"];
// Earlier core colours that belonged to the cores alone. The old light Performance, Hydration and Recovery are
// still the brand purple and group colours, so they are not listed.
const RETIRED = ["#ff9f43", "#a86eff", "#4cc3ff", "#3dd6b5", "#c25900"];

function files(path: string): string[] {
  const full = join(repo, path);
  let stat;
  try {
    stat = statSync(full);
  } catch {
    return [];
  }
  if (stat.isFile()) return [path];
  return readdirSync(full)
    .filter((name) => name !== "node_modules" && name !== "build" && !name.startsWith("."))
    .flatMap((name) => files(join(path, name)));
}

const sources = dirs.flatMap(files).filter((f) => /\.(ts|tsx|js|mjs|swift|kt|java|m|json|svg)$/.test(f) && relative(f, TOKENS) !== "");
const banned = [...new Set([...Object.values(coreColours.light), ...Object.values(coreColours.dark), ...RETIRED].map((h) => h.toLowerCase()))];

describe("core colours come from the tokens", () => {
  test("finds source files", () => expect(sources.length).toBeGreaterThan(50));
  test("light and dark name the same cores", () => expect(Object.keys(coreColours.light)).toEqual(Object.keys(coreColours.dark)));
  for (const file of sources) {
    test(file, () => {
      const text = readFileSync(join(repo, file), "utf8").toLowerCase();
      expect(banned.filter((hex) => new RegExp(`${hex}(?![0-9a-f])`).test(text))).toEqual([]);
    });
  }
});
