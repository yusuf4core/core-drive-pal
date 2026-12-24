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
/** What lib/prefs.ts exports that only reads the phone's preferences. */
const PREFS_READERS = ["currentPrefs", "currentWeekSetting", "phoneRegion", "useAccountColumns", "usePrefs", "usePrefsReady", "useUnits", "useWeekSetting"];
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

const IDEAS_LINE = "  const ideas = useMemo(() => (response && mealIdeasShown(response) && profile ? mealIdeas(response, userProfileFromRow(profile).diet) : null), [response, profile]);";
const EMPTY_LINE = '{ideas.empty ? <Text tone="muted">{ideas.empty}</Text> : null}';

/** Log food: ideas only where core's mealIdeasShown says so, and the no-ideas line only behind its own guard. */
export function logFoodIdeasProblems(food: string): string[] {
  const problems: string[] = [];
  const lines = food.split("\n");
  if (lines.filter((l) => l.includes("const ideas =")).length !== 1 || !lines.includes(IDEAS_LINE)) problems.push("ideas line");
  if (food.split(EMPTY_LINE).length - 1 !== 1) problems.push("no-ideas guard");
  // ideas.empty appears only inside that one guarded line (twice: the test and the text).
  if (food.split("ideas.empty").length - 1 !== 2) problems.push("ideas.empty elsewhere");
  return problems;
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

  test("Log food's ideas are for the same members as on main, and the no-ideas line shows only when nothing fits", async () => {
    const src = read("app/log/food.tsx");
    expect(logFoodIdeasProblems(src)).toEqual([]);
    // The rule itself, run from core: “Not sure” and no answer see no ideas, as main's `response !== "not-sure"`.
    const { mealIdeasShown } = await import("@4core/core/diet");
    expect([mealIdeasShown("not-sure"), mealIdeasShown(null), mealIdeasShown(undefined), mealIdeasShown("hard-gain"), mealIdeasShown("easy-gain")]).toEqual([false, false, false, true, true]);
    // Each check fails under the change it is there to catch.
    const mutants: Array<[name: string, text: string]> = [
      ["ideas for everyone (M14)", src.replace("response && mealIdeasShown(response) && profile", "response && true && profile")],
      ["ideas without the rule", src.replace("response && mealIdeasShown(response) && profile", "response && profile")],
      ["no-ideas line unguarded (M21)", src.replace('{ideas.empty ? <Text tone="muted">{ideas.empty}</Text> : null}', '<Text tone="muted">{ideas.empty}</Text>')],
      ["no-ideas line twice", src.replace('{ideas.empty ? <Text tone="muted">{ideas.empty}</Text> : null}', '{ideas.empty ? <Text tone="muted">{ideas.empty}</Text> : null}\n          <Text>{ideas.empty}</Text>')],
    ];
    for (const [name, mutant] of mutants) {
      expect(mutant).not.toBe(src);
      expect(`${name}: ${logFoodIdeasProblems(mutant).length > 0}`).toBe(`${name}: true`);
    }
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

describe("the account's picker", () => {
  test("reads the account back after each save, never writes a save's reply into the cache", () => {
    // A save from a picker the member has left can land after a newer one; the screen shows what the account holds.
    const src = read("app/settings/diet.tsx");
    const save = src.slice(src.indexOf("export function AccountDietPicker"));
    expect(save).not.toContain("setQueryData");
    expect(save).toContain("await client.invalidateQueries({ queryKey: key });");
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

  test("no file it reaches, other than lib/prefs.ts itself, can get at a preferences writer", () => {
    // lib/prefs.ts writes the phone's preferences (setPrefs) and PrefsSync sends them to the account. Every file the
    // preview reaches may take only the readers from it, by name, in a plain import: no helper calling setPrefs, no
    // re-export under another name, no namespace or dynamic import.
    const PREFS = resolve(SRC, "lib/prefs.ts");
    const STATEMENT = /(?:^|[\s;])(import|export)\s+(?:type\s+)?([^;"']*?)\s+from\s+["']([^"']+)["']/g;
    const bad: string[] = [];
    const readers: string[] = [];
    for (const f of files) {
      if (f === PREFS || f.startsWith("unresolved:") || f.endsWith(".json")) continue;
      const src = readFileSync(f, "utf8");
      const name = f.slice(SRC.length + 1);
      if (/\bsetPrefs\b|\bPrefsSync\b/.test(src)) bad.push(`${name}: names a writer`);
      const toPrefs = (spec: string) => { const r = resolveImport(spec, f); return "file" in r && r.file === PREFS; };
      const refs = [...src.matchAll(IMPORT)].filter((m) => toPrefs((m[1] ?? m[2] ?? m[3])!)).length;
      const named = [...src.matchAll(STATEMENT)].filter((m) => toPrefs(m[3]!));
      if (named.length !== refs) bad.push(`${name}: reaches prefs other than by a named import`);
      if (refs > 0) readers.push(name);
      for (const m of named) {
        const clause = m[2]!.trim();
        if (m[1] === "export" || !/^\{[^}]*\}$/.test(clause)) { bad.push(`${name}: ${m[1]} ${clause}`); continue; }
        for (const part of clause.slice(1, -1).split(",").map((p) => p.trim().replace(/^type\s+/, "")).filter(Boolean)) {
          const imported = part.split(/\s+as\s+/)[0]!;
          if (!PREFS_READERS.includes(imported)) bad.push(`${name}: ${imported}`);
        }
      }
    }
    expect(bad).toEqual([]);
    // Not a check of nothing: haptics and the theme are among the files that read them.
    expect(readers).toEqual(expect.arrayContaining(["lib/haptics.ts", "ui/theme.ts"]));
    // The readers really are lib/prefs.ts's readers: a new export there must be sorted into readers or writers.
    const exported = [...readFileSync(PREFS, "utf8").matchAll(/^export (?:const|function|type) (\w+)/gm)].map((m) => m[1]!).sort();
    expect(exported).toEqual([...PREFS_READERS, "PrefsSync", "setPrefs"].sort());
  });

  test("the only storage it reaches is the phone's own settings, and the preview never calls a writer", () => {
    // The theme and text size read the phone's saved preferences, so AsyncStorage is in reach through @/ui. That is
    // the phone, not an account; the preview and the picker never call setPrefs or any storage themselves.
    for (const path of ["app/dev/diet.tsx", "components/diet/DietPicker.tsx", "components/diet/DietIdeasLink.tsx"]) {
      expect(read(path)).not.toMatch(/setPrefs|AsyncStorage|SecureStore|updateProfile|updateSettings|\.mutate\(|fetch\(/);
    }
  });
});
