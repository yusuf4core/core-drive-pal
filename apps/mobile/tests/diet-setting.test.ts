// X10 stage 1, the Diet setting. Off (FEATURES.dietSetting false), the app is as on main: no Diet row in Nutrition
// settings, no line under the ideas in Log food, and no Diet screen (the routes go straight back). The preview saves
// nothing to any account: checked on everything it imports, all the way down.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { FEATURES } from "../src/lib/features";

const SRC = resolve(import.meta.dir, "../src");
const CORE = resolve(import.meta.dir, "../../../packages/core/src");
/** The only files the preview reaches that import the Supabase client or auth: a new one fails until it is checked. */
const BACK_END_BRIDGES = ["lib/prefs.ts"];
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

// ------------------------------------------------------------------------------------------------- import closure

function asFile(path: string): string | null {
  for (const end of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const p = path + end;
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

/** Where an import points: a file of ours, or the name of an outside package. */
function resolveImport(spec: string, from: string): { file: string } | { pkg: string } {
  if (spec.startsWith("@/")) return { file: asFile(resolve(SRC, spec.slice(2))) ?? `unresolved:${spec}` };
  if (spec.startsWith(".")) return { file: asFile(resolve(dirname(from), spec)) ?? `unresolved:${spec}` };
  if (spec === "@4core/core") return { file: resolve(CORE, "index.ts") };
  if (spec.startsWith("@4core/core/")) return { file: asFile(resolve(CORE, spec.slice("@4core/core/".length))) ?? `unresolved:${spec}` };
  return { pkg: spec };
}

const IMPORT = /(?:^|[\s;])(?:import|export)\s(?:[^;"']*?\sfrom\s)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;

/** Every file of ours and every outside package reached from the entry files, following imports and re-exports. */
function closure(entries: string[], stopAt: string[] = []): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const stops = new Set(stopAt.map((f) => resolve(SRC, f)));
  const walk = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    if (stops.has(file)) return;
    if (file.startsWith("unresolved:") || file.endsWith(".json")) return;
    for (const m of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const r = resolveImport((m[1] ?? m[2] ?? m[3])!, file);
      if ("file" in r) walk(r.file);
      else packages.add(r.pkg);
    }
  };
  for (const e of entries) walk(resolve(SRC, e));
  return { files, packages };
}

describe("Diet setting, flag off", () => {
  test("the flag is off", () => {
    expect(FEATURES.dietSetting).toBe(false);
  });

  test("Nutrition settings shows the Diet row only behind the flag", () => {
    const src = read("app/settings/nutrition.tsx");
    expect(src.match(/diet:/g)).toHaveLength(2);
    expect(src).toContain('{FEATURES.dietSetting ? <ListRow label={t("diet:title")} detail={t("diet:rowDetail")} value={dietRowValue(profile?.diet)} onPress={() => router.push("/settings/diet")} /> : null}');
  });

  test("Log food shows the line under the ideas only behind the flag", () => {
    const src = read("app/log/food.tsx");
    // The import, the comment-free JSX use, and nothing else.
    expect(src.match(/<DietIdeasLink /g)).toHaveLength(1);
    expect(src).toContain('{FEATURES.dietSetting ? <DietIdeasLink diet={profile?.diet} onPress={() => router.push("/log/diet")} /> : null}');
  });

  test("both Diet routes go away before anything else while the flag is off", () => {
    const settings = read("app/settings/diet.tsx");
    expect(settings.slice(settings.indexOf("export default function DietScreen")).split("\n")[1]).toContain('if (!FEATURES.dietSetting) return <Redirect href="/settings/nutrition" />;');
    const sheet = read("app/log/diet.tsx");
    expect(sheet.slice(sheet.indexOf("export default function DietSheet")).split("\n")[1]).toContain('if (!FEATURES.dietSetting) return <Redirect href="/" />;');
  });

  test("only the two flagged places open the Diet routes", () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(resolve(dir, n)).isDirectory() ? walk(resolve(dir, n)) : [resolve(dir, n)]));
    const users = walk(SRC).filter((f) => /\.tsx?$/.test(f) && /["']\/(settings|log)\/diet["']/.test(readFileSync(f, "utf8")));
    expect(users.map((f) => f.slice(SRC.length + 1)).sort()).toEqual(["app/log/food.tsx", "app/settings/nutrition.tsx"]);
  });
});

describe("Diet preview saves nothing", () => {
  test("is development only and registered behind __DEV__", () => {
    expect(read("app/dev/diet.tsx")).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(read("app/_layout.tsx")).toContain('{__DEV__ && <Stack.Screen name="dev/diet" />}');
  });

  const { files, packages } = closure(["app/dev/diet.tsx"]);
  const ours = [...files].map((f) => (f.startsWith(SRC) ? `src/${f.slice(SRC.length + 1)}` : f.startsWith(CORE) ? `core/${f.slice(CORE.length + 1)}` : f));

  test("every import, all the way down, resolves", () => {
    expect(ours.filter((f) => f.startsWith("unresolved:"))).toEqual([]);
    expect(ours).toContain("src/components/diet/DietPicker.tsx");
    expect(ours).toContain("src/components/diet/DietIdeasLink.tsx");
  });

  test("nothing it reaches can talk to the back end, except through the phone's preferences, which it only reads", () => {
    // The Supabase client is in reach only because the phone's preferences (lib/prefs.ts) sync to the account, and
    // haptics and the theme read them. Stopping at that one file, nothing else reaches the back end or the cache.
    const short = closure(["app/dev/diet.tsx"], BACK_END_BRIDGES);
    const shortOurs = [...short.files].map((f) => f.slice(SRC.length + 1));
    expect(shortOurs.filter((f) => /^data\/|^app\/settings\/|^lib\/(supabase|auth)/.test(f))).toEqual([]);
    expect([...short.packages].filter((p) => /^@4core\/api|^@tanstack\/react-query|^@supabase\/|^expo-secure-store/.test(p))).toEqual([]);
    expect(ours.filter((f) => /^src\/data\/|^src\/app\/settings\//.test(f))).toEqual([]);
    // And the allow-list pins every file this side of the bridge that imports the client or auth.
    const importers = (target: RegExp) =>
      [...short.files].filter((f) => !f.startsWith("unresolved:") && !f.endsWith(".json") && [...readFileSync(f, "utf8").matchAll(IMPORT)].some((m) => target.test((m[1] ?? m[2] ?? m[3])!))).map((f) => f.slice(SRC.length + 1)).sort();
    expect(importers(/(^@\/|\.\/|\.\.\/)(lib\/)?(supabase|auth)$/)).toEqual(BACK_END_BRIDGES);
  });

  test("the only storage it reaches is the phone's own settings, and the preview never calls a writer", () => {
    // The theme and text size read the phone's saved preferences, so AsyncStorage is in reach through @/ui. That is
    // the phone, not an account; the preview and the picker never call setPrefs or any storage themselves.
    for (const path of ["app/dev/diet.tsx", "components/diet/DietPicker.tsx", "components/diet/DietIdeasLink.tsx"]) {
      expect(read(path)).not.toMatch(/setPrefs|AsyncStorage|SecureStore|updateProfile|updateSettings|\.mutate\(|fetch\(/);
    }
  });
});
