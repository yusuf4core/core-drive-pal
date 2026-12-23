// The under-18 preview (fourcore://dev/under-18) draws made-up state and must not be able to write anything: no query
// client, no mutation, no settings, no storage on the phone, no Supabase. This walks every file the preview reaches
// through its imports (either kind of quote, `import()`, `require()` and `export ... from`), not only the preview itself,
// and fails if any of them can. The guard is tested too: the mutants at the end must each be caught.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const APP = join(import.meta.dir, "..");
const SRC = join(APP, "src");
const PREVIEW = join(SRC, "app/dev/under-18.tsx");

/** Packages that read or write data, the cache or the phone’s storage. */
const BAD_PACKAGES = [/^@tanstack\//, /^@supabase\//, /^@4core\/api/, /async-storage/, /secure-store/, /^expo-file-system/, /^expo-sqlite/];
/** Calls or names that write, anywhere in a file reached. */
const BAD_CODE = [/setQueryData/, /useQueryClient/, /QueryClient/, /invalidateQueries/, /removeQueries/, /resetQueries/, /refetchQueries/, /useMutation/, /\.mutate\(/, /mutateAsync/, /\bsetPrefs\b/, /PrefsSync/, /AsyncStorage/, /SecureStore/, /supabase/i, /\bdb\b\./, /router\.(replace|push|navigate)/];
/**
 * Read-only boundaries: the walk does not go inside these. Only the names listed may be imported from them, by name:
 * the units and settings to read, and the words. `lib/prefs` also holds setPrefs and PrefsSync, which are refused.
 */
const READ_ONLY: Record<string, readonly string[]> = { "lib/prefs": ["usePrefs", "useUnits", "currentPrefs"], "lib/i18n": ["t"] };

const code = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");

/** Every module a file names: import and export ... from, side-effect imports, import() and require(), either quote. */
function specifiers(source: string): Array<{ spec: string; statement: string }> {
  const out: Array<{ spec: string; statement: string }> = [];
  for (const m of source.matchAll(/\b(?:import|export)\b([^;"'`]*?)\bfrom\s*(["'])([^"']+)\2/g)) out.push({ spec: m[3]!, statement: m[0] });
  for (const m of source.matchAll(/\bimport\s*(["'])([^"']+)\1/g)) out.push({ spec: m[2]!, statement: m[0] });
  for (const m of source.matchAll(/\b(?:import|require)\s*\(\s*(["'])([^"']+)\1\s*\)/g)) out.push({ spec: m[2]!, statement: m[0] });
  return out;
}

/** The names a statement takes from a read-only module (the name exported, before any `as`), or null when it takes more than names (a default, `*`, `import()`). */
function namedImports(statement: string): string[] | null {
  const m = statement.match(/^import\s*(?:type\s+)?\{([^}]*)\}\s*from/);
  if (!m) return null;
  return m[1]!.split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/^type\s+/, "").split(/\s+as\s+/)[0]!);
}

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const p of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(p) && /\.tsx?$/.test(p)) return p;
  throw new Error(`Cannot resolve ${spec} from ${relative(APP, from)}`);
}

/** Walks the preview and lists every way it could write. `swap` replaces a file’s source (the mutants below). */
function problems(swap: Record<string, string> = {}): { files: string[]; found: string[] } {
  const read = (file: string) => code(swap[relative(SRC, file)] ?? readFileSync(file, "utf8"));
  const seen = new Set<string>();
  const found: string[] = [];
  const todo = [PREVIEW];
  while (todo.length) {
    const file = todo.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const name = relative(SRC, file);
    const source = read(file);
    for (const bad of BAD_CODE) if (bad.test(source)) found.push(`${name}: ${bad}`);
    for (const { spec, statement } of specifiers(source)) {
      const local = resolve(file, spec);
      if (!local) {
        for (const bad of BAD_PACKAGES) if (bad.test(spec)) found.push(`${name}: imports ${spec}`);
        continue;
      }
      const key = relative(SRC, local).replace(/\.tsx?$/, "").replace(/\/index$/, "");
      const allowed = READ_ONLY[key];
      if (allowed) {
        const names = namedImports(statement);
        if (!names) found.push(`${name}: ${statement} (only named imports from ${key})`);
        else for (const n of names) if (!allowed.includes(n)) found.push(`${name}: imports ${n} from ${key}`);
        continue;
      }
      todo.push(local);
    }
  }
  return { files: [...seen], found };
}

describe("the under-18 preview cannot write", () => {
  const { files, found } = problems();

  test("it reaches the parts the real screens draw", () => {
    const names = files.map((f) => relative(SRC, f));
    for (const part of ["components/progress/BestLiftsSheet.tsx", "components/progress/BestLiftsForm.tsx", "components/HowSheetView.tsx", "components/PlanAnswerGoals.tsx"]) expect(names).toContain(part);
  });

  test("nothing it reaches can write", () => {
    expect(found).toEqual([]);
  });

  test("it is development only", () => {
    expect(readFileSync(PREVIEW, "utf8")).toContain('if (!__DEV__) return <Redirect href="/" />;');
  });
});

describe("the guard catches what review tried", () => {
  const target = "components/PlanAnswerGoals.tsx";
  const real = readFileSync(join(SRC, target), "utf8");
  const mutant = (extra: string, call: string) => real.replace('import { ListGroup, ListRow } from "@/ui";', `import { ListGroup, ListRow } from "@/ui";\n${extra}`).replace("  const shown =", `  ${call}\n  const shown =`);
  const cases: Record<string, string> = {
    "setPrefs under another name": mutant('import { setPrefs as keepIt } from "@/lib/prefs";', "keepIt({ units: { weight: \"lb\" } });"),
    "a renamed import with no call": mutant('import { setPrefs as keepIt } from "@/lib/prefs";', "void keepIt;"),
    "single quotes and mutateAsync": mutant("import { useSaveKnownLifts } from '@/data/progress';", "const s = useSaveKnownLifts(); void s.mutateAsync([]);"),
    "export * and a namespace import": mutant('export * from "@/data/progress";\nimport * as RQ from "@tanstack/react-query";', "void RQ;"),
    "require()": mutant("const p = require('@/data/progress');", "void p;"),
    "a lazy import()": mutant("", "void import('@/data/progress');"),
    "a whole read-only module": mutant('import * as prefs from "@/lib/prefs";', "void prefs;"),
  };
  for (const [what, source] of Object.entries(cases)) {
    test(what, () => {
      expect(source).not.toBe(real);
      expect(problems({ [target]: source }).found.length).toBeGreaterThan(0);
    });
  }
});
