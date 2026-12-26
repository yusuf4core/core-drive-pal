// The React Compiler memoises every component and hook it can compile. One it cannot compile is left as written, with
// no warning in the app: a screen silently draws everything again on every change (Fuel in #237, SheetScreen in
// small batch 12). This runs the compiler the app uses, with the options babel-preset-expo gives it, over every file
// in src (components, screens and hooks), and fails when a file outside KNOWN reports a compile error, when a file in
// KNOWN reports more or fewer errors than listed (a new failure inside a listed file, or one fixed: update the number),
// or when a file in KNOWN compiles cleanly again (take it off the list).
import { describe, expect, test } from "bun:test";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const app = join(import.meta.dir, "..");
const fromApp = createRequire(join(app, "package.json"));
// babel-preset-expo comes with expo, so it is found from there, as Metro finds it.
const preset = createRequire(fromApp.resolve("expo/package.json")).resolve("babel-preset-expo/package.json");
const fromPreset = createRequire(preset);
const babel = fromPreset("@babel/core") as typeof import("@babel/core");
const compiler = fromPreset("babel-plugin-react-compiler");
const typescript = fromPreset("@babel/plugin-syntax-typescript");

/**
 * Files that do not compile today, each with its number of compile errors and why. Most are compiler limits (try/finally, a value block in try/catch),
 * left as they are: changing them is not this check's job.
 */
const KNOWN: Record<string, [errors: number, why: string]> = {
  "src/ui/keyboard.tsx": [3, "a counter changed inside a closure, and refs read while drawing (KeyboardScroll, useFloatingReturnRoom)"],
  "src/ui/announce.tsx": [2, "a ref read while drawing"],
  "src/ui/Toast.tsx": [5, "refs read while drawing, and a useCallback the compiler cannot keep"],
  "src/app/plus.tsx": [1, "try with finally"],
  "src/components/HomeWidgetSync.tsx": [1, "a React lint rule turned off in the file"],
  "src/components/LiveWorkoutSync.tsx": [4, "refs read while drawing"],
  "src/components/SocialButtons.tsx": [1, "try without catch"],
  "src/components/TimeZoneSync.tsx": [1, "try with finally"],
  "src/lib/shake.tsx": [1, "a ref read while drawing"],
  "src/lib/display.tsx": [1, "a value block inside try/catch"],
  "src/components/train/LibraryList.tsx": [2, "a React lint rule turned off in the file"],
  "src/components/train/PlanEditorExtras.tsx": [1, "a useMemo the compiler cannot keep (PR #200's file)"],
  "src/components/train/PlanEditing.tsx": [1, "a ref read while drawing (PR #200's file)"],
  "src/components/celebrate/FinishMoments.tsx": [1, "??= assignment"],
  "src/components/run/RouteMap.tsx": [1, "compiler internal error on a method call"],
  "src/components/routes/NativeLoops.tsx": [1, "compiler internal error on a method call"],
  "src/components/routes/SuggestRoute.tsx": [1, "a value block inside try/catch"],
  "src/components/onboarding/question-steps.tsx": [1, "a ref read while drawing"],
  "src/components/share/useShareLink.tsx": [2, "a hook passed as a value, and try with finally"],
  "src/components/share/useCardExport.tsx": [1, "try with finally"],
  "src/app/settings/connected.tsx": [3, "try with finally"],
  "src/app/settings/subscription.tsx": [2, "try with finally"],
  "src/app/settings/plan-answers.tsx": [1, "try with finally"],
  "src/app/settings/account.tsx": [1, "try with finally"],
  "src/app/settings/export.tsx": [1, "a value block inside try/catch"],
  "src/app/settings/profile.tsx": [2, "try with finally, and throw inside try/catch"],
  "src/app/settings/health-connect.tsx": [1, "try with finally"],
  "src/app/settings/report.tsx": [1, "try with finally"],
  "src/app/inbox/index.tsx": [2, "refs read while drawing"],
  "src/app/logger/index.tsx": [7, "refs read while drawing, and React lint rules turned off (the workout logger)"],
  "src/app/plan/event.tsx": [1, "a React lint rule turned off in the file"],
  "src/app/plan/fine-tune.tsx": [1, "try with finally"],
  "src/app/plan/answer.tsx": [1, "try with finally"],
  "src/app/session/[dayId].tsx": [1, "a useMemo the compiler cannot keep"],
  "src/components/today/GettingStartedCard.tsx": [1, "try with finally"],
  "src/app/progress/photos/add.tsx": [1, "a value block inside try/catch"],
  "src/components/diet/DietPicker.tsx": [1, "a React lint rule turned off in the file"],
  "src/app/library/[id].tsx": [1, "a React lint rule turned off in the file"],
  "src/app/(onboarding)/join.tsx": [1, "a value block inside try/catch"],
  "src/app/(onboarding)/username.tsx": [1, "try with finally"],
  "src/app/templates/[id].tsx": [1, "a React lint rule turned off in the file"],
  "src/app/log/index.tsx": [2, "a useMemo the compiler cannot keep"],
  "src/app/log/session.tsx": [1, "a useMemo the compiler cannot keep"],
  "src/app/run/index.tsx": [4, "refs read while drawing, try with finally, and a React lint rule turned off in Live (the notification effect)"],
  "src/app/(auth)/index.tsx": [1, "try with finally"],
  "src/app/share/[id].tsx": [2, "optional chaining in a condition, and a value block inside try/catch"],
  "src/lib/pull-refresh.ts": [1, "a ref read while drawing"],
  "src/lib/speech.ts": [1, "a value block inside try/catch"],
  "src/lib/advanced-mode.ts": [1, "a value block inside try/catch"],
  "src/lib/prefs.ts": [1, "a value block inside try/catch"],
  "src/lib/plus-change.ts": [1, "a ref read while drawing"],
  "src/lib/profile-photo.ts": [2, "try with finally"],
  "src/data/queries.ts": [1, "a new expression the compiler cannot reorder"],
  "src/data/train.ts": [5, "refs read while drawing"],
  "src/data/undo-workout.ts": [1, "a module variable reassigned in a hook"],
  "src/data/connections.ts": [3, "a ref read while drawing, ??= assignment, and try with finally"],
  "src/data/plus.ts": [1, "unreachable code with hoisted declarations"],
  "src/data/coach.ts": [1, "try with finally"],
};

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const path = join(dir, d.name);
    if (d.isDirectory()) return files(path);
    return /\.tsx?$/.test(d.name) && !/\.(test|d)\.tsx?$/.test(d.name) ? [path] : [];
  });
}

