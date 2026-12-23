// The intervals preview (fourcore://dev/intervals) is opened on a development build signed in to a real account, so it
// must draw made-up state only and leave nothing behind (the shared brief's rule for previews). This walks everything
// the preview imports, file by file through the app's own source, and fails if any of it can reach the account, the
// query cache, the phone's storage, a setting write or navigation. The one shared module that both reads and writes is
// lib/prefs.ts: the walk allows it only through its read functions (usePrefs, currentPrefs, use... hooks).
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const SRC = join(import.meta.dir, "..", "src");
const ENTRY = join(SRC, "app/dev/intervals.tsx");

/** Packages and app modules that reach data, the cache, storage or auth. */
const DATA = [/^@tanstack\//, /^@4core\/api/, /^@supabase\//, /async-storage/, /secure-store/, /^expo-file-system/, /^expo-sqlite/];
const DATA_FILES = [/^data\//, /^lib\/(supabase|query|query-client|history-refresh|auth|storage|secure-storage)\b/];
/** Calls that write or move: never in anything the preview reaches. */
const WRITES = [
  "setQueryData", "removeQueries", "invalidateQueries", "resetQueries", "refetchQueries", "cancelQueries", "useQueryClient", "QueryClient", "useMutation",
  "setPrefs", "AsyncStorage", "SecureStore", "router.push", "router.replace", "router.navigate", "router.back", "router.dismiss", "Linking.openURL",
];
/** lib/prefs.ts is reached only for reading. */
const PREFS = "lib/prefs.ts";
const PREFS_READS = /^(usePrefs|currentPrefs|use[A-Z]\w*|type \w+)$/;

const specs = (source: string) => [...source.matchAll(/(?:import|export)\s[^;]*?from\s+"([^"]+)"|import\s*\(\s*"([^"]+)"\s*\)/g)].map((m) => m[1] ?? m[2]!);

function fileFor(spec: string, from: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(base + ext) && (ext || /\.tsx?$/.test(base))) return base + ext;
  return null;
}

function walk() {
  const seen = new Map<string, string>();
  const packages = new Set<string>();
  const prefsImports: string[] = [];
  const visit = (file: string) => {
    const rel = relative(SRC, file);
    if (seen.has(rel)) return;
    const source = readFileSync(file, "utf8");
    seen.set(rel, source);
    for (const spec of specs(source)) {
      const next = fileFor(spec, file);
      if (!next) {
        packages.add(spec);
        continue;
      }
      if (relative(SRC, next) === PREFS) {
        const names = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*"${spec.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}"`).exec(source)?.[1] ?? "*";
        prefsImports.push(...names.split(",").map((n) => n.trim()).filter(Boolean).map((n) => `${rel}: ${n}`));
        continue;
      }
      visit(next);
    }
  };
  visit(ENTRY);
  return { seen, packages, prefsImports };
}

describe("the intervals preview leaves nothing behind", () => {
  const { seen, packages, prefsImports } = walk();

  test("it reaches the parts it draws (the walk is real)", () => {
    for (const f of ["app/dev/intervals.tsx", "components/intervals/IntervalsSetup.tsx", "components/intervals/IntervalsLive.tsx", "components/intervals/IntervalsFinish.tsx", "components/intervals/IntervalsCountdown.tsx", "components/intervals/ZonesCard.tsx", "lib/haptics.ts", "ui/index.ts"]) expect([...seen.keys()]).toContain(f);
  });

  test("no package that reaches data, the cache or storage", () => {
    for (const p of packages) for (const bad of DATA) expect(`${p} ${bad.test(p)}`).toBe(`${p} false`);
  });

  test("no app module that reads or writes the account", () => {
    for (const f of seen.keys()) for (const bad of DATA_FILES) expect(`${f} ${bad.test(f)}`).toBe(`${f} false`);
  });

  test("nothing it reaches writes, clears the cache or navigates", () => {
    for (const [f, source] of seen) {
      const code = source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "");
      for (const word of WRITES) expect(`${f}: ${code.includes(word) ? word : "ok"}`).toBe(`${f}: ok`);
    }
  });

  test("settings are only read", () => {
    for (const line of prefsImports) expect(`${line} ${PREFS_READS.test(line.split(": ")[1]!)}`).toBe(`${line} true`);
  });

  test("every button in it does nothing, and it says so", () => {
    const preview = seen.get("app/dev/intervals.tsx")!;
    expect(preview).toContain("const nothing = () => undefined;");
    for (const handler of preview.matchAll(/\bon[A-Z]\w*=\{([^}]+)\}/g)) expect(handler[1]).toBe("nothing");
    expect(preview).toContain('t("intervals:preview.inert")');
  });

  test("it is development only, and registered behind __DEV__", () => {
    expect(seen.get("app/dev/intervals.tsx")).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(readFileSync(join(SRC, "app/_layout.tsx"), "utf8")).toContain('{__DEV__ && <Stack.Screen name="dev/intervals" />}');
  });
});
