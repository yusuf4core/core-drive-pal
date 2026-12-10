import { addPlanExercise } from "@4core/core/plan-editor";
import { router, useLocalSearchParams } from "expo-router";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { LibraryList } from "@/components/train/LibraryList";
import { haptic } from "@/lib/haptics";
import { updateDraft } from "@/lib/plan-draft";
import { Button } from "@/ui";

/** Adds an exercise to a session of the plan or template being edited. */
export default function PickExerciseSheet() {
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  return (
    <SheetScreen title="Add exercise">
      <Button label="Create an exercise" variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { addTo: dayId } })} />
      <LibraryList
        picking
        onPick={(ex) => {
          haptic.success();
          updateDraft((p) => addPlanExercise(p, dayId ?? "", ex));
          router.back();
        }}
      />
    </SheetScreen>
  );
}
