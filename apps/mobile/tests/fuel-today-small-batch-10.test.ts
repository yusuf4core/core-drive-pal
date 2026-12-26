// Small batch 10 (rules in core: packages/core/tests/fuel-today-small-batch-10.test.mjs). These pin how the app uses
// them: the Added message's route values and the toast's motion. The rows it keeps clear of are pinned in
// fuel-badges-forms-follow-ups.test.ts, and the check-in line on Today in follow-ups-22.test.ts.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("the Added message", () => {
  test("the water sheet holds the route's values to the window", () => {
    expect(read("app/log/water.tsx")).toContain("return waterSheetClearOf(params, useWindowDimensions().height);");
  });

  test("the toast's motion comes from core and follows Reduce Motion", () => {
    const toast = read("ui/Toast.tsx");
    expect(toast).toContain("const still = useReduceMotion();");
    expect(toast).toContain("entering={{ rise: FadeInDown.duration(200), fade: FadeIn.duration(200), none: undefined }[toastMotion({ placed: !!toast.clearOf, measured: !!toast.measure, still })]}");
    expect(toast).toContain("exiting={{ rise: FadeOutDown.duration(160), fade: FadeOut.duration(160), none: undefined }[toastMotion({ placed: !!toast.clearOf, measured: !!toast.measure, still })]}");
  });
});
