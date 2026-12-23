// The Fuel text preview (fourcore://dev/fuel-text) draws made-up values and must leave nothing behind on a signed-in
// development build. This walks everything it imports, file by file, not only the preview itself: no data, cache or
// storage module anywhere in the graph, no writes, and from lib/prefs only the named reads below.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(import.meta.dir, "..", "src");
const ENTRY = join(SRC, "app/dev/fuel-text.tsx");

/** Packages that read or write data, the cache or the phone's storage. */
const BANNED_PACKAGES = [/^@tanstack\//, /^@4core\/api/, /^@supabase\//, /async-storage/, /secure-store/, /^expo-file-system/, /^expo-sqlite/, /mmkv/];
/** App modules under lib/ the preview may reach. Each is walked too, except prefs, which is checked by name. */
const LIB_ALLOWED = new Set(["lib/i18n.ts", "lib/haptics.ts", "lib/motion.ts", "lib/paging.ts", "lib/breadcrumbs.ts", "lib/env.ts", "lib/polyfills.ts"]);
const PREFS = "lib/prefs.ts";
/** The reads lib/prefs offers: the theme, units and haptics read these. Nothing that sets or syncs. */
const PREFS_READS = new Set(["usePrefs", "useUnits", "currentPrefs", "usePrefsReady", "useWeekSetting", "currentWeekSetting", "phoneRegion", "Prefs"]);
/**
 * Writes to the cache, the account or storage, by any route; navigation to a real route; and the network. Going back
 * (router.back()) is allowed: it leaves the preview.
 */
const WRITES = [/setQueryData/, /useQueryClient/, /\bQueryClient\b/, /invalidateQueries/, /refetchQueries/, /resetQueries/, /removeQueries/, /useMutation/, /\bmutate\s*\(/, /\.mutate\b/, /mutateAsync/, /AsyncStorage/, /SecureStore/, /\bsetPrefs\b/, /\bPrefsSync\b/, /\brouter\s*\.\s*(?:push|replace|navigate|dismissTo|setParams)\b/, /\buseRouter\b/, /<Link\b/, /\bLinking\s*\.\s*openURL\b/, /\bfetch\s*\(/, /\bXMLHttpRequest\b/, /\bWebSocket\b/];

/** Every module a source names: import and export from, side-effect imports, import() and require(), any quotes. */
export function specifiers(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/\b(?:from|import)\s*\(?\s*(["'`])([^"'`\n]+)\1/g)) out.push(m[2]!);
  for (const m of source.matchAll(/\brequire\s*\(\s*(["'`])([^"'`\n]+)\1/g)) out.push(m[2]!);
  return out;
}

const resolve = (from: string, spec: string): string | null => {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(from, "..", spec) : null;
  if (!base) return null;
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts", ""]) if (/\.tsx?$/.test(base + ext) && existsSync(base + ext)) return base + ext;
  return null;
};

/** The problems with how one source uses lib/prefs: only named reads, no namespace, default, require or export *. */
export function prefsProblems(file: string, source: string): string[] {
  const problems: string[] = [];
  const isPrefs = (spec: string) => resolve(file, spec) === join(SRC, PREFS);
  for (const m of source.matchAll(/\b(import|export)\s+([^;]*?)\s*from\s*(["'`])([^"'`\n]+)\3/g)) {
    if (!isPrefs(m[4]!)) continue;
    const clause = m[2]!.replace(/^type\s+/, "");
    const named = clause.match(/^\{([^}]*)\}$/s);
    if (!named) {
      problems.push(`${m[1]} ${clause} from lib/prefs (only named reads)`);
      continue;
    }
    for (const part of named[1]!.split(",").map((p) => p.trim()).filter(Boolean)) {
      const name = part.replace(/^type\s+/, "").split(/\s+as\s+/)[0]!.trim();
      if (!PREFS_READS.has(name)) problems.push(`${name} from lib/prefs`);
    }
  }
  for (const m of source.matchAll(/\b(?:import\s*\(|require\s*\()\s*(["'`])([^"'`\n]+)\1/g)) if (isPrefs(m[2]!)) problems.push(`import() or require() of lib/prefs`);
  for (const m of source.matchAll(/\bimport\s*(["'`])([^"'`\n]+)\1/g)) if (isPrefs(m[2]!)) problems.push(`side-effect import of lib/prefs`);
  return problems;
}

/** Walks the preview's imports and lists every problem. `override` swaps a file's text, to prove the test bites. */
export function previewProblems(override: Record<string, string> = {}): { files: string[]; problems: string[] } {
  const read = (f: string) => override[relative(SRC, f)] ?? readFileSync(f, "utf8");
  const seen = new Set<string>();
  const problems: string[] = [];
  const queue = [ENTRY];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const rel = relative(SRC, file);
    const source = read(file);
    for (const w of WRITES) if (w.test(source)) problems.push(`${rel}: ${w.source}`);
    problems.push(...prefsProblems(file, source).map((p) => `${rel}: ${p}`));
    for (const spec of specifiers(source)) {
      if (BANNED_PACKAGES.some((b) => b.test(spec))) problems.push(`${rel}: imports ${spec}`);
      const target = resolve(file, spec);
      if (!target) {
        if (spec.startsWith("@/") || spec.startsWith(".")) problems.push(`${rel}: cannot follow ${spec}`);
        continue;
      }
      const t = relative(SRC, target);
      if (t === PREFS) continue;
      if (t.startsWith("data/")) problems.push(`${rel}: imports ${t}`);
      else if (t.startsWith("lib/") && !LIB_ALLOWED.has(t)) problems.push(`${rel}: imports ${t}`);
      else queue.push(target);
    }
  }
  return { files: [...seen].map((f) => relative(SRC, f)).sort(), problems };
}

describe("the Fuel text preview leaves nothing behind", () => {
  test("nothing it imports, at any depth, reads or writes data, the cache or storage", () => {
    const { files, problems } = previewProblems();
    expect(problems).toEqual([]);
    // It does walk what it draws.
    for (const f of ["components/fuel/DraftEditor.tsx", "components/fuel/SheetScreen.tsx", "lib/haptics.ts", "ui/Toast.tsx", "ui/theme.ts"]) expect(files).toContain(f);
  });

  test("it is development only", () => {
    expect(readFileSync(ENTRY, "utf8")).toContain('if (!__DEV__) return <Redirect href="/" />;');
  });

  test("it catches a cache write added to a file the preview draws (DraftEditor)", () => {
    const file = "components/fuel/DraftEditor.tsx";
    const source = readFileSync(join(SRC, file), "utf8");
    const changed = source.replace("export function DraftEditor", 'import { useQueryClient } from "@tanstack/react-query";\nexport function DraftEditor') + "\nconst x = () => useQueryClient().setQueryData([\"food\"], []);\n";
    const { problems } = previewProblems({ [file]: changed });
    expect(problems.some((p) => p.includes("setQueryData"))).toBe(true);
    expect(problems.some((p) => p.includes("@tanstack/react-query"))).toBe(true);
  });

  test("it catches the ways such a test has been beaten", () => {
    const file = "components/fuel/DraftEditor.tsx";
    const source = readFileSync(join(SRC, file), "utf8");
    const tries: Record<string, string> = {
      "single quotes": "import { getSettings } from '@4core/api';",
      require: 'const api = require("@4core/api");',
      "dynamic import": 'void import("@/data/fuel");',
      "export *": 'export * from "@/lib/prefs";',
      "export * from data": "export * from '@/data/queries';",
      "renamed write": 'import { setPrefs as keep } from "@/lib/prefs";',
      "renamed write, single quotes": "import { currentPrefs, setPrefs as x } from '@/lib/prefs';",
      namespace: 'import * as P from "@/lib/prefs";',
      "default import": 'import prefs from "@/lib/prefs";',
      "relative path": 'import { PrefsSync } from "../../lib/prefs";',
      mutateAsync: "const go = (m: { mutateAsync: () => void }) => m.mutateAsync();",
      "storage module": 'import { save } from "@/lib/secure-storage";',
      "auth module": 'import { useAuth } from "@/lib/auth";',
      "router.push": 'const go = () => router.push("/log/water");',
      "router.replace": "const go = () => router.replace('/log/water');",
      "router.navigate": 'const go = () => router.navigate("/log/water");',
      useRouter: "const nav = () => useRouter();",
      "<Link": 'const L = () => <Link href="/log/water">Water</Link>;',
      "Linking.openURL": 'const open = () => Linking.openURL("fourcore://log/water");',
      "raw fetch": 'const post = () => fetch("https://example.invalid/rest/v1/water_logs", { method: "POST" });',
    };
    for (const [name, line] of Object.entries(tries)) {
      const { problems } = previewProblems({ [file]: `${line}\n${source}` });
      expect(`${name}: ${problems.length > 0}`).toBe(`${name}: true`);
    }
    // Going back leaves the preview, and is allowed.
    expect(previewProblems({ [file]: `const back = () => router.back();\n${source}` }).problems).toEqual([]);
    // A named read from prefs is allowed.
    expect(previewProblems({ [file]: `import { currentPrefs as read } from "@/lib/prefs";\n${source}` }).problems).toEqual([]);
  });
});
