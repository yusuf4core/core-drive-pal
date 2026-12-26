// The exercise's name in the logger as a button that opens its sheet over the workout (FEATURES.exerciseSheet). At least
// 44 pt tall (touch, from the design tokens), and above the sets, so it is never hit when aiming at a weight, the reps or
// the tick. A small info mark after the name shows it opens something; it sits in the name's line, so the row is no
// taller. Imports the design system's files one by one, so a component test can draw it (tests/README.md).
import { exercisePageFor } from "@4core/core/exercise-library";
import { sheetWords } from "@4core/core/exercise-sheet-view";
import { liveExerciseTitle, type LiveExercise } from "@4core/core/workout-session";
import { Pressable } from "react-native";
import { openExercise } from "@/lib/open-exercise";
import { Text } from "@/ui/Text";
import { touch } from "@/ui/tokens";
import { InfoMark } from "./InfoMark";

export function ExerciseNameButton({ e, onOpen }: { e: LiveExercise; onOpen: () => void }) {
  return (
    <Pressable
      onPress={() => {
        onOpen();
        const page = exercisePageFor(e.exerciseId, e.name);
        if (page) openExercise(page.id, { key: e.key });
      }}
      accessibilityRole="button"
      accessibilityLabel={liveExerciseTitle(e)}
      accessibilityHint={sheetWords().openHint}
      style={({ pressed }) => ({ minHeight: touch, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
    >
      <Text variant="heading">
        {liveExerciseTitle(e)}
        <InfoMark />
      </Text>
    </Pressable>
  );
}