/** The files whose components or hooks the compiler could not compile. */
function failing(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const path of files(join(app, "src"))) {
    const errors: string[] = [];
    babel.transformSync(readFileSync(path, "utf8"), {
      filename: path,
      babelrc: false,
      configFile: false,
      code: false,
      plugins: [
        [typescript, { isTSX: path.endsWith(".tsx") }],
        // As babel-preset-expo 58 passes it (configs/expo.js, getReactCompilerPlugin), with a logger and no panic.
        [compiler, { target: "19", environment: { enableResetCacheOnSourceFileChanges: false }, panicThreshold: "none", customOptOutDirectives: ["widget", "use no memo", "use no forget"], logger: { logEvent: (_f: string, e: { kind: string; fnLoc?: { start?: { line: number } } }) => { if (e.kind === "CompileError" || e.kind === "PipelineError") errors.push(`${e.kind} at line ${e.fnLoc?.start?.line ?? "?"}`); } } }],
      ],
    });
    if (errors.length) out.set(relative(app, path), errors);
  }
  return out;
}

describe("the React Compiler", () => {
  const found = failing();

  test("compiles every component and hook outside the known list", () => {
    const unexpected = [...found.keys()].filter((f) => !(f in KNOWN)).map((f) => `${f}: ${found.get(f)!.join(", ")}`);
    expect(unexpected).toEqual([]);
  });

  test("a known file has exactly its listed number of compile errors", () => {
    // More: a new component or hook in that file stopped compiling. Fewer: one compiles now, so lower the number.
    const changed = Object.entries(KNOWN)
      .filter(([f, [errors]]) => found.has(f) && found.get(f)!.length !== errors)
      .map(([f, [errors]]) => `${f}: listed ${errors}, now ${found.get(f)!.length} (${found.get(f)!.join(", ")})`);
    expect(changed).toEqual([]);
  });

  test("the known list has nothing that compiles now", () => {
    expect(Object.keys(KNOWN).filter((f) => !found.has(f))).toEqual([]);
  });

  test("the main screens and shared wrappers are not on the known list", () => {
    for (const f of ["src/app/(tabs)/(today)/index.tsx", "src/app/(tabs)/fuel/index.tsx", "src/app/(tabs)/train/index.tsx", "src/app/(tabs)/squad/index.tsx", "src/app/profile.tsx", "src/components/fuel/SheetScreen.tsx", "src/ui/Screen.tsx", "src/components/fuel/FuelDayLayout.tsx", "src/data/fuel.ts"]) {
      expect(KNOWN[f]).toBeUndefined();
      expect(found.has(f)).toBe(false);
    }
  });
});
