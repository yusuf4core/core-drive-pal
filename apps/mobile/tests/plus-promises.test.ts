// 4Core Plus may not be switched on while the paywall promises something that does not exist yet. The paywall says
// “We’ll email you a reminder…”, “If the price changes, we’ll tell you at least 30 days before…” and links to the
// “4Core Plus terms”; under the UK subscription rules each must be real before anyone can buy. What must exist first is
// PLUS_PROMISES in packages/core/src/plus.ts (reminder emails, the price-change notice, the Plus terms, the
// confirmation, cooling-off and end-of-contract emails, the How to cancel page). Mark one backed only once it is live.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { PLUS_PROMISES, unbackedPlusPromises } from "@4core/core/plus";
import { comparisonRows, laterComparisonRows, PLUS_COMPARISON, unbuiltComparisonRows } from "@4core/core/plus-offers";

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));

const features = readFileSync(join(import.meta.dir, "../src/lib/features.ts"), "utf8");
const flag = /^\s*plus: (true|false),$/m.exec(features)?.[1];

describe("the Plus flag and its promises", () => {
  test("the flag is read from features.ts", () => {
    expect(flag === "true" || flag === "false").toBe(true);
  });
  test("Plus cannot be switched on while any promise is unbacked", () => {
    const unbacked = unbackedPlusPromises();
    if (flag === "true") {
      // Each id is explained beside it in PLUS_PROMISES: what must be live before it may be marked backed.
      const missing = PLUS_PROMISES.filter((p) => unbacked.includes(p.id)).map((p) => p.id);
      expect(missing).toEqual([]);
    } else {
      // Off today, and every promise unbacked: nothing a member sees changes.
      expect(unbacked.length).toBeGreaterThan(0);
    }
  });
});

// The owner (24 December 2026) wants the paywall to show his whole free versus Plus list, built or not
// (PLUS_COMPARISON in packages/core/src/plus-offers.ts). The safety that “the paywall lists only what is built” gave
// is kept here instead: the flag is one constant for every build, development and store alike, so while any row of the
// list is not built, Plus cannot be switched on at all, and no member can be sold something that is not there.
describe("the Plus flag and the free versus Plus list", () => {
  test("Plus cannot be switched on while any row of the list is not built", () => {
    const unbuilt = unbuiltComparisonRows();
    if (flag === "true") expect(unbuilt).toEqual([]);
    else expect(flag).toBe("false");
  });
  test("the flag has no second value for a production build", () => {
    // One literal, no environment or __DEV__ switch that could turn it on in one kind of build only.
    expect(features).toMatch(/^\s*plus: (true|false),$/m);
    const line = features.split("\n").find((l) => /^\s*plus:/.test(l)) ?? "";
    expect(line).not.toMatch(/process\.env|__DEV__|\?/);
  });
  test("the paywall shows the whole list from core, so what it says and what the test checks are the same rows", () => {
    // The owner's six of 24 December, exercise progress insights (26 December) and Whoop and Oura (later).
    expect(PLUS_COMPARISON.length).toBe(8);
    const paywall = readFileSync(join(import.meta.dir, "../src/components/plus/PaywallView.tsx"), "utf8");
    expect(paywall).toMatch(/const rows = comparisonRows\(\{ packPrice: p\.packPrice \}\);/);
    // Every row is drawn: what the price buys in the list, later rows under their own heading below it.
    expect(paywall).toMatch(/<Comparison rows=\{rows\.filter\(\(r\) => !r\.tag\)\} \/>/);
    expect(paywall).toMatch(/<LaterRows rows=\{rows\.filter\(\(r\) => r\.tag\)\} \/>/);
    expect(paywall).not.toMatch(/plusBenefits\(/);
    // Later rows sit under the “Coming later” heading, so they never read as something a member gets today.
    expect(paywall).toMatch(/t\("plus:compare\.laterTitle"\)/);
  });
  test("a row that is not promised today carries the Coming later tag, and is the only kind that may stay unbuilt with Plus on", () => {
    for (const r of comparisonRows()) {
      if (laterComparisonRows().includes(r.id)) {
        expect(r.tag).toBe("Coming later");
        expect(r.built).toBe(false);
      } else {
        expect(r.tag).toBeNull();
      }
    }
  });
  test("a later row has no entry point, preview or button anywhere in the app", () => {
    const later = laterComparisonRows();
    expect(later).toEqual(["wearables"]);
    const hits = files(join(import.meta.dir, "../src"))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => /\bwhoop\b|\boura\b|\bwearables\b/i.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});

// Training-day targets are free today and stay free until the owner says otherwise: no screen that shows them asks
// about Plus.
describe("training-day targets are not gated", () => {
  test("the screens and data that read them never ask about Plus", () => {
    const src = join(import.meta.dir, "../src");
    const users = files(src).filter((f) => /\.(ts|tsx)$/.test(f)).filter((f) => /trainingAndRestTargets|profileDayTargets/.test(readFileSync(f, "utf8")));
    expect(users.length).toBeGreaterThan(0);
    for (const f of users) expect(readFileSync(f, "utf8")).not.toMatch(/usePlusStanding|usePlusOffer|plus-offers|FEATURES\.plus|hasPlus/);
  });
});
