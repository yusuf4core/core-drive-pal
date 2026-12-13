// Every colour in the app is written down once, in src/ui/tokens.ts, grouped by what it is for. A hex colour anywhere
// else in the app's source fails here: use a token, or add one to tokens.ts with a name that says what it is for.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dir, "..");
const TOKENS = "src/ui/tokens.ts";
// Three, six or eight hex digits after a #, standing alone: #fff, #5802ae, #00000080.
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z_])/gi;

function files(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const sources = files("src").filter((f) => relative(f, TOKENS) !== "");

describe("colours come from the tokens", () => {
  test("finds the app's source", () => expect(sources.length).toBeGreaterThan(100));
  test("finds colours where they belong", () => expect(readFileSync(join(root, TOKENS), "utf8").match(HEX)?.length ?? 0).toBeGreaterThan(50));
  for (const file of sources) {
    test(file, () => expect(readFileSync(join(root, file), "utf8").match(HEX) ?? []).toEqual([]));
  }
});
