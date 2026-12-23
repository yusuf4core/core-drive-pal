// The under-18 preview (fourcore://dev/under-18) draws made-up state and must not be able to write anything: no query
// client, no mutation, no settings, no storage on the phone, no Supabase. This walks every file the preview reaches
// through its imports, not only the preview itself, and fails if any of them can.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const APP = join(import.meta.dir, "..");
const SRC = join(APP, "src");
const PREVIEW = join(SRC, "app/dev/under-18.tsx");

/** Packages that read or write data, the cache or the phone’s storage. */
const BAD_PACKAGES = [/^@tanstack\//, /^@supabase\//, /^@4core\/api/, /async-storage/, /secure-store/, /^expo-file-system/, /^expo-sqlite/];
/** Calls or names that write. */
const BAD_CODE = [/setQueryData/, /useQueryClient/, /QueryClient/, /invalidateQueries/, /removeQueries/, /resetQueries/, /refetchQueries/, /useMutation/, /\.mutate\(/, /setPrefs\(/, /AsyncStorage/, /SecureStore/, /supabase/i, /\bdb\b\./, /router\.replace/];
/**
 * Read-only boundaries: the walk does not go inside these, and instead checks that nothing reached calls what they
 * offer for writing. `@/lib/prefs` gives the units and Reduce Motion to read (setPrefs is its only writer, refused
 * above); `@/lib/i18n` gives the words.
 */
const READ_ONLY = new Set(["lib/prefs", "lib/i18n"]);

const code = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
const specifiers = (source: string) => [...source.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map((m) => m[1]!);

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const p of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(p) && p.match(/\.tsx?$/)) return p;
  throw new Error(`Cannot resolve ${spec} from ${relative(APP, from)}`);
}

function walk(): { files: string[]; packages: Set<string> } {
  const seen = new Set<string>();
  const packages = new Set<string>();
  const todo = [PREVIEW];
  while (todo.length) {
    const file = todo.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of specifiers(code(readFileSync(file, "utf8")))) {
      const local = resolve(file, spec);
      if (!local) {
        packages.add(spec);
        continue;
      }
      const key = relative(SRC, local).replace(/\.tsx?$/, "").replace(/\/index$/, "");
      if (READ_ONLY.has(key)) continue;
      todo.push(local);
    }
  }
  return { files: [...seen], packages };
}

describe("the under-18 preview cannot write", () => {
  const { files, packages } = walk();

  test("it reaches the parts the real screens draw", () => {
    const names = files.map((f) => relative(SRC, f));
    for (const part of ["components/progress/BestLiftsSheet.tsx", "components/progress/BestLiftsForm.tsx", "components/HowSheetView.tsx", "components/PlanAnswerGoals.tsx"]) expect(names).toContain(part);
  });

  test("no file it reaches imports a package that reads or writes data", () => {
    for (const p of packages) for (const bad of BAD_PACKAGES) expect(`${p} ${bad.test(p)}`).toBe(`${p} false`);
  });

  test("no file it reaches calls anything that writes", () => {
    for (const file of files) {
      const source = code(readFileSync(file, "utf8"));
      for (const bad of BAD_CODE) expect(`${relative(SRC, file)} ${bad}: ${bad.test(source)}`).toBe(`${relative(SRC, file)} ${bad}: false`);
    }
  });

  test("it is development only", () => {
    expect(readFileSync(PREVIEW, "utf8")).toContain('if (!__DEV__) return <Redirect href="/" />;');
  });
});
