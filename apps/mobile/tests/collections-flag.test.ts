// Collections are a big design change waiting for the owner: the flag stays off until approved, and with it off the
// app is main's for every way in. Stand-ins for modules live only in tests/setup/native.tsx (tests/setup-guard.test.ts),
// so this file uses the real flag object and switches it for a test, then puts it back. The strip and the screen read
// the back end and the router, which do not load under bun test, so their flag gate is pinned to the exact lines: the
// flag first, before any read, and everything that reads in an inner component.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readySession } from "@4core/core/collections";
import { FEATURES } from "../src/lib/features";
import { redirectSystemPath } from "../src/app/+native-intent";
import { takePendingLink } from "../src/lib/pending-link";

const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");
const flags = FEATURES as { collections: boolean };
/** Runs with collections switched to `on`, then back to off, whatever happens. */
function withFlag(on: boolean, run: () => void) {
  flags.collections = on;
  try {
    run();
  } finally {
    flags.collections = false;
  }
}
/** The body of a function, from the brace that ends its signature to the closing brace at the start of a line. */
const body = (file: string, signature: string) => {
  const text = src(file);
  const at = text.indexOf(signature);
  expect(at).toBeGreaterThan(-1);
  const open = at + signature.length;
  return text.slice(open, text.indexOf("\n}\n", open)).trim();
};

describe("with the flag off, the app is main's", () => {
  test("FEATURES.collections is off in the app", () => {
    expect(src("lib/features.ts")).toMatch(/\bcollections: false,/);
  });

  test("the strip draws nothing and reads nothing: the flag is checked before any read", () => {
    expect(body("components/collections/CollectionStrip.tsx", "export function CollectionStrip({ area }: { area: CollectionArea }) {")).toBe(
      "if (!FEATURES.collections) return null;\n  return <Strip area={area} />;",
    );
    // Every read is in the inner component, which only the line above draws.
    expect(src("components/collections/CollectionStrip.tsx").match(/<Strip /g)?.length).toBe(1);
    expect(body("components/collections/CollectionStrip.tsx", "function Strip({ area }: { area: CollectionArea }) {")).toContain("useProfile()");
  });

  test("the collection screen goes home before any read", () => {
    expect(body("app/collections/[id].tsx", "export default function CollectionScreen() {")).toBe(
      "// The flag first, before any read: with it off the route goes home and nothing loads.\n  if (!FEATURES.collections) return <Redirect href=\"/\" />;\n  return <CollectionList />;",
    );
    expect(src("app/collections/[id].tsx").match(/<CollectionList /g)?.length).toBe(1);
  });

  test("a link to a collection session finds nothing, so it shows “Session not found”", () => {
    expect(readySession("discovery-no-equipment", { enabled: false, age: 30 })).toBe(null);
    expect(readySession("discovery-20min", { enabled: false, age: 30 })).toBe(null);
    expect(src("app/session/[dayId].tsx")).toContain("readySession(dayId, { enabled: FEATURES.collections, age })");
    expect(src("app/session/[dayId].tsx").match(/readySession\(/g)?.length).toBe(1);
  });

  test("with the flag on, a ready session is found (so the test above tests something)", () => {
    expect(readySession("discovery-no-equipment", { enabled: true, age: 30 })).not.toBe(null);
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
  withFlag(false, () => {
    expect(redirectSystemPath({ path: "fourcore://collections/before-training", initial: true })).toBe("fourcore://collections/before-training");
    expect(takePendingLink()).toBe(null);
  });
  withFlag(true, () => {
    expect(redirectSystemPath({ path: "fourcore://collections/before-training", initial: true })).toBe("/");
    expect(takePendingLink()).toEqual({ kind: "collection", id: "before-training" });
    // While the app is open, links go straight to their routes, flag or not.
    expect(redirectSystemPath({ path: "fourcore://collections/before-training", initial: false })).toBe("fourcore://collections/before-training");
  });
  // A malformed or over-long collection link is left to the router, flag on or off, and nothing is kept.
  for (const on of [true, false]) {
    withFlag(on, () => {
      for (const path of ["fourcore://collections/%E0%A4%A", `fourcore://collections/${"a".repeat(500)}`]) {
        expect(redirectSystemPath({ path, initial: true })).toBe(path);
        expect(takePendingLink()).toBe(null);
      }
    });
  }
  expect(FEATURES.collections).toBe(false);
  // The root layout opens a kept link over its own tab, so closing a collection leaves Today.
  expect(src("app/_layout.tsx")).toContain("router.navigate(deepLinkBase(link));");
});

test("resuming a stretch session says Resume session; every other session keeps main's words", () => {
  expect(src("app/session/[dayId].tsx")).toContain('resuming ? (quick?.stretch ? tx("collections:item.resumeSession") : tx("screens:session.dayId.resumeWorkout"))');
});
