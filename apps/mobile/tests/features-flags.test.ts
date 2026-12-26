// Every feature flag and its value, as main has them. The owner approves a feature by switching its flag on, so a flag
// must never change by accident in a merge. A deliberate switch changes the flag in src/lib/features.ts and EXPECTED
// below in the same commit. A new flag is added here too (off), or this test fails.
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES, publicShareLinksOn } from "../src/lib/features";

const EXPECTED: Readonly<Record<string, boolean>> = {
  describeMeal: true,
  appleMusicKit: false,
  appleSignIn: false,
  healthConnect: false,
  musicPlaylists: false,
  plus: false,
  cardioIntervals: false,
  onboardingPlainWords: false,
  notificationsInbox: false,
  headerLevel: false,
  todayBrief: false,
  fuelPastDay: false,
  publicShareLinks: false,
  routeSuggestions: false,
  dietSetting: false,
  collections: false,
  planEditorExtras: false,
  fuelBrandFrom16: false,
};

const WHAT_TO_DO =
  "If you meant to switch it, change it in apps/mobile/tests/features-flags.test.ts (EXPECTED) in the same commit: the owner approves flags. If not, a merge has flipped it by accident.";

/** What differs between a set of flags and the list it should match: each flag flipped, added or removed. */
function flagProblems(flags: Readonly<Record<string, unknown>>, expected: Readonly<Record<string, boolean>>): string[] {
  const problems: string[] = [];
  for (const [name, value] of Object.entries(flags)) {
    if (!(name in expected)) problems.push(`${name} is a new flag, not in the list. ${WHAT_TO_DO}`);
    else if (value !== expected[name]) problems.push(`${name} is ${String(value)}, the list says ${String(expected[name])}. ${WHAT_TO_DO}`);
  }
  for (const name of Object.keys(expected)) if (!(name in flags)) problems.push(`${name} is missing, the list still has it. ${WHAT_TO_DO}`);
  return problems;
}

/** Each flag in the FEATURES source written as a plain true or false, so none can follow a setting that tests leave unset. */
function notLiteral(source: string): string[] {
  const start = source.indexOf("export const FEATURES = {");
  const end = source.indexOf("} as const;", start);
  if (start < 0 || end < 0) return ["FEATURES is not written as `export const FEATURES = { ... } as const;`"];
  const body = source
    .slice(start + "export const FEATURES = {".length, end)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
  const entries = body.split(",").map((e) => e.trim()).filter(Boolean);
  return entries.filter((e) => !/^[A-Za-z_$][\w$]*: (true|false)$/.test(e)).map((e) => `not a plain true or false: ${e}`);
}

describe("feature flags", () => {
  test("every flag is as main has it, and there are no others", () => {
    expect(flagProblems(FEATURES, EXPECTED)).toEqual([]);
  });

  test("every flag is a plain true or false in the source", () => {
    expect(notLiteral(readFileSync(join(import.meta.dir, "..", "src", "lib", "features.ts"), "utf8"))).toEqual([]);
  });

  test("the checks catch a flag flipped, added, removed or read from a setting", () => {
    const list = { a: true, b: false };
    expect(flagProblems({ a: true, b: false }, list)).toEqual([]);
    expect(flagProblems({ a: false, b: false }, list)).toEqual([`a is false, the list says true. ${WHAT_TO_DO}`]);
    expect(flagProblems({ a: true, b: true }, list)).toEqual([`b is true, the list says false. ${WHAT_TO_DO}`]);
    expect(flagProblems({ a: true, b: false, c: false }, list)).toEqual([`c is a new flag, not in the list. ${WHAT_TO_DO}`]);
    expect(flagProblems({ a: true }, list)).toEqual([`b is missing, the list still has it. ${WHAT_TO_DO}`]);
    const file = (body: string) => `export const FEATURES = {\n  /** A flag. */\n${body}\n} as const;\n`;
    expect(notLiteral(file("  a: true,\n  b: false,"))).toEqual([]);
    expect(notLiteral(file('  a: process.env.EXPO_PUBLIC_A === "1",'))).toHaveLength(1);
    expect(notLiteral(file("  a: Date.now() > 0 && false,"))).toHaveLength(1);
    expect(notLiteral(file("  ...OTHER,"))).toHaveLength(1);
  });
});

// publicShareLinksOn() is the one switch outside FEATURES that a setting can turn on: in a development build only,
// Metro started with EXPO_PUBLIC_SHARE_LINKS_PREVIEW=1 shows share links before the flag is on, for screenshots. In a
// store build it is exactly FEATURES.publicShareLinks.
describe("publicShareLinksOn", () => {
  const g = globalThis as { __DEV__?: boolean };
  const dev = g.__DEV__;
  const preview = process.env.EXPO_PUBLIC_SHARE_LINKS_PREVIEW;
  afterEach(() => {
    g.__DEV__ = dev;
    if (preview === undefined) delete process.env.EXPO_PUBLIC_SHARE_LINKS_PREVIEW;
    else process.env.EXPO_PUBLIC_SHARE_LINKS_PREVIEW = preview;
  });

  test("with its preview setting unset it is the flag (off today), in a development build or not", () => {
    delete process.env.EXPO_PUBLIC_SHARE_LINKS_PREVIEW;
    for (const d of [true, false]) {
      g.__DEV__ = d;
      expect(publicShareLinksOn()).toBe(FEATURES.publicShareLinks);
    }
    expect(publicShareLinksOn()).toBe(EXPECTED.publicShareLinks!);
  });

  test("a store build follows the flag only, whatever the preview setting says", () => {
    g.__DEV__ = false;
    process.env.EXPO_PUBLIC_SHARE_LINKS_PREVIEW = "1";
    expect(publicShareLinksOn()).toBe(FEATURES.publicShareLinks);
  });
});
