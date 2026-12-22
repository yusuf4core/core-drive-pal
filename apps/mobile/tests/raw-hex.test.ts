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

// rgba() colours, which the hex pattern can't see: written out, or built in a template string (`rgba(${r}, …)`).
const RGBA = /rgba?\(\s*(?:\d|\$\{)/gi;
// rgba() colours still written outside the tokens, and how many. Their tokens exist (immersive.hairline,
// hairlineStrong, accentGround, guide, guideFaint and fixed.scrim); the screens move to them in their own changes, and
// each entry is lowered as its file cleans up and goes when it reaches 0. The count must match exactly, so a cleaned
// file can't climb back and a stale entry is noticed: a new rgba() anywhere fails.
const RGBA_LEFT: Record<string, number> = {
  "src/app/logger/index.tsx": 5,
  "src/app/run/index.tsx": 3,
  "src/app/(tabs)/train/index.tsx": 1,
  "src/app/progress/photos/add.tsx": 3,
  "src/app/progress/photos/compare.tsx": 2,
  "src/app/squad/new-post.tsx": 1,
  "src/components/music/MusicPlayer.tsx": 1,
  // The celebration pill's boxShadow, a shadow string rather than a colour.
  "src/components/celebrate/CorePop.tsx": 1,
};

describe("colours come from the tokens", () => {
  test("finds the app's source", () => expect(sources.length).toBeGreaterThan(100));
  test("finds colours where they belong", () => expect(readFileSync(join(root, TOKENS), "utf8").match(HEX)?.length ?? 0).toBeGreaterThan(50));
  test("every file left with rgba() still exists", () => expect(Object.keys(RGBA_LEFT).filter((f) => !sources.includes(f))).toEqual([]));
  for (const file of sources) {
    test(file, () => {
      const text = readFileSync(join(root, file), "utf8");
      expect(text.match(HEX) ?? []).toEqual([]);
      expect(text.match(RGBA)?.length ?? 0).toBe(RGBA_LEFT[file] ?? 0);
    });
  }
});
