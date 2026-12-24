// Stand-ins for modules live only in tests/setup/native.tsx. Bun applies a mock.module to the whole run, not to the
// file that calls it, so one in a test file replaces the set-up's stand-in for every file that runs after it, and a
// test passes or fails by file order (a stand-in for Platform alone once broke ErrorText's Android test this way).
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const repo = join(import.meta.dir, "../../..");
const roots = ["apps/mobile/tests", "apps/mobile/src", "apps/site", "packages"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name === "node_modules" || name.startsWith(".")) return [];
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx|js|mjs)$/.test(name) ? [full] : [];
  });
}

const setup = join(repo, "apps/mobile/tests/setup/native.tsx");
const sources = roots.flatMap((r) => files(join(repo, r)));

describe("module stand-ins", () => {
  test("finds the test files", () => expect(sources.length).toBeGreaterThan(100));

  test("none outside tests/setup/native.tsx", () => {
    const found = sources.filter((f) => f !== setup && f !== import.meta.path && /\bmock\.module\s*\(/.test(readFileSync(f, "utf8")));
    expect(found.map((f) => relative(repo, f))).toEqual([]);
  });
});
