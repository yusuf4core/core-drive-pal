// The exercise sheet (FEATURES.exerciseSheet), presented as a form sheet over wherever it was opened: a workout under way
// (with `key`, its place there, so Swap replaces it), the session preview or the exercise page. Swipe down or Close
// goes back to exactly where the member was. A not-for-launch or unknown id finds nothing (exerciseSheet is null).
import { Redirect } from "expo-router";
import { ExerciseSheetScreen } from "@/components/exercise-sheet/ExerciseSheetScreen";
import { FEATURES } from "@/lib/features";

export default function ExerciseSheetRoute() {
  // The flag first, before any read: with it off the route goes home and nothing loads.
  if (!FEATURES.exerciseSheet) return <Redirect href="/" />;
  return <ExerciseSheetScreen presentation="sheet" />;
}
