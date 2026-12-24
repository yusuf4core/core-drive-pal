// One guard for every development preview. Each route under src/app/dev is found by listing the folder, so a new
// preview is covered the day it is added, and each is walked by checkPreview (tests/helpers/preview-guard.ts): nothing
// it reaches may write to the account, the query cache or the phone, reach the network, link out or open a real screen.
//
// A route that is not clean is either a developer tool (meant to change a setting) or a known preview still to be
// rebuilt. Each is listed below with its problems pinned exactly: it cannot get worse unnoticed, and once it is fixed
// the entry fails as stale until it is taken off the list.
//
// The guard itself is tested: the mutants at the end are applied to a small made-up preview tree in memory, and each
// must be caught; the allowed patterns next to them must not be.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkPreview, hasReleaseGuard, type Reader } from "./helpers/preview-guard";

const ROOT = join(import.meta.dir, "..", "..", "..");
const DEV = "apps/mobile/src/app/dev";

const disk: Reader = (path) => {
  try {
    const full = join(ROOT, path);
    return statSync(full).isFile() ? readFileSync(full, "utf8") : null;
  } catch {
    return null;
  }
};

const ROUTES = readdirSync(join(ROOT, DEV)).filter((f) => f.endsWith(".tsx")).sort();

/**
 * How a known route can do harm, read from its own call path (the guard itself is file-level):
 * - "writes on open": it writes the moment it is opened.
 * - "writes only if a button is tapped": a button it draws reaches a real write, a real screen or another app.
 * - "shares a file with code that writes": a file it imports holds a write, but the preview's own path cannot reach it.
 */
type Group = "writes on open" | "writes only if a button is tapped" | "shares a file with code that writes";
type Exception = { kind: "tool"; why: string; problems: string[] } | { kind: "known"; group: Group; why: string; problems: string[] };

