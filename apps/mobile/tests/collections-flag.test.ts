// Collections are a big design change waiting for the owner: the flag stays off until approved, and with it off the
// app is main's for every way in. The strip and the screen are called for real (their app parts stood in for), with
// the flag off and on, so a strip that draws whatever the flag says fails here, whatever its source text says.
import { describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readySession } from "@4core/core/collections";

const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");
const flags = { collections: false };
const reads: string[] = [];
const read = (name: string) => () => {
  reads.push(name);
  return { data: undefined, isPending: true };
};
const Redirect = () => null;
const nothing = () => null;

mock.module("@/lib/features", () => ({ FEATURES: flags }));
mock.module("@/data/queries", () => ({ useProfile: read("profile"), useActivePlan: read("plan"), useWeekWorkouts: read("week") }));
mock.module("@/lib/prefs", () => ({ useWeekSetting: () => ({ weekStart: "monday", weekStartSince: null }) }));
mock.module("@/lib/units", () => ({ useFormat: () => ({ hidden: false, units: { energy: "kcal" } }) }));
mock.module("@/lib/collections-hint", () => ({ useCollectionsHint: () => ({ show: false, dismiss: nothing }), dismissCollectionsHint: nothing }));
mock.module("@/lib/log-draft", () => ({ openConfirm: nothing }));
mock.module("@/components/collections/CollectionViews", () => ({ CollectionStripView: nothing, CollectionStripLoading: nothing, CollectionView: nothing }));
mock.module("expo-router", () => ({ Redirect, router: { push: nothing, replace: nothing }, Stack: { Screen: nothing }, useLocalSearchParams: () => ({ id: "no-equipment" }) }));
mock.module("react-native", () => ({ ScrollView: nothing }));
mock.module("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
mock.module("@/ui", () => ({ space: { lg: 16, xxl: 24 }, useColours: () => ({ bg: "#fff" }) }));

const { CollectionStrip } = await import("../src/components/collections/CollectionStrip");
const { default: CollectionScreen } = await import("../src/app/collections/[id]");
const { redirectSystemPath } = await import("../src/app/+native-intent");
const { takePendingLink } = await import("../src/lib/pending-link");

describe("with the flag off, the app is main's", () => {
  test("FEATURES.collections is off in the app", () => {
    expect(src("lib/features.ts")).toMatch(/\bcollections: false,/);
  });

  test("the strip draws nothing and reads nothing", () => {
    flags.collections = false;
    reads.length = 0;
    expect(CollectionStrip({ area: "fuel" })).toBe(null);
    expect(CollectionStrip({ area: "train" })).toBe(null);
    expect(reads).toEqual([]);
  });

  test("the collection screen goes home before any read", () => {
    flags.collections = false;
    reads.length = 0;
    const out = CollectionScreen() as { type: unknown; props: { href: string } };
    expect(out.type).toBe(Redirect);
    expect(out.props.href).toBe("/");
    expect(reads).toEqual([]);
  });

  test("a link to a collection session finds nothing, so it shows “Session not found”", () => {
    expect(readySession("discovery-no-equipment", { enabled: false, age: 30 })).toBe(null);
    expect(readySession("discovery-20min", { enabled: false, age: 30 })).toBe(null);
    expect(src("app/session/[dayId].tsx")).toContain("readySession(dayId, { enabled: FEATURES.collections, age })");
    expect(src("app/session/[dayId].tsx").match(/readySession\(/g)?.length).toBe(1);
  });

  test("with the flag on, the strip and the screen draw (so the tests above test something)", () => {
    flags.collections = true;
    expect(CollectionStrip({ area: "fuel" })).not.toBe(null);
    expect((CollectionScreen() as { type: unknown }).type).not.toBe(Redirect);
    expect(readySession("discovery-no-equipment", { enabled: true, age: 30 })).not.toBe(null);
    flags.collections = false;
  });
});

test("Fuel and Train draw the strip, not the views directly", () => {
  expect(src("app/(tabs)/fuel/index.tsx")).toContain('<CollectionStrip area="fuel" />');
  expect(src("app/(tabs)/train/index.tsx")).toContain('<CollectionStrip area="train" />');
  for (const tab of ["app/(tabs)/fuel/index.tsx", "app/(tabs)/train/index.tsx"]) expect(src(tab)).not.toContain("CollectionViews");
});

test("a food opens its log screen and nothing is saved from the collection itself", () => {
  const screen = src("app/collections/[id].tsx");
  expect(screen).toContain("openConfirm(");
  expect(screen).not.toMatch(/mutate|addFood|useFuelActions/);
});

test("a live collection session’s Resume opens the logger, not the in-progress alert", () => {
  expect(src("app/session/[dayId].tsx")).toContain('if (quick) return live?.dayId === quick.day.id ? router.push("/logger") : beginFree(quick.day, quick.programmeId);');
});

test("a move opened from a collection shows only the back arrow, and only with the flag on", () => {
  expect(src("app/collections/[id].tsx")).toContain('params: { id: item.exerciseId, from: "collection" }');
  expect(src("app/library/[id].tsx")).toContain('FEATURES.collections && from === "collection"');
});

test("a food from a collection opens in the collection’s meal, else the one for the time of day; any tap counts as reading the hint", () => {
  const screen = src("app/collections/[id].tsx");
  expect(screen).toContain("page.meal ? page.meal : slotForHour(");
  expect(screen).toContain("if (hint.show) hint.dismiss();");
});

test("the first-use hint is remembered per member, not per phone, and is not read at launch", () => {
  const hint = src("lib/collections-hint.ts");
  expect(hint).toContain("`fourcore-collections-hint:${uid}`");
  expect(hint).toContain("useAuth().session?.user.id");
  // No read at module load: only when a collection screen asks.
  expect(hint.split("\n").filter((l) => /^void AsyncStorage/.test(l))).toEqual([]);
});

test("a stretch session’s button says Start session, from words already in the language files", () => {
  expect(src("app/session/[dayId].tsx")).toContain('quick?.stretch ? tx("collections:item.startSession")');
});

test("a collection link from closed: flag off goes to its route as before, flag on is kept and opened over Today", () => {
  takePendingLink();
  flags.collections = false;
  expect(redirectSystemPath({ path: "fourcore://collections/before-training", initial: true })).toBe("fourcore://collections/before-training");
  expect(takePendingLink()).toBe(null);
  flags.collections = true;
  expect(redirectSystemPath({ path: "fourcore://collections/before-training", initial: true })).toBe("/");
  expect(takePendingLink()).toEqual({ kind: "collection", id: "before-training" });
  // While the app is open, links go straight to their routes, flag or not.
  expect(redirectSystemPath({ path: "fourcore://collections/before-training", initial: false })).toBe("fourcore://collections/before-training");
  // A malformed or over-long collection link is left to the router, flag on or off, and nothing is kept.
  for (const on of [true, false]) {
    flags.collections = on;
    for (const path of ["fourcore://collections/%E0%A4%A", `fourcore://collections/${"a".repeat(500)}`]) {
      expect(redirectSystemPath({ path, initial: true })).toBe(path);
      expect(takePendingLink()).toBe(null);
    }
  }
  flags.collections = false;
  // The root layout opens a kept link over its own tab, so closing a collection leaves Today.
  expect(src("app/_layout.tsx")).toContain("router.navigate(deepLinkBase(link));");
});

test("resuming a stretch session says Resume session; every other session keeps main's words", () => {
  expect(src("app/session/[dayId].tsx")).toContain('resuming ? (quick?.stretch ? tx("collections:item.resumeSession") : tx("screens:session.dayId.resumeWorkout"))');
});
