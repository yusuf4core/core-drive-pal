// A typed weight was lost or saved wrong: ticking while the field was focused saved the old weight, the typed text
// carried on to the next set, and Android Back dropped it. The rules are core typed-field.ts (tested there); this
// keeps the logger on them, with no second place holding a typed number.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
const stepper = logger.slice(logger.indexOf("function Stepper("), logger.indexOf("const SET_ROW_MIN"));

describe("the logger saves what the member types", () => {
  test("each keystroke goes through typeInto and is saved at once", () => {
    expect(stepper).toContain("onChangeText={type}");
    expect(stepper).toContain("const next = typeInto(owner, raw, decimals);");
    expect(stepper).toContain("const commit = toCommit(next, saved);");
    expect(stepper).toContain("if (commit !== null) onChange(commit);");
    expect(stepper).toContain("const shown = fieldText(typed, owner, saved,");
  });

  test("nothing waits for the field to lose focus", () => {
    expect(stepper).toContain("onEndEditing={() => setTyped(null)}");
    expect(logger).not.toMatch(/onEndEditing=\{\(e\)/);
    expect(logger).not.toMatch(/onBlur=/);
  });

  test("one typed value, in the Stepper only, owned by its set", () => {
    expect(logger.match(/useState<Typed \| null>/g)?.length).toBe(1);
    expect(logger.match(/useState<string \| null>/g) ?? []).toHaveLength(0);
    expect(logger).toContain("<SetControls key={set.id}");
    expect(logger).toContain("owner={`${s.id}:weight`}");
    expect(logger).toContain("owner={`${s.id}:reps`}");
  });

  test("no quarter-pound snapping: the unit's own precision", () => {
    expect(logger).not.toContain("Math.round(n * 4) / 4");
    expect(logger).toContain("decimals={liftDecimals(unit)}");
    expect(logger).toContain("decimals={0}");
  });

  test("+ and − drop the typed text and step from the saved value", () => {
    expect(stepper).toContain("setTyped(null); onChange(Math.max(0, Math.round((value + dir * step) * 100) / 100));");
  });
});
