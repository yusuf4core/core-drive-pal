import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The plan editor screen passes the member's age to every under-18 rule in packages/core/src/plan-editor.ts, and the
// template editor, which is not a plan, keeps the steppers' limits from before. The rules are tested in core
// (plan-editor-under-18.test.mjs), including that nothing changes from 18.
const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("plan editor under-18 wiring", () => {
  const edit = src("app/plan/edit.tsx");

  it("reads the age from the profile, null while it loads", () => {
    expect(edit).toContain("const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;");
  });

  it("checks the plan with the age, so a blocked save says why in Before you save", () => {
    expect(edit).toContain("planErrors(prog, age)");
    expect(edit).toContain("planWarnings(prog, age)");
    expect(edit).not.toMatch(/planErrors\(prog\)|planWarnings\(prog\)/);
  });

  it("shows each session's time with the age, red while it is over the limit", () => {
    expect(edit).toContain("sessionMinutes(day, age)");
    expect(edit).toContain('tone={sessionTooLong(day, age) ? "danger" : "muted"}');
    expect(edit).not.toContain("estimateSessionMinutes(");
  });

  it("gives the steppers the under-18 limits", () => {
    expect(edit).toContain("limitsFor={(e) => exerciseLimits(e, age)}");
    const editing = src("components/train/PlanEditing.tsx");
    expect(editing).toContain("limits={limitsFor?.(e) ?? LIMITS}");
    // Every stepper reads the row's limits, none the fixed ones.
    expect(editing).not.toMatch(/min=\{LIMITS\.|max=\{LIMITS\./);
  });

  it("leaves the template editor on the limits from before", () => {
    expect(src("app/templates/[id].tsx")).not.toContain("limitsFor");
  });
});
