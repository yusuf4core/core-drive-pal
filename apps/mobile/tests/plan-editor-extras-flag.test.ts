// Plan editor extras are a big design change waiting for the owner: the flag stays off until approved, and with it
// off the editor is main's for every way in. The four pieces the editor draws are called for real (their app parts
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

// The real hint store, imported before anything stands in for it, with the phone's storage watched: importing it
// (which the editor does, with the flag off) must not read the phone.
const storage: string[] = [];
mock.module("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async (k: string) => (storage.push(`getItem ${k}`), null), setItem: async (k: string) => (storage.push(`setItem ${k}`), undefined) },
}));
// Taken out now: mock.module below swaps the module's exports in place for the rest of the file.
const realHint = { ...(await import("../src/lib/plan-extras-hint")) };

mock.module("@/lib/features", () => ({ FEATURES: flags }));
mock.module("@/lib/auth", () => ({ useAuth: () => (reads.push("auth"), { session: null }) }));
mock.module("@/data/queries", () => ({ useProfile: read("profile"), useActivePlan: read("plan") }));
mock.module("@/lib/prefs", () => ({ useWeekSetting: () => (reads.push("week"), { weekStart: "monday", weekStartSince: null }) }));
mock.module("@/lib/plan-extras-hint", () => ({ usePlanExtrasHint: () => (reads.push("hint"), true), dismissPlanExtrasHint: nothing }));
const draftNow: { current: { kind: "plan"; programme: ReturnType<typeof blankPlan>; dirty: boolean } | null } = { current: null };
const updates: string[] = [];
mock.module("@/lib/plan-draft", () => ({
  getDraft: () => draftNow.current,
  updateDraft: (change: (p: ReturnType<typeof blankPlan>) => ReturnType<typeof blankPlan>) => {
    reads.push("draft");
    updates.push("update");
    if (draftNow.current) draftNow.current = { ...draftNow.current, programme: change(draftNow.current.programme), dirty: true };
  },
}));
mock.module("@/lib/motion", () => ({ useReduceMotion: () => (reads.push("motion"), false) }));
mock.module("react-native", () => ({ View: "View", useWindowDimensions: () => (reads.push("window"), { height: 800, width: 400, fontScale: 1 }) }));
mock.module("@/lib/haptics", () => ({ haptic: { success: nothing, warning: nothing } }));
mock.module("@/ui", () => ({ useToast: () => nothing }));
mock.module("./PlanEditorExtrasViews", () => ({ CopyDayButtonView: nothing, CopyDaySheetView: nothing, ExtrasHintView: nothing, SetsAWeekView: nothing }));
mock.module("@/components/train/PlanEditorExtrasViews", () => ({ CopyDayButtonView: nothing, CopyDaySheetView: nothing, ExtrasHintView: nothing, SetsAWeekView: nothing }));

const { CopiedHere, CopyDay, PlanExtrasHint, PlanSetsBars, placeCopy } = await import("../src/components/train/PlanEditorExtras");
const plan = blankPlan("p");
const day = plan.days[0]!;
const editor = { programme: plan, age: null, scroll: { current: null } };

describe("with the flag off, the plan editor is main's", () => {
  test("FEATURES.planEditorExtras is off in the app", () => {
    expect(src("lib/features.ts")).toMatch(/\bplanEditorExtras: false,/);
  });

  test("the hint, the bars and Copy to another day draw nothing and read nothing", () => {
    flags.planEditorExtras = false;
    reads.length = 0;
    expect(PlanExtrasHint()).toBe(null);
    expect(PlanSetsBars({ programme: plan, age: null })).toBe(null);
    expect(CopyDay({ editor, day })).toBe(null);
    expect(CopiedHere({ editor, day })).toBe(null);
    expect(reads).toEqual([]);
  });

  test("the hint store does not read the phone when it is imported, only when the hint is used", () => {
    expect(typeof realHint.usePlanExtrasHint).toBe("function");
    expect(storage).toEqual([]);
  });

  test("the hint is remembered per member, keyed by their account id, so a second member on the phone sees it once", () => {
    expect(storage).toEqual([]);
    realHint.dismissPlanExtrasHint(null);
    expect(storage).toEqual([]);
    realHint.dismissPlanExtrasHint("member-a");
    expect(storage).toEqual(["setItem fourcore-plan-extras-hint:member-a"]);
    expect(realHint.planExtrasHintKey("member-b")).not.toBe(realHint.planExtrasHintKey("member-a"));
    storage.length = 0;
  });

  test("with the flag on, each draws (so the test above tests something)", () => {
    flags.planEditorExtras = true;
    expect(PlanExtrasHint()).not.toBe(null);
    expect(PlanSetsBars({ programme: plan, age: null })).not.toBe(null);
    expect(CopyDay({ editor, day })).not.toBe(null);
    expect(CopiedHere({ editor, day })).not.toBe(null);
    flags.planEditorExtras = false;
  });
});

