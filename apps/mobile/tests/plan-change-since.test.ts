// The fewer-days suggestion (bigChange in packages/core/src/adaptive-training.ts) only judges weeks on the plan. The
// app must pass the day the active plan was made as `since`, so a new member is never told they missed weeks they
// never had. Found by a first-time-member test on 23 December 2026, on a branch made before this was in place.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const body = readFileSync(join(import.meta.dir, "..", "src/data/body.ts"), "utf8");

describe("the fewer-days suggestion knows when the plan began", () => {
  test("since is the active plan’s creation day", () => {
    expect(body).toMatch(/const since = plan\.data\?\.plan\.created_at \? localDateKey\(new Date\(plan\.data\.plan\.created_at\)\) : null;/);
  });

  test("every bigChange call passes it", () => {
    const calls = body.match(/bigChange\(\{[^}]*\}\)/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call).toMatch(/\bsince\b/);
  });
});
