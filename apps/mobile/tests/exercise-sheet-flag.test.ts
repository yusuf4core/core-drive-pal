// The exercise sheet is a big design change waiting for the owner: FEATURES.exerciseSheet stays off until approved, and
// with it off the app is main's for every way in. Where a tap goes is pure (exerciseOpenTarget in core, tested over every
// exercise in packages/core/tests/exercise-sheet-view.test.mjs); here each screen's gate is pinned to its exact lines,
// the flag first, and the real flag object is switched for a test and put back. Also: the sheet reads its words only
// from core, the Plus place is empty, and the figure changes in exactly two places when PR #74 lands.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { exerciseOpenTarget, nameOpensSheet } from "@4core/core/exercise-sheet-view";
import { APPROVED_FIGURES } from "@4core/core/exercise-sheet";
import { EXERCISES } from "@4core/core/exercises";
import { FEATURES } from "../src/lib/features";
import { SHEET_FIGURE_IMAGES } from "../src/lib/exercise-sheet-figures";

const src = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");
const flags = FEATURES as { exerciseSheet: boolean };
function withFlag(on: boolean, run: () => void) {
  flags.exerciseSheet = on;
  try {
    run();
  } finally {
    flags.exerciseSheet = false;
  }
}
const body = (file: string, signature: string) => {
  const text = src(file);
  const at = text.indexOf(signature);
  expect(at).toBeGreaterThan(-1);
  const open = at + signature.length;
  return text.slice(open, text.indexOf("\n}\n", open)).trim();
};

describe("with the flag off, the app is main's", () => {
  test("FEATURES.exerciseSheet is off", () => {
    expect(src("lib/features.ts")).toMatch(/\bexerciseSheet: false,/);
    expect(FEATURES.exerciseSheet).toBe(false);
  });

  test("every tap goes where main sends it, read from the real flag", () => {
    for (const ex of EXERCISES) {
      expect(exerciseOpenTarget(ex.id, ex.name, FEATURES.exerciseSheet, { key: "e1" })?.pathname ?? "/library/[id]").toBe("/library/[id]");
      expect(nameOpensSheet(ex.id, ex.name, FEATURES.exerciseSheet)).toBe(false);
    }
    // The page the screen found is pushed as it is, never worked out again from the name (pageOpenTarget in core).
    expect(body("lib/open-exercise.ts", "export function openExercise(pageId: string, workout?: { key: string }): void {")).toBe(
      "router.push(pageOpenTarget(pageId, FEATURES.exerciseSheet, workout) as Parameters<typeof router.push>[0]);",
    );
  });

  test("the logger's name is plain text and its hint reads nothing unless the name opens the sheet", () => {
    const logger = src("app/logger/index.tsx");
    expect(logger).toContain("const opensSheet = nameOpensSheet(e.exerciseId, e.name, FEATURES.exerciseSheet);");
    expect(logger).toContain('{opensSheet ? <ExerciseNameButton e={e} onOpen={hintSeen} /> : <Text variant="heading">{liveExerciseTitle(e)}</Text>}');
    expect(logger).toContain("useExerciseSheetHint(opensSheet && focused(w).exercise?.key === e.key && sheetHintMayShow(e))");
    // The session preview's info mark shows only when the name opens the sheet (the flag on).
    const preview = src("app/session/[dayId].tsx");
    expect(preview).toContain("nameOpensSheet(e.exerciseId, e.name, FEATURES.exerciseSheet) ? <InfoMark size={14} /> : null");
    expect(logger).toContain("{hint ? <SheetHint onDismiss={hintSeen} /> : null}");
    // The hint hook reads and writes nothing while it is off.
    const hint = src("lib/exercise-sheet-hint.ts");
    expect(hint).toContain("if (!on || !uid) return;");
    expect(hint).toContain("if (on) markExerciseSheetHintSeen(uid);");
  });

  test("How to do it hides the logger's hint too, and the sheet hides it everywhere at once", () => {
    const logger = src("app/logger/index.tsx");
    expect(logger).toContain("onPress={() => exerciseOptions(w, e, hintSeen)}");
    expect(logger).toContain("sheetHintSeen();\n      openExercise(pick.pageId, { key: e.key });");
    const hint = src("lib/exercise-sheet-hint.ts");
    // Marking it seen tells every header showing it, before saving.
    expect(hint).toContain("for (const hide of listeners) hide(uid);");
    expect(src("components/exercise-sheet/ExerciseSheetScreen.tsx")).toContain('if (mode === "swap") hintSeen();');
  });

  test("the exercise page is today's page: the flag first, before any read", () => {
    expect(body("app/library/[id].tsx", "export default function ExerciseRoute() {")).toBe(
      "if (!FEATURES.exerciseSheet) return <ExerciseScreen />;\n  return <ExerciseSheetPage fallback={<ExerciseScreen />} />;",
    );
  });

  test("the sheet's own route goes home before any read", () => {
    expect(body("app/exercise/[id].tsx", "export default function ExerciseSheetRoute() {")).toBe(
      "// The flag first, before any read: with it off the route goes home and nothing loads.\n  if (!FEATURES.exerciseSheet) return <Redirect href=\"/\" />;\n  return <ExerciseSheetScreen presentation=\"sheet\" />;",
    );
  });
});