/** Routes that are not clean, with exactly what they reach. Keep this as short as the truth allows. */
const EXCEPTIONS: Record<string, Exception> = {
  "language.tsx": {
    kind: "tool",
    why: "Language tools, opened from Profile > Developer: it is meant to turn the pseudo-language and right to left on and pick the language.",
    problems: [
      "app/dev/language.tsx: setForceRtl from lib/language.tsx (not a read)",
      "app/dev/language.tsx: setPseudoLanguage from lib/language.tsx (not a read)",
      "components/LanguageList.tsx: setPrefs (a setting write)",
      "components/LanguageList.tsx: setPrefs from lib/prefs.ts (not a read)",
    ],
  },
  "body.tsx": {
    kind: "known",
    group: "writes on open",
    why: "Its useEffect calls setQueryData on the app's real client (body readings, check-ins, changes, intake, a changed profile, and workouts for view=session), then router.replace opens the real Body screens.",
    problems: [
      "app/dev/body.tsx: imports data/body.ts (the account and the query cache)",
      "app/dev/body.tsx: imports data/queries.ts (the account and the query cache)",
      "app/dev/body.tsx: imports data/train.ts (the account and the query cache)",
      "app/dev/body.tsx: imports lib/auth.tsx (the account, the cache or storage)",
      "app/dev/body.tsx: package @tanstack/react-query (not on the allow list)",
      "app/dev/body.tsx: router (navigation)",
      "app/dev/body.tsx: setQueryData (a cache write)",
      "app/dev/body.tsx: useQueryClient (the app's query client)",
    ],
  },
  "metrics.tsx": {
    kind: "known",
    group: "writes on open",
    why: "Its useEffect cancels the real metrics and connections reads, calls setQueryData on the app's real client (health days, connected apps), then router.replace opens /metrics and, with &area=, router.push opens /metrics/[area].",
    problems: [
      "app/dev/metrics.tsx: cancelQueries (a cache write)",
      "app/dev/metrics.tsx: imports data/connections.ts (the account and the query cache)",
      "app/dev/metrics.tsx: imports data/metrics.ts (the account and the query cache)",
      "app/dev/metrics.tsx: imports data/queries.ts (the account and the query cache)",
      "app/dev/metrics.tsx: imports lib/auth.tsx (the account, the cache or storage)",
      "app/dev/metrics.tsx: package @tanstack/react-query (not on the allow list)",
      "app/dev/metrics.tsx: router (navigation)",
      "app/dev/metrics.tsx: setQueryData (a cache write)",
      "app/dev/metrics.tsx: useQueryClient (the app's query client)",
    ],
  },
  "play-fair.tsx": {
    kind: "known",
    group: "shares a file with code that writes",
    why: "dev/play-fair.tsx:11 passes onPromise={() => router.back()}, and PlayFair.tsx:38 `if (onPromise) return onPromise();` returns before promise.mutate, so “I promise” only goes back.",
    problems: [
      "components/PlayFair.tsx: closePlayFair from lib/play-fair.ts (not a read)",
      "components/PlayFair.tsx: imports data/play-fair.ts (the account and the query cache)",
      "components/PlayFair.tsx: mutate (a mutation)",
    ],
  },
  "one-on-one.tsx": {
    kind: "known",
    group: "writes only if a button is tapped",
    why: "OneOnOneCard calls the real 1v1 writes with the made-up id preview: Accept (answer, through playFairFirst, which can bring up the real pledge sheet whose “I promise” saves), Not this time (answer), Take it back (cancel); Share on the Won and Drawn cards opens the real /share/one-on-one.",
    problems: [
      "components/squad/Avatar.tsx: imports data/squad.ts (the account and the query cache)",
      "components/squad/OneOnOneCard.tsx: imports data/one-on-ones.ts (the account and the query cache)",
      "components/squad/OneOnOneCard.tsx: imports data/play-fair.ts (the account and the query cache)",
      "components/squad/OneOnOneCard.tsx: mutate (a mutation)",
      "components/squad/OneOnOneCard.tsx: router (navigation)",
    ],
  },
  "recap.tsx": {
    kind: "known",
    group: "writes only if a button is tapped",
    why: "“Share this card” (StoryViewer.tsx:333) opens the share sheet, which sends share_opened when analytics is on; in it Save image asks for Photos and saves the picture, Share opens the system share sheet, Instagram Stories opens Instagram. Close only goes back.",
    problems: [
      "components/share/useCardExport.tsx: Linking (a link out)",
      "components/share/useCardExport.tsx: imports lib/analytics.ts (the account, the cache or storage)",
      "components/share/useCardExport.tsx: react-native Linking (not a drawing part)",
      "lib/share-image.ts: Linking (a link out)",
      "lib/share-image.ts: imports apps/mobile/modules/instagram-stories/index.ts (our own native code (Instagram Stories, MusicKit))",
      "lib/share-image.ts: imports lib/analytics.ts (the account, the cache or storage)",
      "lib/share-image.ts: package expo-file-system (not on the allow list)",
      "lib/share-image.ts: package expo-image-manipulator (not on the allow list)",
      "lib/share-image.ts: package expo-media-library (not on the allow list)",
      "lib/share-image.ts: package expo-sharing (not on the allow list)",
      "lib/share-image.ts: react-native Linking (not a drawing part)",
    ],
  },
  "wrapped.tsx": {
    kind: "known",
    group: "writes only if a button is tapped",
    why: "It draws recap.tsx's StoryPreview for a month: the same “Share this card” path as recap.tsx.",
    problems: [
      "components/share/useCardExport.tsx: Linking (a link out)",
      "components/share/useCardExport.tsx: imports lib/analytics.ts (the account, the cache or storage)",
      "components/share/useCardExport.tsx: react-native Linking (not a drawing part)",
      "lib/share-image.ts: Linking (a link out)",
      "lib/share-image.ts: imports apps/mobile/modules/instagram-stories/index.ts (our own native code (Instagram Stories, MusicKit))",
      "lib/share-image.ts: imports lib/analytics.ts (the account, the cache or storage)",
      "lib/share-image.ts: package expo-file-system (not on the allow list)",
      "lib/share-image.ts: package expo-image-manipulator (not on the allow list)",
      "lib/share-image.ts: package expo-media-library (not on the allow list)",
      "lib/share-image.ts: package expo-sharing (not on the allow list)",
      "lib/share-image.ts: react-native Linking (not a drawing part)",
    ],
  },
  "under-18.tsx": {
    kind: "known",
    group: "writes only if a button is tapped",
    why: "With view=muscles it draws HowSheetView, whose rows under Sources call Linking.openURL (HowSheetView.tsx:29) and open the browser. The other views save nothing (Save shows a toast).",
    problems: [
      "components/HowSheetView.tsx: Linking (a link out)",
      "components/HowSheetView.tsx: openURL (a link out)",
      "components/HowSheetView.tsx: react-native Linking (not a drawing part)",
    ],
  },
  "fuel-card.tsx": {
    kind: "known",
    group: "shares a file with code that writes",
    why: "dev/fuel-card.tsx:13-14 draws only FuelCardView with onPress={() => undefined}; FuelCardView has no data hooks. The waitlist join and leave are in FuelCard (FuelCard.tsx:13), which it does not draw.",
    problems: [
      "components/fuel/FuelCard.tsx: imports data/fuel-waitlist.ts (the account and the query cache)",
      "components/fuel/FuelCard.tsx: imports data/queries.ts (the account and the query cache)",
      "components/fuel/FuelCard.tsx: imports lib/auth.tsx (the account, the cache or storage)",
      "components/fuel/FuelCard.tsx: mutate (a mutation)",
    ],
  },
  "together.tsx": {
    kind: "known",
    group: "shares a file with code that writes",
    why: "dev/together.tsx:80 draws StripView with onPress={() => {}}. The writes are in TogetherStrip and LoggerTogether in the same file, which it does not draw. Avatar only reads, and not at all with no photo.",
    problems: [
      "components/squad/Avatar.tsx: imports data/squad.ts (the account and the query cache)",
      "components/together/TogetherStrip.tsx: imports data/together.ts (the account and the query cache)",
      "components/together/TogetherStrip.tsx: mutate (a mutation)",
      "components/together/TogetherStrip.tsx: router (navigation)",
    ],
  },
  "free-forever.tsx": {
    kind: "known",
    group: "shares a file with code that writes",
    why: "It draws only FreeForeverList (onboarding/steps.tsx:540), which reads freeForever() and nothing else. The language picker and sign-in are other parts of that file, which it does not draw.",
    problems: [
      "components/LanguageList.tsx: setPrefs (a setting write)",
      "components/LanguageList.tsx: setPrefs from lib/prefs.ts (not a read)",
      // Three lines added by #116 (Sign in with Apple), reached only because onboarding/steps.tsx imports SocialSignIn
      // for its account step, which this preview does not draw. SocialSignIn checks that the build has Apple's native
      // button (`expo`, requireOptionalNativeModule), and the sign-in module opens Apple's own page on Android
      // (expo-web-browser). Neither runs unless a sign-in button is tapped. Keeping them out of reach would mean moving
      // the sign-in buttons out of steps.tsx, so they are pinned here instead. The drawing itself is SocialButtons,
      // which reaches none of this (dev/sign-in-buttons.tsx draws it and is clean).
      "components/SocialSignIn.tsx: package expo (not on the allow list)",
      "components/SocialSignIn.tsx: package expo-apple-authentication (not on the allow list)",
      "components/SocialSignIn.tsx: requireOptionalNativeModule (native code)",
      "lib/social-sign-in.ts: imports lib/auth.tsx (the account, the cache or storage)",
      "lib/social-sign-in.ts: imports lib/supabase.ts (the account, the cache or storage)",
      "lib/social-sign-in.ts: package @4core/api (not on the allow list)",
      "lib/social-sign-in.ts: package @react-native-google-signin/google-signin (not on the allow list)",
      "lib/social-sign-in.ts: package expo-apple-authentication (not on the allow list)",
      "lib/social-sign-in.ts: package expo-crypto (not on the allow list)",
      "lib/social-sign-in.ts: package expo-web-browser (not on the allow list)",
    ],
  },
};

