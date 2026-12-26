// Small batch 12, round 2: the wiring the core rules cannot see.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const src = join(import.meta.dir, "..", "src");
const read = (p: string) => readFileSync(join(src, p), "utf8");

describe("the rest countdown left by a closed app", () => {
  const lws = read("components/LiveWorkoutSync.tsx");

  test("is cleared late only on iOS, at launch (outsideClearDelayMs with the platform)", () => {
    expect(lws).toContain("const wait = outsideClearDelayMs(launched.current, Platform.OS);");
  });

  test("the late clear is skipped when a rest has started in the meantime, and cancelled with the effect", () => {
    expect(lws).toContain("const later = setTimeout(() => {\n        if (lateOutsideClear(!!getLive()?.rest)) restActivity.end();\n      }, wait);\n      return () => clearTimeout(later);");
  });
});

describe("hooks are never called inside another hook's arguments", () => {
  // `f(a && useX())` calls useX only sometimes: a crash when `a` changes, and the React Compiler gives up on the file.
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [join(dir, d.name)] : []));
  test("no `&& useX(`, `|| useX(` or `? useX(` anywhere in src", () => {
    const found = files(src).flatMap((f) => (readFileSync(f, "utf8").match(/(&&|\|\||\?\?|\?)\s*!?use[A-Z]\w*\(/g) ?? []).map((m) => `${f}: ${m}`));
    expect(found).toEqual([]);
  });
});

describe("layering", () => {
  test("data does not import from components", () => {
    const data = readdirSync(join(src, "data")).filter((f) => /\.tsx?$/.test(f));
    expect(data.filter((f) => read(`data/${f}`).includes('from "@/components/'))).toEqual([]);
  });

  test("the food message's wait is stopped when Fuel closes", () => {
    expect(read("app/(tabs)/fuel/index.tsx")).toContain("useEffect(() => stopFoodDrawnWait, []);");
  });
});
