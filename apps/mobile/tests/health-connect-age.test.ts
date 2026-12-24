// Body fat is never read from Health Connect for an under 18 (healthConnectReads(age) leaves it out). That holds only
// if the phone passes the member's real age to every ask and every read. A hard-coded adult age would pass every other
// test, so each call is pinned here: the hooks render native modules and the API, so this checks the source.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { healthConnectReads } from "@4core/core/activity-sources";
import { ageOn } from "@4core/core/game-replay";

const src = readFileSync(join(import.meta.dir, "../src/data/connections.ts"), "utf8");
/** The arguments of every call to `name`, leaving out its own definition. */
const calls = (name: string) => [...src.matchAll(new RegExp(`(?<!function )\\b${name}\\(([^()]*(?:\\([^()]*\\)[^()]*)*)\\)`, "g"))].map((m) => m[1]!.split(",").map((a) => a.trim()));

describe("Health Connect on the phone reads with the member's real age", () => {
  test("the age comes from the member's date of birth", () => {
    expect(src).toMatch(/function useAge\(\) \{\n {2}const dob = useProfile\(\)\.data\?\.date_of_birth \?\? null;\n {2}const ref = useRef\(0\);\n {2}ref\.current = ageOn\(dob, Date\.now\(\)\);/);
  });

  test("connecting, syncing now and syncing on open all pass it to the read", () => {
    const imports = calls("importFromHealthConnect");
    // Connect, Sync now, and the sync on open.
    expect(imports).toHaveLength(3);
    for (const args of imports) expect(args[1]).toBe("age.current");
    expect(imports.filter((a) => a[0] === "hc.lastSyncedAt")).toHaveLength(2);
  });

  test("the hooks that read take the age from useAge, not a number", () => {
    expect(src.match(/const age = useAge\(\);/g)).toHaveLength(2);
    expect(src).not.toMatch(/importFromHealthConnect\([^)]*,\s*\d/);
  });

  test("the permission ask uses it too, and the read passes it on", () => {
    expect(calls("requestHealthConnect").map((a) => a[0])).toEqual(["age.current"]);
    // It now also says whether anything came in (Promise<boolean>), for the empty state on connecting.
    expect(src).toMatch(/async function importFromHealthConnect\(lastSyncedAt: string \| null, age: number\): Promise<boolean> \{[\s\S]*?readHealthConnect\(age, /);
  });

  test("which is what keeps body fat out for a 16 year old", () => {
    const sixteen = ageOn("2010-06-01", Date.parse("2026-12-24T12:00:00Z"));
    expect(sixteen).toBe(16);
    expect(healthConnectReads(sixteen)).not.toContain("BodyFat");
    expect(healthConnectReads(30)).toContain("BodyFat");
  });
});