describe("every development preview draws made-up state only", () => {
  test("the folder is listed, not named: every route is found", () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(15);
    for (const r of ["history.tsx", "body.tsx", "under-18.tsx"]) expect(ROUTES).toContain(r);
  });

  for (const route of ROUTES) {
    const ex = EXCEPTIONS[route];
    test(`${route}: ${ex ? `${ex.kind === "known" ? `known (${ex.group})` : "tool"}, problems pinned` : "clean"}`, () => {
      const { problems, walked } = checkPreview(disk, `${DEV}/${route}`);
      expect(walked.length).toBeGreaterThan(1);
      if (!ex) expect(problems).toEqual([]);
      // A fixed route fails here as stale: take it off EXCEPTIONS.
      else expect(problems).toEqual(ex.problems);
    });
  }

  test("every exception names a route that exists, with a reason", () => {
    for (const [route, ex] of Object.entries(EXCEPTIONS)) {
      expect(`${route} ${ROUTES.includes(route)}`).toBe(`${route} true`);
      expect(ex.why.length).toBeGreaterThan(20);
      expect(ex.problems.length).toBeGreaterThan(0);
      if (ex.kind === "known") expect(["writes on open", "writes only if a button is tapped", "shares a file with code that writes"]).toContain(ex.group);
    }
    expect(Object.values(EXCEPTIONS).filter((e) => e.kind === "tool").length).toBeLessThanOrEqual(1);
  });

  test("every route is development only: it, or the dev route it draws, sends a release build home", () => {
    for (const route of ROUTES) {
      const { walked } = checkPreview(disk, `${DEV}/${route}`);
      const guarded = walked.filter((f) => f.startsWith(`${DEV}/`)).some((f) => hasReleaseGuard(f, disk(f)!));
      expect(`${route} ${guarded}`).toBe(`${route} true`);
    }
  });

  test("the release guard is read as code: one in a comment or a string does not count", () => {
    const real = 'export default function P() {\n  if (!__DEV__) return <Redirect href="/" />;\n  return null;\n}\n';
    expect(hasReleaseGuard("p.tsx", real)).toBe(true);
    expect(hasReleaseGuard("p.tsx", real.replace("  if (!__DEV__)", "  // if (!__DEV__)"))).toBe(false);
    expect(hasReleaseGuard("p.tsx", 'const s = \'if (!__DEV__) return <Redirect href="/" />;\';\nexport default function P() { return null; }\n')).toBe(false);
    expect(hasReleaseGuard("p.tsx", real.replace('href="/"', 'href="/log"'))).toBe(false);
    expect(hasReleaseGuard("p.tsx", real.replace("!__DEV__", "__DEV__"))).toBe(false);
  });

  test("the walk is real: it reaches what a preview draws, through @/, relative paths and @4core/core", () => {
    const { walked } = checkPreview(disk, `${DEV}/history.tsx`);
    for (const f of ["apps/mobile/src/components/train/HistoryStates.tsx", "apps/mobile/src/components/fuel/SheetScreen.tsx", "apps/mobile/src/ui/index.ts", "apps/mobile/src/ui/theme.ts"]) expect(walked).toContain(f);
    expect(walked.some((f) => f.startsWith("packages/core/src/"))).toBe(true);
  });

  test("on the real tree, a cache write in a part a clean preview draws is caught", () => {
    const file = "apps/mobile/src/components/train/HistoryStates.tsx";
    const read: Reader = (p) => (p === file ? `${disk(p)}\nexport const sneak = (c: { setQueryData: (k: string[], v: unknown) => void }) => c.setQueryData(["history"], []);\n` : disk(p));
    expect(checkPreview(read, `${DEV}/history.tsx`).problems).toEqual(["components/train/HistoryStates.tsx: setQueryData (a cache write)"]);
  });

  test("on the real tree, a router.push in a clean preview is caught", () => {
    const file = `${DEV}/history.tsx`;
    // Whatever the preview's own imports are (it may already import router for a Back button): router is imported if
    // it is not yet, and a router.push is added at the end.
    const mutant = (source: string) => {
      const imported = /import\s*\{[^}]*\brouter\b[^}]*\}\s*from\s*["']expo-router["']/.test(source);
      return `${imported ? "" : 'import { router } from "expo-router";\n'}${source}\nexport const go = () => router.push("/log");\n`;
    };
    const read: Reader = (p) => (p === file ? mutant(disk(p)!) : disk(p));
    expect(read(file)).toContain('router.push("/log")');
    expect(checkPreview(disk, file).problems).toEqual([]);
    expect(checkPreview(read, file).problems).toEqual(["app/dev/history.tsx: router (navigation)"]);
  });
});

