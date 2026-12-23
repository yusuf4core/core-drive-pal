// Plan editor extras are a big design change waiting for the owner: the flag stays off until approved, and with it
// off the editor is main's for every way in. The three pieces the editor draws are called for real (their app parts
// stood in for), with the flag off and on, so a piece that draws whatever the flag says fails here.
import { describe, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { blankPlan } from "@4core/core/plan-editor";

const SRC = join(import.meta.dir, "..", "src");
const src = (p: string) => readFileSync(join(SRC, p), "utf8");
const flags = { planEditorExtras: false };
const reads: string[] = [];
const read = (name: string) => () => {
  reads.push(name);
  return { data: undefined, isPending: true };
};
const nothing = () => null;

mock.module("@/lib/features", () => ({ FEATURES: flags }));
mock.module("@/data/queries", () => ({ useProfile: read("profile"), useActivePlan: read("plan") }));
mock.module("@/lib/prefs", () => ({ useWeekSetting: () => (reads.push("week"), { weekStart: "monday", weekStartSince: null }) }));
mock.module("@/lib/plan-extras-hint", () => ({ usePlanExtrasHint: () => (reads.push("hint"), true), dismissPlanExtrasHint: nothing }));
mock.module("@/lib/plan-draft", () => ({ updateDraft: () => reads.push("draft") }));
mock.module("@/lib/haptics", () => ({ haptic: { success: nothing, warning: nothing } }));
mock.module("@/ui", () => ({ useToast: () => nothing }));
mock.module("./PlanEditorExtrasViews", () => ({ CopyDayButtonView: nothing, CopyDaySheetView: nothing, ExtrasHintView: nothing, SetsAWeekView: nothing }));
mock.module("@/components/train/PlanEditorExtrasViews", () => ({ CopyDayButtonView: nothing, CopyDaySheetView: nothing, ExtrasHintView: nothing, SetsAWeekView: nothing }));

const { CopyDay, PlanExtrasHint, PlanSetsBars } = await import("../src/components/train/PlanEditorExtras");
const plan = blankPlan("p");
const day = plan.days[0]!;

describe("with the flag off, the plan editor is main's", () => {
  test("FEATURES.planEditorExtras is off in the app", () => {
    expect(src("lib/features.ts")).toMatch(/\bplanEditorExtras: false,/);
  });

  test("the hint, the bars and Copy to another day draw nothing and read nothing", () => {
    flags.planEditorExtras = false;
    reads.length = 0;
    expect(PlanExtrasHint()).toBe(null);
    expect(PlanSetsBars({ programme: plan })).toBe(null);
    expect(CopyDay({ programme: plan, day })).toBe(null);
    expect(reads).toEqual([]);
  });

  test("with the flag on, each draws (so the test above tests something)", () => {
    flags.planEditorExtras = true;
    expect(PlanExtrasHint()).not.toBe(null);
    expect(PlanSetsBars({ programme: plan })).not.toBe(null);
    expect(CopyDay({ programme: plan, day })).not.toBe(null);
    flags.planEditorExtras = false;
  });
});

test("the editor reaches the extras only through the flagged pieces, once each", () => {
  const editor = src("app/plan/edit.tsx");
  expect(editor).toContain('import { CopyDay, PlanExtrasHint, PlanSetsBars } from "@/components/train/PlanEditorExtras";');
  expect(editor.match(/<PlanExtrasHint \/>/g)?.length).toBe(1);
  expect(editor.match(/<PlanSetsBars /g)?.length).toBe(1);
  expect(editor.match(/<CopyDay /g)?.length).toBe(1);
  expect(editor).not.toContain("PlanEditorExtrasViews");
  expect(editor).not.toContain("plan-editor-extras");
});

test("no member-facing screen or link reaches the extras another way", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(join(SRC, dir), { withFileTypes: true })) {
      const rel = join(dir, e.name);
      if (e.isDirectory()) walk(rel);
      else if (/\.tsx?$/.test(e.name)) files.push(rel);
    }
  };
  walk(".");
  const users = files.filter((f) => /PlanEditorExtras|plan-editor-extras|plan-extras-hint/.test(src(f)));
  // The editor, the flagged pieces, their views and the hint store, and the development preview (which redirects home
  // in a release build).
  expect(users.sort()).toEqual(["app/dev/plan-editor-extras.tsx", "app/plan/edit.tsx", "components/train/PlanEditorExtras.tsx", "components/train/PlanEditorExtrasViews.tsx", "lib/features.ts", "lib/plan-extras-hint.ts"].sort());
  expect(src("app/dev/plan-editor-extras.tsx")).toContain('if (!__DEV__) return <Redirect href="/" />;');
  // No new route a link could open: the only route is the development preview.
  expect(readdirSync(join(SRC, "app", "plan")).sort()).toEqual(readdirSync(join(SRC, "app", "plan")).filter((f) => !/extras|copy|sets/i.test(f)).sort());
});
