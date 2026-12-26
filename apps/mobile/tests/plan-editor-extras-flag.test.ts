// Plan editor extras are a big design change waiting for the owner: the flag stays off until approved, and with it
// off the editor is main's for every way in. Stand-ins for modules live only in tests/setup/native.tsx
// (tests/setup-guard.test.ts), and the pieces the editor draws load the back end and the router, which do not run
// under bun test. So each piece's flag gate is pinned to its exact lines (the flag first, before any read, and every
// read in an inner component), the copy is pinned the same way with its rules run for real from core, and the hint
// store is run for real with the phone's storage watched (spyOn, put back after each test).
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { addPlanExercise, blankPlan } from "@4core/core/plan-editor";
import { copyDay } from "@4core/core/plan-editor-extras";
import { exerciseById } from "@4core/core/exercises";

const SRC = join(import.meta.dir, "..", "src");
const src = (p: string) => readFileSync(join(SRC, p), "utf8");
const EXTRAS = "components/train/PlanEditorExtras.tsx";
/** The body of a function, from the brace that ends its signature to the closing brace at the start of a line. */
const body = (file: string, signature: string) => {
  const text = src(file);
  const at = text.indexOf(signature);
  expect(at).toBeGreaterThan(-1);
  const open = at + signature.length;
  return text.slice(open, text.indexOf("\n}\n", open)).trim();
};

// The phone's storage, watched: every read and write the hint store makes, by key.
const storage: string[] = [];
const watch = () => {
  storage.length = 0;
  return [
    spyOn(AsyncStorage, "getItem").mockImplementation(async (k: string) => (storage.push(`getItem ${k}`), null)),
    spyOn(AsyncStorage, "setItem").mockImplementation(async (k: string) => (storage.push(`setItem ${k}`), undefined)),
  ];
};
let spies: Array<{ mockRestore: () => void }> = [];
afterEach(() => {
  for (const s of spies) s.mockRestore();
  spies = [];
});

describe("with the flag off, the plan editor is main's", () => {
  test("FEATURES.planEditorExtras is off in the app", () => {
    expect(src("lib/features.ts")).toMatch(/\bplanEditorExtras: false,/);
  });

  test("the hint, the bars and Copy to another day draw nothing and read nothing: the flag comes before any read", () => {
    const gates: Array<[signature: string, inner: string]> = [
      ["export function PlanExtrasHint() {", "<Hint />"],
      ["export function PlanSetsBars({ programme, age }: { programme: Programme; age: number | null }) {", "<Bars programme={programme} age={age} />"],
      ["export function CopyDay({ editor, day }: { editor: PlanExtrasEditor; day: ProgrammeDay }) {", "<Copy editor={editor} day={day} />"],
      ["export function CopiedHere({ editor, day }: { editor: PlanExtrasEditor; day: ProgrammeDay }) {", "<Landing editor={editor} dayId={day.id} />"],
    ];
    const text = src(EXTRAS);
    for (const [signature, inner] of gates) {
      expect(body(EXTRAS, signature)).toBe(`if (!FEATURES.planEditorExtras) return null;\n  return ${inner};`);
      // The inner component, where every read is, is drawn from that one line only.
      expect(text.match(new RegExp(`${inner.split(" ")[0]}[\\s/>]`, "g"))?.length).toBe(1);
    }
    // The reads are in the inner components (so the gate above is what keeps them from running).
    expect(body(EXTRAS, "function Hint() {")).toContain("usePlanExtrasHint(uid)");
    expect(body(EXTRAS, "function Bars({ programme, age }: { programme: Programme; age: number | null }) {")).toContain("useActivePlan()");
    expect(body(EXTRAS, "function Copy({ editor, day }: { editor: PlanExtrasEditor; day: ProgrammeDay }) {")).toContain("useWeekSetting()");
    expect(body(EXTRAS, "function Landing({ editor, dayId }: { editor: PlanExtrasEditor; dayId: string }) {")).toContain("useWindowDimensions()");
  });

  test("the hint store does not read the phone when it is imported, only when the hint is used", async () => {
    spies = watch();
    const hint = await import("../src/lib/plan-extras-hint");
    expect(typeof hint.usePlanExtrasHint).toBe("function");
    expect(storage).toEqual([]);
    // No read at module load, whichever file imported it first.
    expect(src("lib/plan-extras-hint.ts").split("\n").filter((l) => /^(void )?AsyncStorage/.test(l))).toEqual([]);
  });

  test("the hint is remembered per member, keyed by their account id, so a second member on the phone sees it once", async () => {
    spies = watch();
    const hint = await import("../src/lib/plan-extras-hint");
    hint.dismissPlanExtrasHint(null);
    expect(storage).toEqual([]);
    hint.dismissPlanExtrasHint("member-a");
    expect(storage).toEqual(["setItem fourcore-plan-extras-hint:member-a"]);
    expect(hint.planExtrasHintKey("member-b")).not.toBe(hint.planExtrasHintKey("member-a"));
  });
});