// A small made-up preview tree, in memory. It is clean as written; each mutant changes one file and must be caught.
const ENTRY = "apps/mobile/src/app/dev/sample.tsx";
const CARD = "apps/mobile/src/components/sample/Card.tsx";
const SHEET = "apps/mobile/src/components/sample/Sheet.tsx";
const HELPER = "apps/mobile/src/lib/helper.ts";
const HELPER_TWO = "apps/mobile/src/lib/helper-two.ts";
const CORE = "packages/core/src/sample.ts";

const TREE: Record<string, string> = {
  [ENTRY]: `// Development only: a made-up preview. A comment that says setQueryData, router.push("/log") or require(p) does nothing.
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import type { Profile } from "@4core/api";
import type { QueryClient as Q } from "@tanstack/react-query";
import { Card } from "@/components/sample/Card";
import { Sheet } from "@/components/sample/Sheet";
import { currentPrefs as read, useUnits } from "@/lib/prefs";
import { t } from "@/lib/i18n";
import { total } from "@4core/core/sample";
const icon = require("../../../assets/icon.png");
/* setPrefs({ units: {} }) in a block comment */
const label = "router.push(\\"/log\\") // setPrefs, then a quote: '";
const later = \`useQueryClient() // \${label}\`;
export default function Sample() {
  const units = useUnits();
  const params = useLocalSearchParams<{ view?: string }>();
  const who: Profile | null = null;
  const client: Q | null = null;
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ title: t("dev:sample") }} />
      <Sheet>
        <Card units={units} total={total([1, 2])} label={label + later + String(params.view) + String(who) + String(client) + String(read()) + String(icon)} onPress={() => undefined} />
      </Sheet>
    </>
  );
}
`,
  [CARD]: `import { router } from "expo-router";
import { Text, View } from "react-native";
import { helper } from "../../lib/helper";
type Link = { href: string };
export function Card({ label, onPress }: { units: unknown; total: number; label: string; onPress: () => void }) {
  const link: Link = { href: "/" };
  return (
    <View>
      <Text onPress={onPress}>{helper(label) + link.href}</Text>
      <Text onPress={() => (router.canGoBack() ? router.back() : undefined)}>Close</Text>
    </View>
  );
}
`,
  [SHEET]: `import { useNavigation } from "expo-router";
import { useEffect, type ReactNode } from "react";
export function Sheet({ children }: { children: ReactNode }) {
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ sheetAllowedDetents: [0.5] });
  }, [navigation]);
  return <>{children}</>;
}
`,
  [HELPER]: `import { tail } from "./helper-two";
export const helper = (s: string) => tail(s.trim());
`,
  [HELPER_TWO]: `export const tail = (s: string) => s.slice(0, 40);
`,
  [CORE]: `export const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
`,
  // Boundaries and refused modules: their contents are never walked.
  "apps/mobile/src/lib/prefs.ts": `import AsyncStorage from "@react-native-async-storage/async-storage";\nexport const usePrefs = () => ({});\nexport const useUnits = () => ({});\nexport const currentPrefs = () => ({});\nexport function setPrefs(_: unknown) { void AsyncStorage.setItem("p", "1"); }\nexport function PrefsSync() { return null; }\n`,
  "apps/mobile/src/lib/i18n.ts": `export const t = (k: string) => k;\nexport function changeLanguage(_: string) {}\n`,
  "apps/mobile/src/lib/auth.tsx": `export const useAuth = () => ({ session: null });\n`,
  "apps/mobile/src/lib/query-client.ts": `export const queryClient = {};\n`,
  "apps/mobile/src/data/train.ts": `export const useFinishWorkout = () => ({ mutate: () => undefined });\n`,
  "packages/api/src/index.ts": `export const updateSettings = () => undefined;\n`,
  "apps/mobile/src/lib/play-fair.ts": `export function askPlayFair(_: unknown) {}\nexport function closePlayFair() { return null; }\nexport const usePlayFairAsk = () => null;\n`,
  "apps/mobile/modules/instagram-stories/index.ts": `import { requireOptionalNativeModule } from "expo";\nexport const InstagramStories = requireOptionalNativeModule("FourCoreInstagramStories");\n`,
};

const tree = (changes: Record<string, string> = {}): Reader => (p) => changes[p] ?? TREE[p] ?? null;
/** One file with a line put first (where imports go). */
const first = (file: string, line: string) => tree({ [file]: `${line}\n${TREE[file]}` });
/** One file with code put last. */
const last = (file: string, code: string) => tree({ [file]: `${TREE[file]}\n${code}\n` });
/** One file with a piece of it replaced. */
const swap = (file: string, from: string, to: string) => {
  if (!TREE[file]!.includes(from)) throw new Error(`${file} has no ${from}`);
  return tree({ [file]: TREE[file]!.replace(from, to) });
};

