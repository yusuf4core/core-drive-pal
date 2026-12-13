import { ADVANCED_TERMS, type TermId } from "@4core/core/advanced-training";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Alert } from "react-native";
import { setAdvancedMode, useAdvancedMode } from "@/lib/advanced-mode";
import { haptic } from "@/lib/haptics";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";

const SHOWN: TermId[] = ["rir", "rpe", "pct1rm", "e1rm", "weekly-sets", "deload", "failure"];

export default function TrainingSettingsScreen() {
  const c = useColours();
  const advanced = useAdvancedMode();
  return (
    <Screen header={<Header title="Training" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label="Advanced mode" detail="The numbers behind your plan" toggle={{ value: advanced, onChange: (v) => { haptic.selection(); setAdvancedMode(v); } }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {advanced ? "Sessions show these. Tap one to see what it means." : "Off, sessions say how hard to go in plain words, such as “Stop with 2 reps left”."}
      </Text>
      <ListGroup title="What it shows">
        {SHOWN.map((id) => (
          <ListRow key={id} label={ADVANCED_TERMS[id].title} onPress={() => Alert.alert(ADVANCED_TERMS[id].title, ADVANCED_TERMS[id].body)} />
        ))}
      </ListGroup>
    </Screen>
  );
}
