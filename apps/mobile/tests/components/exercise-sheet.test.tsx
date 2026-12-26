// The exercise sheet, rendered from the one source: its words equal core's (for a sample, and for every launch exercise
// in a sweep), its headings are read as headings, the map is one spoken sentence, an under 18 sees no one-rep max or max
// wording, a new member sees the empty line, the figure is a labelled placeholder, Swap reads as Swap in a workout and
// an alternative opens in place outside one, and a member's own exercise draws a sensible sheet. How these tests run:
// tests/README.md.
import { afterEach, describe, expect, test } from "bun:test";
import { fireEvent, render } from "@testing-library/react-native/pure";
import { customExerciseFromRow } from "@4core/core/custom-exercises";
import { exerciseHistory, exerciseSheet, isForLaunch, type SheetAlternative } from "@4core/core/exercise-sheet";
import { pageOpenTarget, sheetFigure, sheetMeta, sheetMuscles, sheetSections, sheetWords, swapNote } from "@4core/core/exercise-sheet-view";
import { EXERCISES, exerciseById, setCustomExercises } from "@4core/core/exercises";
import type { WorkoutEntry } from "@4core/core/programmes";
import { ExerciseSheetContent } from "../../src/components/exercise-sheet/ExerciseSheetContent";
import { ExerciseNameButton } from "../../src/components/exercise-sheet/ExerciseNameButton";
import { swapChoices } from "@4core/core/swap-choices";
import { liveExerciseTitle, type LiveExercise } from "@4core/core/workout-session";
import type { EquipmentType } from "@4core/core/exercises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { StyleSheet } from "react-native";
import { routerCalls } from "../setup/native";

afterEach(() => setCustomExercises([]));

const LAUNCH = EXERCISES.filter((e) => isForLaunch(e.id));
const set = (weightKg: number, reps: number) => ({ weightKg, reps, rpe: 8, done: true, setType: "working" as const });
const workout = (id: string, sets: ReturnType<typeof set>[], date: string): WorkoutEntry => ({ id: `${id}-${date}`, date, week: 1, programmeId: "p", dayId: "d", title: "Day", durationMin: 30, volumeKg: 0, prs: [], exercises: [{ exerciseId: id, name: id, isLower: false, sets }] });
const HEAVY = (id: string) => [workout(id, [set(60, 8), set(60, 8)], "2026-12-12"), workout(id, [set(80, 1), set(70, 2), set(62.5, 5)], "2026-12-19")];

function sheetFor(id: string, opts: { age?: number; history?: WorkoutEntry[]; mode?: "swap" | "browse"; onAlternative?: (a: SheetAlternative) => void } = {}) {
  const sheet = exerciseSheet(id)!;
  const ex = exerciseById(sheet.id)!;
  const history = exerciseHistory(ex, opts.history ?? HEAVY(id), opts.age ?? 30, "2026-12-26");
  return {
    sheet,
    history,
    el: (
      <ExerciseSheetContent
        sheet={sheet}
        history={history}
        oneRepMaxText={history.oneRepMax ? `${history.oneRepMax.kg} kg` : null}
        figure={sheetFigure(sheet, { body: "male", scheme: "light" }, () => false, false)}
        images={{}}
        muscles={sheetMuscles(sheet, "light")}
        body="male"
        mode={opts.mode ?? "browse"}
        onAlternative={opts.onAlternative ?? (() => undefined)}
      />
    ),
  };
}

/** Every text a member can read on the sheet, and every label a screen reader gets. */
function everything(ui: Awaited<ReturnType<typeof render>>): string {
  const texts = ui.container.queryAll(() => true).flatMap((n) => {
    const out: string[] = [];
    if (typeof n.props.accessibilityLabel === "string") out.push(n.props.accessibilityLabel);
    if (typeof n.props.accessibilityHint === "string") out.push(n.props.accessibilityHint);
    if (typeof n.props.children === "string") out.push(n.props.children);
    return out;
  });
  return texts.join("\n");
}

