// Every account a test or a simulator run makes is marked test data, so anything it writes that is held for
// moderation is logged and never emailed to the team (alertDelivery in packages/core/src/moderation.ts).
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const api = join(import.meta.dir, "..");
const makers = [
  ...readdirSync(join(api, "tests")).filter((f) => /\.ts$/.test(f) && !f.endsWith(".test.ts")).map((f) => join("tests", f)),
  join("scripts", "sim-user.ts"),
];

describe("test accounts are marked test data", () => {
  test("finds the live tests", () => expect(makers.length).toBeGreaterThanOrEqual(8));
  for (const file of makers) {
    const text = readFileSync(join(api, file), "utf8");
    const calls = [...text.matchAll(/auth\.admin\.createUser\(\{([\s\S]*?)\}\);?/g)];
    if (!calls.length) continue;
    test(file, () => {
      for (const [, args] of calls) expect(args).toMatch(/app_metadata: (TEST_DATA|\{ \.\.\.TEST_DATA[,}])/);
    });
  }

  test("the demo member and the alert setup check are real accounts", () => {
    for (const file of [join("scripts", "seed.ts"), join("scripts", "admin.ts")]) expect(readFileSync(join(api, file), "utf8")).not.toContain("TEST_DATA");
  });

  test("the squad function decides by alertDelivery and reads the author's app_metadata", () => {
    const root = join(api, "..", "..", "supabase", "functions");
    const alerts = readFileSync(join(root, "_shared", "alerts.ts"), "utf8");
    const common = readFileSync(join(root, "squad", "common.ts"), "utf8");
    expect(alerts).toMatch(/alertDelivery\(\{ backEndUrl: Deno\.env\.get\("SUPABASE_URL"\), testData: opts\.testData \}\) === "log"/);
    expect(common).toContain("isTestData(author.data.user?.app_metadata)");
  });
});