describe("a copy changes the draft only when it is made", () => {
  test("placeCopy reads the draft as it is now, and writes it only for a copy that is made", () => {
    expect(body(EXTRAS, "export function placeCopy(dayId: string, weekday: number, age: number | null): CopyResult | null {")).toBe(
      "const draft = getDraft();\n  if (!draft) return null;\n  const r = copyDay(draft.programme, dayId, weekday, age, draft.kind === \"plan\" ? draft.opened : null);\n  if (r.ok) updateDraft(() => r.programme);\n  return r;",
    );
  });

  test("a refused copy is refused by core (Monday onto Monday, and an empty session)", () => {
    const p = blankPlan("d");
    expect(copyDay(p, p.days[0]!.id, 1, 30).ok).toBe(false);
    expect(copyDay(p, p.days[0]!.id, 2, 30).ok).toBe(false);
  });

  test("a copy that is made adds the session", () => {
    const p = addPlanExercise(blankPlan("d"), "d-d1", exerciseById("bench-press")!);
    const r = copyDay(p, "d-d1", 2, 30);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.programme.days.length).toBe(4);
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
  expect(editor).toContain("extras={{ programme: prog, opened, age, scroll: scrollRef }}");
  expect(editor).toContain("<PlanSetsBars programme={prog} age={age} />");
  expect(editor).toContain("<CopyDay editor={extras} day={day} />");
  expect(editor.match(/<PlanExtrasHint \/>/g)?.length).toBe(1);
  expect(editor.match(/<PlanSetsBars /g)?.length).toBe(1);
  expect(editor.match(/<CopyDay /g)?.length).toBe(1);
  expect(editor).not.toContain("PlanEditorExtrasViews");
  expect(editor).not.toContain("plan-editor-extras");
  expect(src("components/train/PlanEditorExtras.tsx")).not.toContain("useProfile");
});

/** The gate reads the app's own FEATURES: imported once from lib/features, never declared or imported a second way. */
export function featuresImportProblems(extras: string): string[] {
  const problems: string[] = [];
  if (extras.split('import { FEATURES } from "@/lib/features";').length - 1 !== 1) problems.push("FEATURES import");
  if (/\b(const|let|var|function|class)\s+FEATURES\b/.test(extras)) problems.push("local FEATURES");
  if (/\bFEATURES\s+as\b|\bas\s+FEATURES\b/.test(extras)) problems.push("renamed FEATURES");
  if ((extras.match(/^import[^\n]*\bFEATURES\b/gm) ?? []).length !== 1) problems.push("second FEATURES import");
  return problems;
}

/** The editor never reaches the hint store itself: the hint is used only inside the flagged PlanExtrasHint. */
export function editorHintProblems(editor: string): string[] {
  const problems: string[] = [];
  if (editor.includes("plan-extras-hint")) problems.push("imports plan-extras-hint");
  if (/usePlanExtrasHint|dismissPlanExtrasHint|planExtrasHintKey/.test(editor)) problems.push("uses the hint store");
  return problems;
}

test("the gates read the app's FEATURES, and the editor never calls the hint store outside them", () => {
  const extras = src(EXTRAS);
  const editor = src("app/plan/edit.tsx");
  expect(featuresImportProblems(extras)).toEqual([]);
  expect(editorHintProblems(editor)).toEqual([]);
  // Each check fails under the change it is there to catch.
  const local = extras.replace('import { FEATURES } from "@/lib/features";', "const FEATURES = { planEditorExtras: true } as const;");
  const shadow = extras.replace('import { FEATURES } from "@/lib/features";', 'import { FEATURES } from "@/lib/features";\nconst FEATURES = { planEditorExtras: true };');
  const other = extras.replace('import { FEATURES } from "@/lib/features";', 'import { FEATURES } from "./flags";');
  for (const mutant of [local, shadow, other]) {
    expect(mutant).not.toBe(extras);
    expect(featuresImportProblems(mutant).length).toBeGreaterThan(0);
  }
  const hintImport = `import { usePlanExtrasHint } from "@/lib/plan-extras-hint";\n${editor}`;
  expect(editorHintProblems(hintImport).length).toBeGreaterThan(0);
  const hintCall = editor.replace("export default", "const seen = usePlanExtrasHint;\nexport default");
  expect(hintCall).not.toBe(editor);
  expect(editorHintProblems(hintCall).length).toBeGreaterThan(0);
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