describe("the exercise sheet draws core's words", () => {
  test("bench press: name, meta, muscles, cues, mistakes and every heading as core gives them", async () => {
    const { sheet, el } = sheetFor("bench-press");
    const ui = await render(el);
    expect(ui.getByRole("header", { name: sheet.name })).toBeOnTheScreen();
    for (const part of sheetMeta(sheet)) expect(ui.getAllByText(part).length).toBeGreaterThan(0);
    expect(ui.getByRole("header", { name: sheet.headings.musclesWorked })).toBeOnTheScreen();
    // Shown, and hidden from a screen reader, which hears the map's one sentence instead.
    expect(ui.getByText(sheetMuscles(sheet, "light").primary, { includeHiddenElements: true })).toBeTruthy();
    for (const s of sheetSections(sheet)) {
      if (s.kind === "safety") expect(ui.getByLabelText(s.spoken)).toBeOnTheScreen();
      else {
        expect(ui.getByRole("header", { name: s.heading })).toBeOnTheScreen();
        for (const item of s.items) expect(ui.getByText(item)).toBeOnTheScreen();
      }
    }
    expect(ui.getByRole("header", { name: sheet.sheetHeadings.yourHistory })).toBeOnTheScreen();
    expect(ui.getByRole("header", { name: sheet.sheetHeadings.alternatives })).toBeOnTheScreen();
    // No How to do it: no exercise has steps yet, and general cues are never headed that way.
    expect(ui.queryByRole("header", { name: "How to do it" })).toBeNull();
  });

  test("the muscle map is one spoken sentence, and the figure a labelled placeholder", async () => {
    const { sheet, el } = sheetFor("bench-press");
    const ui = await render(el);
    expect(ui.getByRole("image", { name: sheet.spoken.muscleMap })).toBeOnTheScreen();
    expect(ui.getByRole("image", { name: sheet.spoken.figurePlaceholder })).toBeOnTheScreen();
  });

  test("every launch exercise: each heading, cue and mistake on the sheet is core's, and none is missing", async () => {
    for (const ex of LAUNCH) {
      const { sheet, el } = sheetFor(ex.id, { history: [] });
      const ui = await render(el);
      const shown = everything(ui);
      expect(shown).toContain(sheet.name);
      for (const s of sheetSections(sheet)) {
        expect(shown).toContain(s.heading);
        if (s.kind === "safety") expect(shown).toContain(s.note);
        else for (const item of s.items) expect(shown).toContain(item);
      }
      for (const alt of sheet.alternatives) expect(shown).toContain(alt.name);
      await ui.unmount();
    }
  });

  test("history: last session's sets and the best set read in whole words, and the adult one-rep max", async () => {
    const { history, el } = sheetFor("bench-press");
    const ui = await render(el);
    expect(ui.getByText(history.lastSession!.heading)).toBeOnTheScreen();
    for (const s of history.lastSession!.sets) expect(ui.getByLabelText(s.spoken)).toBeOnTheScreen();
    expect(ui.getByLabelText(`${history.best!.label}: ${history.best!.set.spoken}`)).toBeOnTheScreen();
    expect(ui.getByText(history.oneRepMax!.label)).toBeOnTheScreen();
  });

  test("a new member sees what the card is for and nothing else in history", async () => {
    const { history, el } = sheetFor("bench-press", { history: [] });
    const ui = await render(el);
    expect(ui.getByText(history.empty!)).toBeOnTheScreen();
    expect(ui.queryByText(/Last session/)).toBeNull();
  });
});

describe("under 18", () => {
  for (const age of [16, 17]) {
    test(`at ${age}: no one-rep max, max or heavy-single wording anywhere on the sheet, for a sample of lifts`, async () => {
      for (const id of ["bench-press", "back-squat", "conv-deadlift", "ohp", "barbell-row", "weighted-pull-up", "goblet-squat"]) {
        expect(exerciseSheet(id)).not.toBeNull();
        // With heavy sets logged (a single and a double among them), and as a new member with nothing logged.
        for (const history of [HEAVY(id), []]) {
          const { el } = sheetFor(id, { age, history });
          const ui = await render(el);
          const shown = everything(ui);
          expect(shown).toContain(exerciseSheet(id)!.name);
          expect(shown).not.toMatch(/\bmax|1 ?rm|one-rep|heavy single/i);
          await ui.unmount();
        }
      }
    });
  }
});

describe("alternatives", () => {
  test("in a workout each one reads Swap and says what it swaps, and what happens to done sets", async () => {
    let picked: SheetAlternative | null = null;
    const { sheet, el } = sheetFor("bench-press", { mode: "swap", onAlternative: (a) => (picked = a) });
    const ui = await render(el);
    expect(ui.getByRole("header", { name: sheet.sheetHeadings.swap })).toBeOnTheScreen();
    expect(ui.getByText(swapNote(sheet.name))).toBeOnTheScreen();
    const first = sheet.alternatives[0]!;
    await fireEvent.press(ui.getByRole("button", { name: first.swapSpoken }));
    expect(picked).toEqual(first);
    expect(ui.getAllByText(sheetWords().swapAction).length).toBe(sheet.alternatives.length);
  });

  test("outside a workout one opens in place of this one, with a hint that says so", async () => {
    let picked: SheetAlternative | null = null;
    const { sheet, el } = sheetFor("bench-press", { onAlternative: (a) => (picked = a) });
    const ui = await render(el);
    const first = sheet.alternatives[0]!;
    const row = ui.getByRole("button", { name: `${first.name}, ${first.equipment.label}` });
    expect(row.props.accessibilityHint).toBe(sheetWords().openAlternativeHint);
    await fireEvent.press(row);
    expect(picked).toEqual(first);
    expect(ui.queryByText(sheetWords().swapAction)).toBeNull();
  });
});