describe("a copy changes the draft only when it is made", () => {
  test("a refused copy leaves the draft as it was, not marked as changed", () => {
    const p = blankPlan("d");
    draftNow.current = { kind: "plan", programme: p, dirty: false };
    updates.length = 0;
    // Monday onto Monday, and an empty session: both refused.
    expect(placeCopy(p.days[0]!.id, 1, 30)?.ok).toBe(false);
    expect(updates).toEqual([]);
    expect(draftNow.current.dirty).toBe(false);
    expect(draftNow.current.programme).toBe(p);
  });

  test("a copy that is made goes on the draft once", async () => {
    const { addPlanExercise } = await import("@4core/core/plan-editor");
    const { exerciseById } = await import("@4core/core/exercises");
    const p = addPlanExercise(blankPlan("d"), "d-d1", exerciseById("bench-press")!);
    draftNow.current = { kind: "plan", programme: p, dirty: false };
    updates.length = 0;
    const r = placeCopy("d-d1", 2, 30);
    expect(r?.ok).toBe(true);
    expect(updates).toEqual(["update"]);
    expect(draftNow.current.programme.days.length).toBe(4);
    draftNow.current = null;
    expect(placeCopy("d-d1", 2, 30)).toBe(null);
  });
});

test("the editor's warnings line is main's; core gives each sentence once, so keys are safe", () => {
  const editor = src("app/plan/edit.tsx");
  expect(editor).toContain("const warnings = checks?.warnings ?? [];");
  expect(editor).toContain("{warnings.map((w) => <Text key={w}>{w}</Text>)}");
  // Main's own rule since #148 (planWarnings returns each sentence once); this branch adds no second dedupe.
  const core = readFileSync(join(SRC, "..", "..", "..", "packages", "core", "src", "plan-editor.ts"), "utf8");
  expect(core).toContain("warnings: planWarnings(p, age, opened ?? null),");
  expect(core).toContain("return [...new Set(shown)];");
  // main's opened line sits beside the extras prop.
  expect(editor).toContain("editorChecks(prog, age, opened)");
});

test("the editor reaches the extras only through the flagged pieces, once each, with its own age and scroll view", () => {
  const editor = src("app/plan/edit.tsx");
  expect(editor).toContain('import { CopiedHere, CopyDay, PlanExtrasHint, PlanSetsBars, type PlanExtrasEditor } from "@/components/train/PlanEditorExtras";');
  expect(editor).toContain("<CopiedHere editor={extras} day={day} />");
  expect(editor.match(/<CopiedHere /g)?.length).toBe(1);
  // main's scroll ref, unchanged; the extras are handed it and the age the under-18 checks use, not a second read.
  expect(editor).toContain("<KeyboardScroll ref={scrollRef} scrollEnabled={scroll}");
  expect(editor).toContain("const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;");
  expect(editor).toContain("extras={{ programme: prog, age, scroll: scrollRef }}");
  expect(editor).toContain("<PlanSetsBars programme={prog} age={age} />");
  expect(editor).toContain("<CopyDay editor={extras} day={day} />");
  expect(editor.match(/<PlanExtrasHint \/>/g)?.length).toBe(1);
  expect(editor.match(/<PlanSetsBars /g)?.length).toBe(1);
  expect(editor.match(/<CopyDay /g)?.length).toBe(1);
  expect(editor).not.toContain("PlanEditorExtrasViews");
  expect(editor).not.toContain("plan-editor-extras");
  expect(src("components/train/PlanEditorExtras.tsx")).not.toContain("useProfile");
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