describe("with the flag on", () => {
  test("a launch exercise's name and How to do it open the sheet, with its place in the workout", () => {
    withFlag(true, () => {
      const ex = EXERCISES.find((e) => e.id === "bench-press")!;
      expect(nameOpensSheet(ex.id, ex.name, FEATURES.exerciseSheet)).toBe(true);
      expect(exerciseOpenTarget(ex.id, ex.name, FEATURES.exerciseSheet, { key: "e1" })).toEqual({ pathname: "/exercise/[id]", params: { id: "bench-press", key: "e1" } });
    });
  });

  test("a not-for-launch exercise keeps today's page, from a workout and from the page", () => {
    withFlag(true, () => {
      const ex = EXERCISES.find((e) => e.id === "door-frame-row")!;
      expect(exerciseOpenTarget(ex.id, ex.name, FEATURES.exerciseSheet)?.pathname).toBe("/library/[id]");
    });
    expect(src("components/exercise-sheet/ExerciseSheetScreen.tsx")).toContain('if (!isForLaunch(id ?? "")) return fallback;');
  });
});

describe("the sheet only draws", () => {
  const files = ["components/exercise-sheet/ExerciseSheetContent.tsx", "components/exercise-sheet/ExerciseSheetView.tsx", "components/exercise-sheet/SheetFigure.tsx"];
  test("its words come from core, never typed in the view", () => {
    for (const f of files) {
      const text = src(f);
      expect(text).not.toMatch(/\bt\(["']/);
      expect(text).not.toMatch(/>\s*[A-Z][a-z]+[^<{]*</);
    }
  });
  test("Swap goes through the logger's own swap, and Plus code is never imported", () => {
    const screen = src("components/exercise-sheet/ExerciseSheetScreen.tsx");
    expect(screen).toContain("updateLive((w) => swapExercise(w, key, next, ctx.history));");
    for (const f of [...files, "components/exercise-sheet/ExerciseSheetScreen.tsx"]) expect(src(f)).not.toMatch(/from "[^"]*(plus|purchases)[^"]*"/i);
  });
  test("the Plus progress insights have one named, empty place after Your history", () => {
    const content = src("components/exercise-sheet/ExerciseSheetContent.tsx");
    const at = content.indexOf("PLUS_PROGRESS_INSIGHTS");
    expect(at).toBeGreaterThan(content.indexOf("<HistorySection"));
    expect(at).toBeLessThan(content.indexOf("sheet.sheetHeadings.alternatives"));
    expect(content.match(/PLUS_PROGRESS_INSIGHTS/g)?.length).toBe(1);
  });
});

describe("the exercise page with the flag on keeps what today's page has", () => {
  const screen = () => src("components/exercise-sheet/ExerciseSheetScreen.tsx");
  test("from a collection, the back button shows only its arrow, on the page only (as library/[id].tsx does)", () => {
    expect(screen()).toContain('const back = presentation === "page" && FEATURES.collections && params.from === "collection" ? ({ headerBackButtonDisplayMode: "minimal" } as const) : {};');
    expect(screen()).toContain("<Stack.Screen options={{ title: sheet.name, ...back }} />");
    expect(screen()).toContain('<Stack.Screen options={{ title: t("screens:library.id.exercise"), ...back }} />');
    // The collection opens the page with from: "collection", which the sheet page reads.
    expect(src("app/collections/[id].tsx")).toContain('router.push({ pathname: "/library/[id]", params: { id: item.exerciseId, from: "collection" } })');
  });
  test("Add your own cues, outside a workout, opening the same editor as today's page", () => {
    expect(screen()).toContain('{...(mode === "browse" ? { onAddOwnCues: () => router.push({ pathname: "/library/new", params: { id: sheet.id } }) } : {})}');
    expect(src("app/library/[id].tsx")).toContain('router.push({ pathname: "/library/new", params: { id: ex.id } })');
  });
});

describe("figures arrive in two places", () => {
  test("today nothing is approved and the app has no pictures, so every sheet shows the placeholder", () => {
    expect(Object.keys(APPROVED_FIGURES)).toEqual([]);
    expect(Object.keys(SHEET_FIGURE_IMAGES)).toEqual([]);
  });
  test("the sheet reads the figure through core's slot and the app's picture map only", () => {
    const screen = src("components/exercise-sheet/ExerciseSheetScreen.tsx");
    expect(screen).toContain("figure={sheetFigure(sheet, { body, scheme }, hasSheetFigureImage, reduceMotion)}");
    expect(screen).toContain("images={SHEET_FIGURE_IMAGES}");
    expect(src("components/exercise-sheet/SheetFigure.tsx")).not.toContain("exercise-figure-images");
  });
});