describe("a member's own exercise", () => {
  test("opens a sensible sheet: its name, Your exercise, its muscles and the placeholder", async () => {
    const own = customExerciseFromRow({ id: "11111111-1111-1111-1111-111111111111", name: "Prowler drive", primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves"], equipment: "machine", kind: "weight_reps" });
    setCustomExercises([own]);
    const { sheet, el } = sheetFor(own.id, { history: [] });
    const ui = await render(el);
    expect(ui.getByRole("header", { name: "Prowler drive" })).toBeOnTheScreen();
    expect(ui.getByText(sheetMeta(sheet)[0]!)).toBeOnTheScreen();
    expect(ui.getByRole("image", { name: sheet.spoken.muscleMap })).toBeOnTheScreen();
    expect(ui.getByRole("image", { name: sheet.spoken.figurePlaceholder })).toBeOnTheScreen();
  });
});

describe("Add your own cues, as the exercise page has it", () => {
  test("a member's own exercise with no cues shows it outside a workout, and it opens the editor", async () => {
    const own = customExerciseFromRow({ id: "22222222-2222-2222-2222-222222222222", name: "Sled pull", primary_muscles: ["hamstrings"], secondary_muscles: [], equipment: "other", kind: "weight_reps" });
    setCustomExercises([own]);
    const { el } = sheetFor(own.id, { history: [] });
    let opened = 0;
    const ui = await render(<ExerciseSheetContent {...el.props} onAddOwnCues={() => opened++} />);
    await fireEvent.press(ui.getByRole("button", { name: sheetWords().addOwnCues }));
    expect(opened).toBe(1);
  });

  test("never for a library exercise, nor without the action (in a workout)", async () => {
    const { el } = sheetFor("bench-press");
    const withAction = await render(<ExerciseSheetContent {...el.props} onAddOwnCues={() => undefined} />);
    expect(withAction.queryByRole("button", { name: sheetWords().addOwnCues })).toBeNull();
    await withAction.unmount();
    const own = customExerciseFromRow({ id: "33333333-3333-3333-3333-333333333333", name: "Sled push", primary_muscles: ["quads"], secondary_muscles: [], equipment: "other", kind: "weight_reps" });
    setCustomExercises([own]);
    const inWorkout = await render(sheetFor(own.id, { history: [], mode: "swap" }).el);
    expect(inWorkout.queryByRole("button", { name: sheetWords().addOwnCues })).toBeNull();
  });
});

describe("Swap offers what today's Swap offers: the member's own equipment", () => {
  test("with only dumbbells and body weight, every alternative uses one of them (or the exercise's own equipment)", () => {
    const owned: EquipmentType[] = ["dumbbell", "bodyweight"];
    for (const id of ["bench-press", "back-squat", "barbell-row", "ohp"]) {
      const sheet = exerciseSheet(id, { owned })!;
      const allowed = [...owned, exerciseById(id)!.equipment] as string[];
      for (const alt of sheet.alternatives) expect(allowed).toContain(exerciseById(alt.id)!.equipment);
      // The same moves as the logger's own Swap sheet offers, less any not for launch.
      expect(sheet.alternatives.map((a) => a.id)).toEqual(swapChoices(id, owned).filter((x) => isForLaunch(x.id)).map((x) => x.id));
    }
    // Without the member's equipment, a machine or cable move is offered for the bench press: the list follows it.
    const all = exerciseSheet("bench-press")!.alternatives.map((a) => exerciseById(a.id)!.equipment);
    const mine = exerciseSheet("bench-press", { owned })!.alternatives.map((a) => exerciseById(a.id)!.equipment);
    expect(all.some((e) => !["barbell", ...owned].includes(e))).toBe(true);
    expect(mine.every((e) => ["barbell", ...owned].includes(e))).toBe(true);
  });

  test("the sheet passes the member's equipment in a workout, as logger/swap.tsx does", () => {
    const screen = readFileSync(join(import.meta.dir, "../../src/components/exercise-sheet/ExerciseSheetScreen.tsx"), "utf8");
    expect(screen).toContain('const sheet = sheetFor(id, mode === "swap" ? ctx.equipment : null, custom.data);');
    expect(screen).toContain("const { ctx } = usePrefill(live?.dayId ?? null);");
  });
});

describe("the exercise's name in the logger", () => {
  const e = { key: "e1", exerciseId: "bench-press", name: "Barbell bench press", targetReps: "6-10", sets: [] } as unknown as LiveExercise;
  test("is a button at least 44 pt tall that says what it opens", async () => {
    const ui = await render(<ExerciseNameButton e={e} onOpen={() => undefined} />);
    const name = ui.getByRole("button", { name: liveExerciseTitle(e) });
    expect(StyleSheet.flatten(name.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(name.props.accessibilityHint).toBe(sheetWords().openHint);
  });

  test("one press marks the hint seen and opens the exercise once, where core sends it", async () => {
    let seen = 0;
    routerCalls.length = 0;
    const ui = await render(<ExerciseNameButton e={e} onOpen={() => seen++} />);
    await fireEvent.press(ui.getByRole("button", { name: liveExerciseTitle(e) }));
    expect(seen).toBe(1);
    expect(routerCalls).toEqual([{ push: pageOpenTarget("bench-press", false, { key: "e1" }) }]);
  });
});
