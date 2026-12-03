import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FEED_PHOTO_URLS } from "@4core/core/feed";

const CORE_SRC = join(import.meta.dir, "../../../packages/core/src");

it("core feed photo URLs match the hosted asset files", () => {
  for (const [key, file] of [["gym", "gym-bench"], ["park", "park-run"], ["rowing", "rowing-studio"], ["recovery", "recovery-kit"]]) {
    const asset = JSON.parse(readFileSync(join(import.meta.dir, `../src/assets/${file}.webp.asset.json`), "utf8"));
    expect(FEED_PHOTO_URLS[key]).toBe(asset.url);
  }
});

// packages/core/tsconfig.json has no DOM lib, so tsc also rejects browser globals there.
it("core stays pure: no React, browser APIs or app imports", () => {
  for (const file of readdirSync(CORE_SRC).filter((f) => f.endsWith(".ts"))) {
    const src = readFileSync(join(CORE_SRC, file), "utf8");
    for (const m of src.matchAll(/from\s+["']([^"']+)["']/g)) expect(`${file}: ${m[1]}`).toMatch(/: \.\//);
    expect(`${file}: ${/\b(localStorage|sessionStorage|document|navigator)\s*\.|typeof window|window\.(location|matchMedia|addEventListener)/.test(src)}`).toBe(`${file}: false`);
  }
});
