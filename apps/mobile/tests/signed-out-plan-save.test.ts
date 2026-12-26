import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The plan save after onboarding stays quiet for a gone account: the wiring the core rules cannot see.
const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");

describe("a plan save for a gone account is quiet", () => {
  const hook = read("lib/use-save-onboarding.ts");

  test("returns before logging or failing, and keeps the answers", () => {
    const quiet = hook.indexOf("if (quietSignOut(error)) return;");
    expect(quiet).toBeGreaterThan(-1);
    expect(quiet).toBeLessThan(hook.indexOf('console.error("Saving the plan failed"'));
    expect(quiet).toBeLessThan(hook.indexOf('setState("failed")'));
    // The answers are only cleared after a save that went through.
    expect(hook).toContain("saveOnboarding(db, answers, { localDay: localDateKey() }).then(() => finish())");
  });

  test("any other failure, offline included, still logs and shows the error screen", () => {
    expect(hook).toContain('console.error("Saving the plan failed", error);\n        setState("failed");');
  });

  test("sign-in is untouched: auth signs a gone account out by the same test", () => {
    expect(read("lib/auth.tsx")).toContain("error.status === 401 || error.status === 403 || /does not exist|not found/i.test(error.message)");
  });
});
