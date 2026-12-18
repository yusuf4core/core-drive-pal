import { t } from "@/lib/i18n";
import { addPlanExercise } from "@4core/core/plan-editor";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { LibraryList } from "@/components/train/LibraryList";
import { haptic } from "@/lib/haptics";
import { updateDraft } from "@/lib/plan-draft";
import { Button } from "@/ui";

/** Adds an exercise to a session of the plan or template being edited. */
export default function PickExerciseSheet() {
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  // One pick per open: a second tap while the sheet is closing must not add the exercise twice.
  const picked = useRef(false);
  const [more, setMore] = useState(0);
  return (
    <SheetScreen title={t("screens:library.pick.addExercise")} onScrollNearEnd={() => setMore((n) => n + 1)}>
      <Button label={t("screens:library.pick.createAnExercise")} variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { addTo: dayId } })} />
      <LibraryList
        picking
        more={more}
        onPick={(ex) => {
          if (picked.current) return;
          picked.current = true;
          haptic.success();
          updateDraft((p) => addPlanExercise(p, dayId ?? "", ex));
          router.back();
        }}
      />
    </SheetScreen>
  );
}
