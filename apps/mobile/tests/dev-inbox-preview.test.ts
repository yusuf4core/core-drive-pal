// The notifications inbox preview (fourcore://dev/inbox) is opened on a signed-in development build, so it must draw
// made-up state only and leave nothing behind: no query client, no api, no storage, no cache writes, no navigation.
// This walks everything the preview imports (through @/ and relative paths) and fails if any of it can reach data,
// the cache, the phone's storage or a real route. The design system (src/ui) and the words (lib/i18n) are drawn as
// every screen draws them: the theme reads the member's appearance settings and writes nothing.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const src = join(import.meta.dir, "..", "src");

/** Read as every screen reads them, never walked into: the design system, words, motion and the theme's settings. */
const DESIGN = [/^ui\//, /^lib\/i18n\.ts$/, /^lib\/motion\.ts$/, /^lib\/prefs\.ts$/];

/** Anything that reads or writes data, the cache or the phone's storage. */
const DATA = [/^@tanstack\//, /^@4core\/api/, /^@\/data\//, /^@\/lib\/(supabase|query|auth|storage|inbox-|push|monitoring|analytics)/, /async-storage/, /secure-store/, /^expo-file-system/, /^expo-notifications/];
const WRITES = ["setQueryData", "removeQueries", "invalidateQueries", "refetchQueries", "resetQueries", "useQueryClient", "QueryClient", "useQuery", "useMutation", "setPrefs", "AsyncStorage", "SecureStore", "router.", "useRouter", "<Link"];

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(src, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const f of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(f) && f.match(/\.tsx?$/)) return f;
  return null;
}

/** Every local file the preview reaches, with its imports. */
function walk(entry: string): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  const todo = [entry];
  while (todo.length) {
    const file = todo.pop()!;
    if (seen.has(file)) continue;
    const source = readFileSync(file, "utf8");
    const specs = [...source.matchAll(/(?:from|import)\s+"([^"]+)"/g)].map((m) => m[1]!);
    seen.set(file, specs);
    for (const spec of specs) {
      const next = resolve(file, spec);
      if (next && !DESIGN.some((d) => d.test(relative(src, next)))) todo.push(next);
    }
  }
  return seen;
}

describe("the inbox preview leaves nothing behind", () => {
  const reached = walk(join(src, "app", "dev", "inbox.tsx"));

  test("it reaches only drawing code", () => {
    const files = [...reached.keys()].map((f) => relative(src, f)).sort();
    expect(files).toContain("components/inbox/HeaderDrawing.tsx");
    expect(files).toContain("components/inbox/InboxList.tsx");
    // The real header, its data and its taps are never reached.
    for (const real of ["components/inbox/TodayHeader.tsx", "components/TabStack.tsx", "components/AvatarButton.tsx", "components/CoachButton.tsx", "data/inbox.ts"]) {
      expect(files).not.toContain(real);
    }
  });

  for (const [file, specs] of walk(join(src, "app", "dev", "inbox.tsx"))) {
    const name = relative(src, file);
    test(`${name} imports no data, cache, storage or push code, and writes or navigates nothing`, () => {
      for (const spec of specs) for (const bad of DATA) expect(`${spec} ${bad.test(spec)}`).toBe(`${spec} false`);
      const source = readFileSync(file, "utf8").replace(/^\s*(\/\/|\*).*$/gm, "");
      for (const word of WRITES) expect(`${name}: ${word} ${source.includes(word)}`).toBe(`${name}: ${word} false`);
    });
  }

  test("it is development only, and registered behind __DEV__", () => {
    expect(readFileSync(join(src, "app", "dev", "inbox.tsx"), "utf8")).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(readFileSync(join(src, "app", "_layout.tsx"), "utf8")).toContain('{__DEV__ && <Stack.Screen name="dev/inbox" />}');
  });
});
