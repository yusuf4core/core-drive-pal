// Swap acts once per sheet: two quick taps on Swap (in the exercise sheet, or in the logger's own Swap sheet) swap the
// exercise once and go back once. Without the gate, the second tap swaps again (the done sets keep the old key, so the
// exercise is still "there") and adds an empty exercise, and the second back closes the logger. How these tests run:
// tests/README.md.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { exerciseHistory, exerciseSheet, type SheetAlternative } from "@4core/core/exercise-sheet";
import { sheetFigure, sheetMuscles } from "@4core/core/exercise-sheet-view";
import { exerciseById } from "@4core/core/exercises";
import { startWorkout, swapExercise, tickSet, type LiveWorkout } from "@4core/core/workout-session";
import { Pressable, Text } from "react-native";
import { ExerciseSheetContent } from "../../src/components/exercise-sheet/ExerciseSheetContent";
import { createOnce, useOnce } from "../../src/lib/once";

const ctx = { history: [], feedback: [], age: 30, equipment: ["barbell", "dumbbell", "machine", "cable", "bodyweight", "band", "kettlebell", "other"], week: 1, deloadEvery: 4, defaults: { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true } } as unknown as Parameters<typeof startWorkout>[0]["ctx"];
const bench = { id: "bench-press", name: "Barbell bench press", sets: 3, reps: "6-10", targetRpe: 8, restSec: 150, isLower: false, alternatives: [] };

/** Bench press, three sets, the first done: the case where a second swap would add an empty exercise. */
function benchWithOneDone(): LiveWorkout {
  const w = startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day: { id: "d1", title: "Session", exercises: [bench] }, date: "2026-12-26", week: 1, now: 0, ctx } as Parameters<typeof startWorkout>[0]);
  const e = w.exercises[0]!;
  return tickSet(w, e.sets[0]!.id, 1000);
}
const shape = (w: LiveWorkout) => w.exercises.map((e) => `${e.exerciseId}:${e.sets.length}`);

describe("the gate", () => {
  test("runs the first call and none after", () => {
    const once = createOnce();
    let runs = 0;
    once(() => runs++);
    once(() => runs++);
    once(() => runs++);
    expect(runs).toBe(1);
  });
});

describe("two quick taps on Swap in the exercise sheet", () => {
  test("swap once and go back once, as the sheet wires it", async () => {
    const key = benchWithOneDone().exercises[0]!.key;
    let w = benchWithOneDone();
    let backs = 0;
    const sheet = exerciseSheet("bench-press", { owned: ctx.equipment })!;
    const ex = exerciseById("bench-press")!;
    function Harness() {
      const once = useOnce();
      // The sheet's onAlternative in swap mode (components/exercise-sheet/ExerciseSheetScreen.tsx).
      const onAlternative = (alt: SheetAlternative) =>
        once(() => {
          w = swapExercise(w, key, exerciseById(alt.id)!, []);
          backs++;
        });
      return (
        <ExerciseSheetContent
          sheet={sheet}
          history={exerciseHistory(ex, [], 30, "2026-12-26")}
          oneRepMaxText={null}
          figure={sheetFigure(sheet, { body: "male", scheme: "light" }, () => false, false)}
          images={{}}
          muscles={sheetMuscles(sheet, "light")}
          body="male"
          mode="swap"
          onAlternative={onAlternative}
        />
      );
    }
    const ui = await render(<Harness />);
    const first = sheet.alternatives[0]!;
    const row = ui.getByRole("button", { name: first.swapSpoken });
    await fireEvent.press(row);
    await fireEvent.press(row);
    // Bench press keeps its done set; the swapped exercise has the two open sets; no empty third exercise.
    expect(shape(w)).toEqual(["bench-press:1", `${first.id}:2`]);
    expect(backs).toBe(1);
  });

  test("a second tap on a different alternative does nothing either", async () => {
    let swaps = 0;
    function Harness() {
      const once = useOnce();
      return (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="a" onPress={() => once(() => swaps++)}><Text>a</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="b" onPress={() => once(() => swaps++)}><Text>b</Text></Pressable>
        </>
      );
    }
    const ui = await render(<Harness />);
    await fireEvent.press(ui.getByRole("button", { name: "a" }));
    await fireEvent.press(ui.getByRole("button", { name: "b" }));
    expect(swaps).toBe(1);
  });

  test("without the gate, the second tap would add an empty exercise (what the gate prevents)", () => {
    let w = benchWithOneDone();
    const key = w.exercises[0]!.key;
    const next = exerciseById("db-bench-press")!;
    w = swapExercise(swapExercise(w, key, next, []), key, next, []);
    expect(shape(w)).toEqual(["bench-press:1", "db-bench-press:0", "db-bench-press:2"]);
  });
});

describe("both Swap screens go through the gate", () => {
  const src = (p: string) => readFileSync(join(import.meta.dir, "../../src", p), "utf8");
  test("the exercise sheet's Swap", () => {
    const screen = src("components/exercise-sheet/ExerciseSheetScreen.tsx");
    expect(screen).toContain("const once = useOnce();");
    expect(screen).toMatch(/once\(\(\) => \{\n\s+haptic\.success\(\);\n\s+updateLive\(\(w\) => swapExercise\(w, key, next, ctx\.history\)\);\n\s+router\.back\(\);/);
  });
  test("the logger's own Swap sheet (on main too, not behind the flag)", () => {
    const swap = src("app/logger/swap.tsx");
    expect(swap).toContain("const once = useOnce();");
    expect(swap).toMatch(/once\(\(\) => \{\n\s+haptic\.success\(\);\n\s+updateLive\(\(w\) => swapExercise\(w, ex\.key, alt, ctx\.history\)\);\n\s+router\.back\(\);/);
    // The hook comes before the early return, so it is called on every draw.
    expect(swap.indexOf("const once = useOnce();")).toBeLessThan(swap.indexOf("if (!ex) return"));
  });
});
