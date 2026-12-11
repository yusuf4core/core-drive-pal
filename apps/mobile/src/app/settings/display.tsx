import { LOG_BUTTON_SIDE_LABEL, LOG_BUTTON_SIDES } from "@4core/core/display";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { setCelebrationSound, useCelebrationSound } from "@/lib/celebration-sound";
import { haptic } from "@/lib/haptics";
import { useDisplay } from "@/lib/display";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

export default function DisplayScreen() {
  const c = useColours();
  const toast = useToast();
  const sound = useCelebrationSound();
  const { logButtonSide, setLogButtonSide } = useDisplay();

  return (
    <Screen header={<Header title="Display and sound" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Log button position">
        {LOG_BUTTON_SIDES.map((side) => (
          <ListRow
            key={side}
            label={LOG_BUTTON_SIDE_LABEL[side]}
            selected={logButtonSide === side}
            onPress={async () => {
              if (side === logButtonSide) return;
              haptic.selection();
              if (!(await setLogButtonSide(side))) toast("Saved on this phone. It will sync when you’re back online.");
            }}
          />
        ))}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>The + Log button floats on this side of every tab.</Text>
      <ListGroup title="Sound">
        <ListRow label="Celebration sounds" detail="For levels, streaks, badges and promotions" toggle={{ value: sound, onChange: setCelebrationSound }} />
      </ListGroup>
    </Screen>
  );
}
