// The intervals preview (fourcore://dev/intervals) is opened on a development build signed in to a real account, so it
// must draw made-up state only and leave nothing behind (the shared brief's rule for previews). This walks everything
// the preview reaches, file by file through the app's own source (static imports and exports in either quote style,
// require() and dynamic import()), and fails if any of it can reach the account, the query cache, the phone's storage,
// a setting write or navigation.
//
// - lib/prefs.ts both reads and writes, so it may be reached only through named read functions (usePrefs,
//   currentPrefs, use... hooks): no namespace, default, `export *` or require.
// - expo-router may be imported only by the preview itself, and only Stack, useLocalSearchParams, useHeaderHeight (to
//   place its banner) and the Redirect that
//   sends a release build home. Nothing it reaches may import expo-router at all, or use a router, navigation, Link or
//   Linking under any name. The one exception is ui/Screen.tsx's useIsFocused, which only reads whether the screen is
//   in front (main's dev-previews-guard allows it the same way).
//
// The checker is a pure function over a file reader, so the guard itself is tested: the reviewer's mutants are applied
// to an in-memory copy of the preview's files, and each must be caught.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const SRC = join(import.meta.dir, "..", "src");
const ENTRY = "app/dev/intervals.tsx";

/** Packages that reach data, the cache, storage, auth or navigation. */
const DATA_PACKAGES = [/^@tanstack\//, /^@4core\/api/, /^@supabase\//, /async-storage/, /secure-store/, /^expo-file-system/, /^expo-sqlite/, /^@react-navigation\//, /^expo-linking/, /^react-native-mmkv/];
/** App modules that read or write the account. */
const DATA_FILES = [/^data\//, /^lib\/(supabase|query|query-client|history-refresh|auth|storage|secure-storage)\b/];
/** Words that write, clear, mutate or move: never in anything the preview reaches (comments aside). */
const WRITES = [
  "setQueryData", "removeQueries", "invalidateQueries", "resetQueries", "refetchQueries", "cancelQueries", "useQueryClient", "QueryClient", "useMutation",
  "setPrefs", "AsyncStorage", "SecureStore", "router.", "useRouter", "useNavigation", "navigation.", "<Link", "Linking", "openURL",
];
const PREFS = "lib/prefs.ts";
const PREFS_READ = /^(usePrefs|currentPrefs|use[A-Z]\w*)$/;
/** expo-router, by file: only the preview, only these names. */
const ROUTER_ALLOWED: Record<string, Record<string, readonly string[]>> = { [ENTRY]: { "expo-router": ["Redirect", "Stack", "useLocalSearchParams"], "expo-router/react-navigation": ["useHeaderHeight"] }, "ui/Screen.tsx": { "expo-router": ["useIsFocused"] } };

type Reader = (rel: string) => string | null;
const disk: Reader = (rel) => (existsSync(join(SRC, rel)) ? readFileSync(join(SRC, rel), "utf8") : null);

/** Every way a file names another module, with the statement that names it. */
function references(source: string): Array<{ spec: string; clause: string | null; kind: "import" | "export" | "require" | "dynamic" }> {
  const out: Array<{ spec: string; clause: string | null; kind: "import" | "export" | "require" | "dynamic" }> = [];
  for (const m of source.matchAll(/\b(import|export)\s+(type\s+)?([\s\S]*?)\s*\bfrom\s*(["'])([^"'\n]+)\4/g)) out.push({ spec: m[5]!, clause: m[2] ? null : m[3]!.trim(), kind: m[1] as "import" | "export" });
  for (const m of source.matchAll(/\bimport\s*(["'])([^"'\n]+)\1/g)) out.push({ spec: m[2]!, clause: "", kind: "import" });
  for (const m of source.matchAll(/\brequire\s*\(\s*(["'`])([^"'`\n]+)\1\s*\)/g)) out.push({ spec: m[2]!, clause: null, kind: "require" });
  for (const m of source.matchAll(/\bimport\s*\(\s*(["'`])([^"'`\n]+)\1\s*\)/g)) out.push({ spec: m[2]!, clause: null, kind: "dynamic" });
  // A require or import() of anything that is not a plain string cannot be followed, so it is not allowed.
  if (/\brequire\s*\(\s*[^"'`\s)]/.test(source) || /\bimport\s*\(\s*[^"'`\s)]/.test(source)) out.push({ spec: "<computed>", clause: null, kind: "require" });
  return out;
}

/** Named imports in a clause: `{ a, b as c, type D }` gives a and b; null for a namespace, default or `*`. */
function namedImports(clause: string): string[] | null {
  const m = /^\{([\s\S]*)\}$/.exec(clause.trim());
  if (!m) return null;
  return m[1]!.split(",").map((n) => n.trim()).filter(Boolean).filter((n) => !n.startsWith("type ")).map((n) => n.split(/\s+as\s+/)[0]!.trim());
}

function fileFor(spec: string, from: string, read: Reader): string | null {
  const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? relative(SRC, resolve(dirname(join(SRC, from)), spec)) : null;
  if (base === null) return null;
  for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx", ""]) if ((ext || /\.tsx?$/.test(base)) && read(base + ext) !== null) return base + ext;
  return null;
}

/** Everything wrong with the preview, read through `read`. Empty when it is safe. Also returns the files it walked. */
export function previewProblems(read: Reader = disk): { problems: string[]; walked: string[] } {
  const problems: string[] = [];
  const seen = new Set<string>();
  const visit = (rel: string) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const source = read(rel) ?? "";
    for (const bad of DATA_FILES) if (bad.test(rel)) problems.push(`${rel}: reads or writes the account`);
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");
    for (const word of WRITES) if (code.includes(word)) problems.push(`${rel}: ${word}`);
    for (const ref of references(code)) {
      if (ref.spec === "<computed>") {
        problems.push(`${rel}: require or import() of a computed path`);
        continue;
      }
      if (ref.spec === "expo-router" || ref.spec.startsWith("expo-router/")) {
        const allowed = ROUTER_ALLOWED[rel]?.[ref.spec] ?? [];
        const names = ref.kind === "import" && ref.clause !== null ? namedImports(ref.clause) : null;
        if (!names) problems.push(`${rel}: ${ref.kind} of ${ref.spec}`);
        else for (const n of names) if (!allowed.includes(n)) problems.push(`${rel}: expo-router ${n}`);
        continue;
      }
      const next = fileFor(ref.spec, rel, read);
      if (!next) {
        for (const bad of DATA_PACKAGES) if (bad.test(ref.spec)) problems.push(`${rel}: package ${ref.spec}`);
        continue;
      }
      if (next === PREFS) {
        const names = ref.kind === "import" && ref.clause !== null ? namedImports(ref.clause) : null;
        if (!names) problems.push(`${rel}: ${ref.kind} of prefs that is not named reads`);
        else for (const n of names) if (!PREFS_READ.test(n)) problems.push(`${rel}: prefs ${n}`);
        continue;
      }
      visit(next);
    }
  };
  visit(ENTRY);
  return { problems, walked: [...seen] };
}

/** The preview's files with one changed, in memory. */
const withChange = (file: string, change: (source: string) => string): Reader => (rel) => (rel === file ? change(disk(rel)!) : disk(rel));
const addTo = (file: string, line: string) => withChange(file, (s) => `${line}\n${s}`);
const LIVE = "components/intervals/IntervalsLive.tsx";

describe("the intervals preview leaves nothing behind", () => {
  test("as it is, nothing it reaches can write, clear the cache or navigate", () => {
    expect(previewProblems().problems).toEqual([]);
  });

  test("the walk is real: it reaches the parts it draws", () => {
    const walked = previewProblems().walked;
    for (const f of [ENTRY, "components/intervals/IntervalsSetup.tsx", LIVE, "components/intervals/IntervalsFinish.tsx", "components/intervals/IntervalsCountdown.tsx", "components/intervals/ZonesCard.tsx", "lib/haptics.ts", "lib/motion.ts", "ui/index.ts", "ui/theme.ts"]) expect(walked).toContain(f);
    expect(walked.length).toBeGreaterThan(30);
  });

  // The code review's twelve mutants (the four it got past, and the eight caught), and a few more of the same kind.
  // Each is put into a file the preview draws, in memory, and must be caught.
  const mutants: Array<[string, Reader]> = [
    ["a data hook in single quotes", addTo(LIVE, "import { useFinishWorkout } from '@/data/train';")],
    ["require of a data hook", addTo(LIVE, 'const { useFinishWorkout } = require("@/data/train");')],
    ["useRouter, then push under another name", addTo(LIVE, 'import { useRouter } from "expo-router";\nconst r = useRouter(); r.push("/log/session");')],
    ["a Link", addTo(LIVE, 'import { Link } from "expo-router";\nconst L = () => <Link href="/log/session">x</Link>;')],
    ["setPrefs renamed", addTo(LIVE, 'import { setPrefs as sp } from "@/lib/prefs";')],
    ["setPrefs renamed, single quotes", addTo(LIVE, "import { setPrefs as sp } from '@/lib/prefs';")],
    ["a multi-line prefs import", addTo(LIVE, 'import {\n  usePrefs,\n  setPrefs as save,\n} from "@/lib/prefs";')],
    ["export * from prefs", addTo(LIVE, 'export * from "@/lib/prefs";')],
    ["a namespace import of prefs", addTo(LIVE, 'import * as P from "@/lib/prefs";')],
    ["a data hook that saves", addTo(LIVE, 'import { useTrainActions } from "@/data/train";\nconst f = () => useTrainActions().finish;')],
    ["setCelebrationSound", addTo(LIVE, 'import { setCelebrationSound } from "@/lib/celebration-sound";')],
    ["setRunCues", addTo(LIVE, 'import { setRunCues } from "@/lib/run-cues";')],
    ["a dynamic import of a data module", addTo(LIVE, 'const m = () => import("@/data/train");')],
    ["a require of a computed path", addTo(LIVE, 'const m = (p: string) => require(p);')],
    ["useNavigation", addTo(LIVE, 'const nav = useNavigation(); nav.goBack();')],
    ["Linking", addTo(LIVE, 'import { Linking } from "react-native";\nLinking.openURL("fourcore://log");')],
    ["the query client package", addTo(LIVE, "import { useQueryClient as q } from '@tanstack/react-query';")],
    ["a namespace import of expo-router", addTo(LIVE, 'import * as R from "expo-router";')],
    ["expo-router in the preview beyond its allow-list", addTo(ENTRY, 'import { router as go } from "expo-router";')],
    ["useHeaderHeight in a drawn part", addTo(LIVE, 'import { useHeaderHeight } from "expo-router/react-navigation";')],
    ["useNavigation from react-navigation in the preview", addTo(ENTRY, 'import { useNavigation } from "expo-router/react-navigation";')],
    ["Redirect in a drawn part", addTo(LIVE, 'import { Redirect } from "expo-router";')],
    ["AsyncStorage through a new module path", addTo(LIVE, "import Store from '@react-native-async-storage/async-storage';")],
  ];
  for (const [name, reader] of mutants)
    test(`catches ${name}`, () => {
      expect(previewProblems(reader).problems.length).toBeGreaterThan(0);
    });

  test("every button in it does nothing, and it says so", () => {
    const preview = disk(ENTRY)!;
    expect(preview).toContain("const nothing = () => undefined;");
    for (const handler of preview.matchAll(/\bon[A-Z]\w*=\{([^}]+)\}/g)) expect(handler[1]).toBe("nothing");
    expect(preview).toContain('t("intervals:preview.inert")');
  });

  test("it is development only: the one Redirect sends a release build home, and the route is registered behind __DEV__", () => {
    const preview = disk(ENTRY)!;
    expect(preview).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(preview.match(/<Redirect\b/g)).toHaveLength(1);
    expect(readFileSync(join(SRC, "app/_layout.tsx"), "utf8")).toContain('{__DEV__ && <Stack.Screen name="dev/intervals" />}');
  });
});
