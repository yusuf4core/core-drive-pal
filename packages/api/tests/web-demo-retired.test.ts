// The web demo (apps/web) was retired in December 2026. It stays in git history only: nothing in the
// workspace may depend on it or import from it.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const repo = join(import.meta.dir, "..", "..", "..");
const skip = new Set(["node_modules", "ios", "android", "dist", ".expo"]);

function files(dir: string): string[] {
  return readdirSync(join(repo, dir)).flatMap((name) => {
    if (skip.has(name)) return [];
    const path = join(dir, name);
    return statSync(join(repo, path)).isDirectory() ? files(path) : [path];
  });
}

describe("web demo retired", () => {
  test("apps/web is gone", () => expect(existsSync(join(repo, "apps/web"))).toBe(false));

  test("no package depends on it", () => {
    for (const file of ["package.json", ...["apps", "packages"].flatMap((d) => readdirSync(join(repo, d)).map((n) => join(d, n, "package.json")))].filter((f) => existsSync(join(repo, f)))) {
      expect(readFileSync(join(repo, file), "utf8")).not.toContain("@4core/web");
    }
  });

  test("no source imports from it", () => {
    const sources = ["apps", "packages", "supabase"].flatMap(files).filter((f) => /\.(ts|tsx|mjs|js)$/.test(f));
    expect(sources.length).toBeGreaterThan(100);
    const imports = /(?:from|import\(|require\()\s*["']([^"']+)["']/g;
    for (const file of sources) {
      for (const [, spec] of readFileSync(join(repo, file), "utf8").matchAll(imports)) {
        expect({ file, spec, web: /@4core\/web|apps\/web|(^|\/)\.\.\/web\//.test(spec ?? "") }).toEqual({ file, spec, web: false });
      }
    }
  });
});
