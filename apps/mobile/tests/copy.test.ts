// Copy rules for the native app: no em dashes and no emoji, in copy or in code.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const dirs = ["src", "app.config.ts", "../../packages/core/languages"];

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}

const sources = dirs.flatMap(files).filter((f) => /\.(ts|tsx|json)$/.test(f));
const emoji = /\p{Extended_Pictographic}/u;

describe("mobile copy rules", () => {
  test("finds source files", () => expect(sources.length).toBeGreaterThan(5));
  for (const file of sources) {
    test(file, () => {
      const text = readFileSync(join(root, file), "utf8");
      expect(text.includes("—")).toBe(false);
      expect(emoji.test(text)).toBe(false);
    });
  }
});
