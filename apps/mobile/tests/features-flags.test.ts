// Every feature flag and its value, as main has them. The owner approves a feature by switching its flag on, so a flag
// must never change by accident in a merge. A deliberate switch changes the flag in src/lib/features.ts and this list
// in the same commit. A new flag is added here too (off), or this test fails.
import { describe, expect, test } from "bun:test";
import { FEATURES } from "../src/lib/features";

const EXPECTED: Readonly<Record<string, boolean>> = {
  describeMeal: true,
  appleMusicKit: false,
  appleSignIn: false,
  healthConnect: false,
  musicPlaylists: false,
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
};

/** What differs between a set of flags and the list above: each flag flipped, added or removed. */
export function flagProblems(flags: Readonly<Record<string, unknown>>): string[] {
  const problems: string[] = [];
  for (const [name, value] of Object.entries(flags)) {
    if (!(name in EXPECTED)) problems.push(`${name} is not in the list`);
    else if (value !== EXPECTED[name]) problems.push(`${name} is ${String(value)}, the list says ${String(EXPECTED[name])}`);
  }
  for (const name of Object.keys(EXPECTED)) if (!(name in flags)) problems.push(`${name} is missing`);
  return problems;
}

describe("feature flags", () => {
  test("every flag is as main has it, and there are no others", () => {
    expect(flagProblems(FEATURES)).toEqual([]);
  });

  test("the check fails on a flag flipped, added or removed", () => {
    const flipped = { ...FEATURES, todayBrief: true };
    const flippedOff = { ...FEATURES, describeMeal: false };
    const added = { ...FEATURES, somethingNew: false };
    const { collections: _removed, ...removed } = FEATURES;
    expect(flagProblems(flipped)).toEqual(["todayBrief is true, the list says false"]);
    expect(flagProblems(flippedOff)).toEqual(["describeMeal is false, the list says true"]);
    expect(flagProblems(added)).toEqual(["somethingNew is not in the list"]);
    expect(flagProblems(removed)).toEqual(["collections is missing"]);
  });
});