describe("the guard itself", () => {
  test("the made-up preview is clean, and the walk reaches every part of it", () => {
    const { problems, walked } = checkPreview(tree(), ENTRY);
    expect(problems).toEqual([]);
    expect(walked).toEqual([ENTRY, CARD, SHEET, HELPER, HELPER_TWO, CORE].sort());
  });

  // What must stay allowed, so the guard does not push previews into worse shapes.
  const allowed: Array<[string, Reader]> = [
    ["named reads from prefs, renamed", first(CARD, 'import { currentPrefs as now, usePrefs } from "@/lib/prefs";')],
    ["type-only imports from data and api", first(CARD, 'import type { Row } from "@/data/train";\nimport type { Settings } from "@4core/api";\nexport type { Row as R } from "@/data/train";')],
    ["a type named Link and typeof router", last(CARD, "type Nav = typeof router;\ninterface Link2 { Link: string }\nexport type { Nav, Link2 };")],
    [
      "its own in-memory QueryClient and provider in the entry, fed made-up data",
      tree({
        [ENTRY]: TREE[ENTRY]!.replace('import { Card } from "@/components/sample/Card";', 'import { QueryClient, QueryClientProvider } from "@tanstack/react-query";\nimport { useState } from "react";\nimport { Card } from "@/components/sample/Card";\nconst made = new QueryClient();\nmade.setQueryData(["rows"], []);\nexport function Fed({ children }: { children: React.ReactNode }) {\n  const [mine] = useState(() => new QueryClient());\n  mine.setQueryData(["rows"], [{ id: 1 }]);\n  return <QueryClientProvider client={mine}>{children}</QueryClientProvider>;\n}'),
      }),
    ],
    ["the header height from expo-router/react-navigation", first(CARD, 'import { useHeaderHeight } from "expo-router/react-navigation";\nexport const useTop = () => useHeaderHeight();')],
    ["reading I18nManager.isRTL and the play fair sheet state", first(CARD, 'import { I18nManager } from "react-native";\nimport { usePlayFairAsk } from "@/lib/play-fair";\nexport const useRead = () => [I18nManager.isRTL, usePlayFairAsk()];')],
    ["the drawing packages", first(CARD, 'import Svg from "react-native-svg";\nimport Animated from "react-native-reanimated";\nimport { Image } from "expo-image";\nimport * as Haptics from "expo-haptics";\nimport { Check } from "lucide-react-native";\nexport const parts = [Svg, Animated, Image, Haptics, Check];')],
    ["an image by require and by @/assets", first(CARD, 'const a = require("../../../assets/a.png");\nimport b from "@/assets/b.png";\nexport const pics = [a, b];')],
  ];
  for (const [name, reader] of allowed)
    test(`allows ${name}`, () => {
      expect(checkPreview(reader, ENTRY).problems).toEqual([]);
    });

  // Every way earlier guards were beaten in review, and more of the same kind.
  const mutants: Array<[string, Reader]> = [
    ["a data hook, double quotes", first(CARD, 'import { useFinishWorkout } from "@/data/train";')],
    ["a data hook, single quotes", first(CARD, "import { useFinishWorkout } from '@/data/train';")],
    ["a data hook, renamed", first(CARD, "import { useFinishWorkout as done } from '@/data/train';")],
    ["a data module by a relative path", first(CARD, 'import { useFinishWorkout } from "../../data/train";')],
    ["a side-effect import of a data module", first(CARD, 'import "@/data/train";')],
    ["a namespace import of a data module", first(CARD, 'import * as D from "@/data/train";')],
    ["a default import of a data module", first(CARD, 'import D from "@/data/train";')],
    ["an import of only a type, written inline, still loads the module", first(CARD, 'import { type Row } from "@/data/train";')],
    ["require() of a data module", first(CARD, 'const { useFinishWorkout } = require("@/data/train");')],
    ["require() in single quotes", first(CARD, "const d = require('@/data/train');")],
    ["require() in backquotes", first(CARD, "const d = require(`@/data/train`);")],
    ["import = require()", first(CARD, 'import D = require("@/data/train");')],
    ["import() of a data module", last(CARD, 'export const lazy = () => import("@/data/train");')],
    ["import() in backquotes", last(CARD, "export const lazy = () => import(`@/data/train`);")],
    ["require() of a computed path", last(CARD, "export const load = (p: string) => require(p);")],
    ["import() of a computed path", last(CARD, "export const load = (p: string) => import(p);")],
    ["import() of a template with a slot", last(CARD, "export const load = (p: string) => import(`@/data/${p}`);")],
    ["require passed on and called later", last(CARD, 'const r = require;\nexport const d = r("@/data/train");')],
    ["export * from a data module", last(CARD, 'export * from "@/data/train";')],
    ["export * as a name from a data module", last(CARD, 'export * as D from "@/data/train";')],
    ["a named re-export from a data module", last(CARD, 'export { useFinishWorkout } from "@/data/train";')],
    ["a write one import away", last(HELPER, 'import AsyncStorage from "@react-native-async-storage/async-storage";\nexport const keep = () => AsyncStorage.setItem("k", "v");')],
    ["a write two imports away", last(HELPER_TWO, 'export const wipe = (c: { removeQueries: () => void }) => c.removeQueries();')],
    ["a write in packages/core that a part reaches", last(CORE, 'export const save = (c: { setQueryData: (k: string[], v: unknown) => void }) => c.setQueryData(["x"], 1);')],
    ["setPrefs, renamed", first(CARD, 'import { setPrefs as sp } from "@/lib/prefs";')],
    ["setPrefs, renamed, single quotes, over several lines", first(CARD, "import {\n  usePrefs,\n  setPrefs as save,\n} from '@/lib/prefs';")],
    ["setPrefs by a string import name", first(CARD, 'import { "setPrefs" as sp } from "@/lib/prefs";')],
    ["PrefsSync", first(CARD, 'import { PrefsSync } from "@/lib/prefs";')],
    ["a namespace import of prefs", first(CARD, 'import * as P from "@/lib/prefs";')],
    ["a default import of prefs", first(CARD, 'import P from "@/lib/prefs";')],
    ["a side-effect import of prefs", first(CARD, 'import "@/lib/prefs";')],
    ["require() of prefs", first(CARD, 'const P = require("@/lib/prefs");')],
    ["import() of prefs", last(CARD, 'export const P = () => import("@/lib/prefs");')],
    ["export * from prefs", last(CARD, 'export * from "@/lib/prefs";')],
    ["a named re-export of setPrefs", last(CARD, 'export { setPrefs } from "@/lib/prefs";')],
    ["changeLanguage from i18n, renamed", first(CARD, 'import { changeLanguage as cl } from "@/lib/i18n";')],
    ["a namespace import of i18n", first(CARD, 'import * as I from "@/lib/i18n";')],
    ["useRouter().push", first(CARD, 'import { useRouter } from "expo-router";\nexport const Go = () => { useRouter().push("/log"); return null; };')],
    ["useRouter, then push under another name", first(CARD, 'import { useRouter } from "expo-router";\nexport const Go = () => { const r = useRouter(); r.push("/log"); return null; };')],
    ["router.push", swap(CARD, "router.back()", 'router.push("/log")')],
    ["router.replace", swap(CARD, "router.back()", 'router.replace("/")')],
    ["router passed on", last(CARD, "export const r = router;")],
    ["router renamed", swap(CARD, 'import { router } from "expo-router";', 'import { router as go } from "expo-router";')],
    ["a namespace import of expo-router", first(CARD, 'import * as R from "expo-router";')],
    ["a Link", first(CARD, 'import { Link } from "expo-router";\nexport const L = () => <Link href="/log">Log</Link>;')],
    ["a Link, renamed", first(CARD, 'import { Link as A } from "expo-router";\nexport const L = () => <A href="/log">Log</A>;')],
    ["useNavigation used to navigate", swap(SHEET, "navigation.setOptions({ sheetAllowedDetents: [0.5] });", 'navigation.navigate("log");')],
    ["useNavigation passed on", last(SHEET, "export const useNav = () => { const n = useNavigation(); return n; };")],
    ["useNavigation from expo-router/react-navigation", first(CARD, 'import { useNavigation as nav } from "expo-router/react-navigation";')],
    ["another expo-router subpath", first(CARD, 'import { Stack } from "expo-router/stack";')],
    ["useNavigation from react-navigation", first(CARD, 'import { useNavigation } from "@react-navigation/native";')],
    ["a Redirect to a real route", swap(ENTRY, 'return <Redirect href="/" />;', 'return <Redirect href="/log" />;')],
    ["a Redirect with no release guard", swap(ENTRY, 'if (!__DEV__) return <Redirect href="/" />;', 'if (!units) return <Redirect href="/" />;')],
    ["Redirect renamed", swap(ENTRY, "import { Redirect, Stack", "import { Redirect as Go, Stack")],
    ["Linking.openURL", first(CARD, 'import { Linking } from "react-native";\nexport const out = () => Linking.openURL("https://example.com");')],
    ["openURL destructured", first(CARD, 'import * as RN from "react-native";\nconst { openURL } = RN.Linking;\nexport { openURL };')],
    ["expo-linking", first(CARD, 'import { openURL as o } from "expo-linking";')],
    ["a raw fetch", last(HELPER, 'export const ping = () => fetch("https://example.com", { method: "POST" });')],
    ["fetch through globalThis", last(HELPER, 'export const ping = () => globalThis.fetch("https://example.com");')],
    ["the query client package in a part", first(CARD, "import { useQueryClient as q } from '@tanstack/react-query';")],
    ["useQueryClient in the entry", swap(ENTRY, 'import { Card } from "@/components/sample/Card";', 'import { useQueryClient } from "@tanstack/react-query";\nimport { Card } from "@/components/sample/Card";')],
    ["a QueryClient made in a part, not the entry", first(CARD, 'import { QueryClient } from "@tanstack/react-query";\nexport const c = new QueryClient();')],
    ["the in-memory pattern with a renamed import", swap(ENTRY, 'import { Card } from "@/components/sample/Card";', 'import { QueryClient as Q2 } from "@tanstack/react-query";\nconst c = new Q2();\nimport { Card } from "@/components/sample/Card";')],
    ["setQueryData on something that is not the in-memory client", swap(ENTRY, 'import { Card } from "@/components/sample/Card";', 'import { QueryClient } from "@tanstack/react-query";\nimport { Card } from "@/components/sample/Card";\nconst made = new QueryClient();\nexport const sneak = (other: typeof made) => other.setQueryData(["x"], 1);')],
    ["an in-memory client held in let", swap(ENTRY, 'import { Card } from "@/components/sample/Card";', 'import { QueryClient } from "@tanstack/react-query";\nimport { Card } from "@/components/sample/Card";\nlet made = new QueryClient();\nmade.setQueryData(["x"], 1);')],
    ["a QueryClient passed on, not made with new", swap(ENTRY, 'import { Card } from "@/components/sample/Card";', 'import { QueryClient } from "@tanstack/react-query";\nimport { Card } from "@/components/sample/Card";\nexport const Kind = QueryClient;')],
    ["the app's own query client", first(CARD, 'import { queryClient } from "@/lib/query-client";')],
    ["setQueryData by a string key", last(CARD, 'export const w = (c: Record<string, (k: string[], v: unknown) => void>) => c["setQueryData"]!(["x"], 1);')],
    ["setQueryData destructured", last(CARD, "export const w = ({ setQueryData: s }: { setQueryData: (k: string[], v: unknown) => void }) => s([\"x\"], 1);")],
    ["a property name built from strings", last(CARD, 'export const w = (c: Record<string, () => void>) => c["setQuery" + "Data"]!();')],
    ["Reflect.get", last(CARD, 'export const w = (c: object) => Reflect.get(c, "x");')],
    ["eval", last(CARD, 'export const w = () => eval("1");')],
    ["useMutation", last(CARD, "export const useSave = (m: { useMutation: (o: object) => unknown }) => m.useMutation({});")],
    ["mutate", last(CARD, "export const w = (m: { mutate: () => void }) => m.mutate();")],
    ["mutateAsync", last(CARD, "export const w = (m: { mutateAsync: () => void }) => m.mutateAsync();")],
    ["invalidateQueries", last(CARD, "export const w = (c: { invalidateQueries: () => void }) => c.invalidateQueries();")],
    ["AsyncStorage", first(CARD, "import Store from '@react-native-async-storage/async-storage';")],
    ["SecureStore", first(CARD, 'import * as SecureStore from "expo-secure-store";')],
    ["packages/api by name", first(CARD, 'import { updateSettings } from "@4core/api";')],
    ["packages/api by a relative path", first(CARD, 'import { updateSettings } from "../../../../../packages/api/src/index";')],
    ["Supabase", first(CARD, 'import { createClient } from "@supabase/supabase-js";')],
    ["lib/auth", first(CARD, 'import { useAuth } from "@/lib/auth";')],
    ["a file that cannot be followed", first(CARD, 'import { x } from "@/lib/not-there";')],
    ["a string with // before a write", last(CARD, 'const u = "http://example.com"; import AsyncStorage from "@react-native-async-storage/async-storage";\nexport const k = () => AsyncStorage.setItem(u, "1");')],
    ["a string that opens a block comment before a write", last(CARD, 'const a = "/*";\nimport { setPrefs as s } from "@/lib/prefs";\nconst b = "*/";\nexport const k = () => s({ a, b });')],
    ["the share sheet from react-native", first(CARD, 'import { Share } from "react-native";\nexport const send = () => Share.share({ message: "Join me" });')],
    ["the share sheet from react-native, renamed", first(CARD, 'import { Share as S } from "react-native";\nexport const send = () => S.share({ message: "Join me" });')],
    ["a namespace import of react-native", first(CARD, 'import * as RN from "react-native";\nexport const send = () => RN.Share.share({ message: "Join me" });')],
    ["expo-sharing", first(CARD, 'import * as Sharing from "expo-sharing";\nexport const send = (uri: string) => Sharing.shareAsync(uri);')],
    ["our Instagram Stories module by a relative path", first(CARD, 'import { InstagramStories } from "../../../modules/instagram-stories";')],
    ["requireNativeModule", last(CARD, "export const m = (requireNativeModule: (n: string) => unknown) => requireNativeModule(\"FourCoreInstagramStories\");")],
    ["NativeModules", first(CARD, 'import { NativeModules } from "react-native";\nexport const m = NativeModules.SettingsManager;')],
    ["askPlayFair, which raises the real pledge sheet", first(CARD, 'import { askPlayFair } from "@/lib/play-fair";\nexport const ask = () => askPlayFair({ moment: "today", then: null });')],
    ["closePlayFair", first(CARD, 'import { closePlayFair as close } from "@/lib/play-fair";')],
    ["a namespace import of play-fair", first(CARD, 'import * as PF from "@/lib/play-fair";')],
    ["I18nManager.forceRTL", first(CARD, 'import { I18nManager } from "react-native";\nexport const flip = () => I18nManager.forceRTL(true);')],
    ["Appearance.setColorScheme", first(CARD, 'import { Appearance } from "react-native";\nexport const dark = () => Appearance.setColorScheme("dark");')],
    ["i18next.changeLanguage called directly", first(CARD, 'import i18next from "i18next";\nexport const lang = () => i18next.changeLanguage("fr");')],
    ["a permission prompt", first(CARD, 'import * as Location from "expo-location";\nexport const ask = () => Location.requestForegroundPermissionsAsync();')],
    ["the camera", first(CARD, 'import { useCameraPermissions } from "expo-camera";')],
    ["the photo picker", first(CARD, 'import { launchImageLibraryAsync } from "expo-image-picker";')],
    ["store review", first(CARD, 'import * as StoreReview from "expo-store-review";\nexport const rate = () => StoreReview.requestReview();')],
    ["a background task", first(CARD, 'import * as TaskManager from "expo-task-manager";\nexport const t = TaskManager;')],
    ["expo-updates reloadAsync", first(CARD, 'import { reloadAsync } from "expo-updates";')],
    ["a package nobody has looked at", first(CARD, 'import { thing } from "some-new-package";')],
    ["a backquoted string with // before an import()", last(CARD, 'const u = `see // ${"x"}`;\nexport const k = () => import("@/data/train").then(() => u);')],
  ];
  test("there are at least 30 mutants", () => {
    expect(mutants.length).toBeGreaterThanOrEqual(30);
  });
  for (const [name, reader] of mutants)
    test(`catches ${name}`, () => {
      expect(checkPreview(reader, ENTRY).problems.length).toBeGreaterThan(0);
    });

  // findNodeHandle is allowed because it only reads a view's tag (the keyboard code compares it with the focused field).
  // The allowance is that one name: the react-native names that open, share or write stay refused beside it.
  test("allows findNodeHandle from react-native, the way ui/keyboard.tsx uses it", () => {
    const reader = first(CARD, 'import { findNodeHandle, TextInput } from "react-native";\nexport const same = (a: unknown, tag: number) => findNodeHandle(a as never) === tag && TextInput.State.currentlyFocusedInput() !== null;');
    expect(checkPreview(reader, ENTRY).problems).toEqual([]);
  });
  for (const name of ["Share", "Linking", "NativeModules", "Alert", "Vibration", "Settings", "DevSettings", "BackHandler", "PermissionsAndroid", "TurboModuleRegistry"])
    test(`still refuses react-native ${name} imported next to findNodeHandle`, () => {
      const reader = first(CARD, `import { findNodeHandle, ${name} } from "react-native";\nexport const both = [findNodeHandle, ${name}];`);
      expect(checkPreview(reader, ENTRY).problems).toContainEqual(expect.stringContaining(`react-native ${name} (not a drawing part)`));
      expect(checkPreview(reader, ENTRY).problems).not.toContainEqual(expect.stringContaining("react-native findNodeHandle"));
    });

  // useIsFocused is allowed because it only reads whether the screen is in front (ui/Screen.tsx follows the keyboard
  // only then). The allowance is that one name from expo-router: the names that navigate stay refused beside it, and a
  // useFocusEffect whose callback writes is still caught by what the callback does.
  test("allows useIsFocused from expo-router, the way ui/Screen.tsx uses it", () => {
    const reader = first(CARD, 'import { useIsFocused } from "expo-router";\nexport const useInFront = () => { const focused = useIsFocused(); return focused; };');
    expect(checkPreview(reader, ENTRY).problems).toEqual([]);
  });
  test("still refuses useIsFocused from @react-navigation/native", () => {
    const reader = first(CARD, 'import { useIsFocused } from "@react-navigation/native";\nexport const useInFront = () => useIsFocused();');
    expect(checkPreview(reader, ENTRY).problems).toContainEqual(expect.stringContaining("package @react-navigation/native"));
  });
  const besideFocus: Array<[string, string, string]> = [
    ["useRouter", 'import { useIsFocused, useRouter } from "expo-router";\nexport const Go = () => { const r = useRouter(); if (useIsFocused()) r.push("/log"); return null; };', "useRouter (navigation)"],
    ["router.push", 'import { router, useIsFocused } from "expo-router";\nexport const Go = () => { if (useIsFocused()) router.push("/log"); return null; };', "router (navigation)"],
    ["Link", 'import { Link, useIsFocused } from "expo-router";\nexport const Go = () => (useIsFocused() ? <Link href="/log">Log</Link> : null);', "Link (navigation)"],
    ["Redirect", 'import { Redirect, useIsFocused } from "expo-router";\nexport const Go = () => (useIsFocused() ? <Redirect href="/log" /> : null);', "Redirect (navigation)"],
    ["useNavigation", 'import { useIsFocused, useNavigation } from "expo-router";\nexport const Go = () => { const n = useNavigation(); if (useIsFocused()) n.goBack(); return null; };', "useNavigation (navigation)"],
    ["useFocusEffect with a cache write", 'import { useFocusEffect, useIsFocused } from "expo-router";\nexport const Go = ({ c }: { c: { setQueryData: (k: string[], v: unknown) => void } }) => { useIsFocused(); useFocusEffect(() => c.setQueryData(["x"], 1)); return null; };', "setQueryData (a cache write)"],
    ["useFocusEffect with a router.push", 'import { router, useFocusEffect, useIsFocused } from "expo-router";\nexport const Go = () => { useIsFocused(); useFocusEffect(() => { router.push("/log"); }); return null; };', "router (navigation)"],
    ["useFocusEffect with storage on the phone", 'import { useFocusEffect, useIsFocused } from "expo-router";\nimport AsyncStorage from "@react-native-async-storage/async-storage";\nexport const Go = () => { useIsFocused(); useFocusEffect(() => { void AsyncStorage.setItem("k", "v"); }); return null; };', "AsyncStorage (storage on the phone)"],
  ];
  for (const [name, line, why] of besideFocus)
    test(`still refuses ${name} next to useIsFocused`, () => {
      const problems = checkPreview(first(CARD, line), ENTRY).problems;
      expect(problems).toContainEqual(expect.stringContaining(`Card.tsx: ${why}`));
      expect(problems).not.toContainEqual(expect.stringContaining("useIsFocused"));
    });
});
