import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The plan editor screen gets everything that depends on the member's age from one pure call, editorChecks(prog, age)
// in packages/core/src/plan-editor.ts, and Save from saveCheck. Their behaviour is tested in core
// (plan-editor-under-18.test.mjs), including that nothing changes from 18. editorChecks takes the age with no default,
// so dropping it fails the typecheck. These tests pin that the screen uses those results and nothing else: no age of its
// own, no stepper bound of its own and no save that skips saveCheck. The template editor, which is not a plan, keeps the
// steppers' limits from before.
const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");
const edit = src("app/plan/edit.tsx");
const editing = src("components/train/PlanEditing.tsx");

describe("plan editor under-18 wiring", () => {
  it("reads the age from the profile, null until it is read", () => {
    expect(edit).toContain("const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;");
  });

  it("works out every age-dependent result once, from the profile's age", () => {
    expect(edit.match(/editorChecks\(/g)).toHaveLength(1);
    expect(edit).toContain("editorChecks(prog, age)");
    expect(edit).toContain("const errors = checks?.errors ?? [];");
    expect(edit).toContain("const warnings = checks?.warnings ?? [];");
    // No rule called on the side, where an age could be left out.
    expect(edit).not.toMatch(/\b(planErrors|planWarnings|sessionMinutes|sessionTooLong|exerciseLimits|estimateSessionMinutes)\(/);
  });

  it("gives each session card the same checks, for its time, its colour and its steppers", () => {
    expect(edit).toContain("<DayCard key={day.id} day={day} checks={checks} ");
    expect(edit).not.toMatch(/<DayCard[^>]*\bage=/);
    expect(edit).toContain("const time = checks.session(day);");
    expect(edit).toContain('tone={time.tooLong ? "danger" : "muted"}');
    expect(edit).toContain("estimateSessionMinutes: time.minutes }");
    expect(edit).toContain("limitsFor={checks.limits}");
  });

  it("saves only when saveCheck says so: a reason to fix stops it, and an unknown age waits for the profile", () => {
    const submit = edit.slice(edit.indexOf("const submit = () => {"), edit.indexOf("const cancel = () => {"));
    expect(submit).toContain("const next = saveCheck(checks);");
    expect(submit).toContain('if (next === "fix") return haptic.warning();');
    expect(submit).toMatch(/if \(next === "wait"\) \{\s*void profile\.refetch\(\);\s*return toast\(tx\("plan:planEditor\.oneMomentTryAgain"\)\);\s*\}/);
    // The save call comes after both checks.
    expect(submit.indexOf("save.mutate(")).toBeGreaterThan(submit.indexOf('if (next === "wait")'));
    expect(submit).not.toMatch(/errors\.length/);
  });

  it("sets every stepper's bounds from stepperBounds, with no number of its own", () => {
    expect(editing).toContain("limits={limitsFor?.(e) ?? LIMITS}");
    expect(editing).toContain("const b = stepperBounds(e, limits);");
    const row = editing.slice(editing.indexOf("function ExerciseRow("), editing.indexOf("export function MiniStepper("));
    const steppers = row.match(/<MiniStepper [\s\S]*?\/>/g) ?? [];
    expect(steppers).toHaveLength(5);
    for (const s of steppers) expect(s).toMatch(/min=\{b\.(sets|reps|restSec|rir)\[0\]\} max=\{b\.\1\[1\]\}/);
  });

  it("leaves the template editor on the limits from before", () => {
    expect(src("app/templates/[id].tsx")).not.toContain("limitsFor");
  });
});
