import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The plan save's wiring that the hook test (components/plan-save.test.tsx) cannot see.
const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");

describe("the plan save after sign-in", () => {
  const hook = read("lib/use-save-onboarding.ts");
  const layout = read("app/_layout.tsx");

  test("runs through usePlanSave, and the answers are cleared only after a save that went through", () => {
    expect(hook).toContain("usePlanSave({ due, uid, run })");
    expect(hook).toContain("saveOnboarding(db, answers, { localDay: localDateKey() }).then(() => finish())");
    expect(hook.match(/finish\(\)/g)).toHaveLength(1);
  });

  test("the root layout shows the failure with Retry first, then “Saving your plan” or the plan step's spinner", () => {
    const failed = layout.indexOf("} else if (save.failed) {");
    const saving = layout.indexOf('} else if (!booting && (save.saving || step === "plan")) {');
    expect(failed).toBeGreaterThan(-1);
    expect(saving).toBeGreaterThan(failed);
    expect(layout).toContain("onRetry={save.retry}");
  });

  test("sign-in is untouched: auth signs a gone account out by its own check", () => {
    expect(read("lib/auth.tsx")).toContain("error.status === 401 || error.status === 403 || /does not exist|not found/i.test(error.message)");
  });
});
