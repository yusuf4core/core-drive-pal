// Development only: the exercise sheet with made-up history, to check every state in light, dark and the largest text
// size without an account. Open fourcore://dev/exercise-sheet?view=cues (an exercise with its own cues and mistakes),
// general (only general cues), youth (a 16-year-old's sheet), new (no history), swap (as in a workout), with
// &id=<exercise id> and &body=female if wanted. It draws made-up state only: Swap and the alternatives do nothing, and
// Close only goes back.
import { exerciseHistory, exerciseSheet } from "@4core/core/exercise-sheet";
import { sheetFigure, sheetMuscles, sheetWords } from "@4core/core/exercise-sheet-view";
import { EXERCISES, exerciseById } from "@4core/core/exercises";
import type { WorkoutEntry } from "@4core/core/programmes";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { ExerciseSheetView } from "@/components/exercise-sheet/ExerciseSheetView";
import { hasSheetFigureImage, SHEET_FIGURE_IMAGES } from "@/lib/exercise-sheet-figures";
import { useReduceMotion } from "@/lib/motion";
import { useFormat } from "@/lib/units";
import { useScheme } from "@/ui";

type View = "cues" | "general" | "youth" | "new" | "swap";

/** The first launch exercise with general cues, for the general view. */
const GENERAL = EXERCISES.find((e) => exerciseSheet(e.id)?.generalCues)?.id ?? "bench-press";

/** Two made-up sessions with the exercise: a working session last week and a heavier one with a single. */
function madeUpHistory(id: string): WorkoutEntry[] {
  const ex = exerciseById(id);
  const sets = (pairs: Array<[number, number]>) => pairs.map(([weightKg, reps]) => ({ weightKg, reps, rpe: 8, done: true, setType: "working" as const }));
  const workout = (date: string, pairs: Array<[number, number]>): WorkoutEntry => ({ id: `preview-${date}`, date, week: 1, programmeId: "preview", dayId: "preview", title: "Preview", durationMin: 40, volumeKg: 0, prs: [], exercises: [{ exerciseId: id, name: ex?.name ?? id, isLower: ex?.isLower ?? false, sets: sets(pairs) }] });
  return [workout("2026-12-12", [[60, 8], [60, 8], [57.5, 7]]), workout("2026-12-19", [[70, 2], [62.5, 6], [62.5, 6]])];
}

export default function ExerciseSheetPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Preview />;
}

function Preview() {
  const params = useLocalSearchParams<{ view?: string; id?: string; body?: string }>();
  const view: View = (["cues", "general", "youth", "new", "swap"] as const).find((v) => v === params.view) ?? "cues";
  const id = params.id ?? (view === "general" ? GENERAL : "bench-press");
  const body = params.body === "female" ? "female" : "male";
  const scheme = useScheme();
  const reduceMotion = useReduceMotion();
  const fmt = useFormat();
  const sheet = exerciseSheet(id);
  const ex = exerciseById(id);
  if (!sheet || !ex) return null;
  const history = exerciseHistory(ex, view === "new" ? [] : madeUpHistory(id), view === "youth" ? 16 : 30, "2026-12-26", fmt.units.weight);
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ExerciseSheetView
        sheet={sheet}
        history={history}
        oneRepMaxText={history.oneRepMax ? fmt.weight(history.oneRepMax.kg, 0) : null}
        figure={sheetFigure(sheet, { body, scheme }, hasSheetFigureImage, reduceMotion)}
        images={SHEET_FIGURE_IMAGES}
        muscles={sheetMuscles(sheet, scheme)}
        body={body}
        mode={view === "swap" ? "swap" : "browse"}
        onAlternative={() => undefined}
        onClose={() => router.back()}
        note={sheetWords().previewNote}
      />
    </>
  );
}
