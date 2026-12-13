// Appearance: theme, the + Log button's side, haptics, animations and sounds. Every change applies at once.
import { LOG_BUTTON_SIDE_LABEL, LOG_BUTTON_SIDES } from "@4core/core/display";
import { THEME_LABEL, type ThemeChoice } from "@4core/core/preferences";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { setCelebrationSound, useCelebrationSound } from "@/lib/celebration-sound";
import { useDisplay } from "@/lib/display";
import { haptic } from "@/lib/haptics";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const THEMES: ThemeChoice[] = ["system", "light", "dark"];

export default function AppearanceScreen() {
  const c = useColours();
  const toast = useToast();
  const sound = useCelebrationSound();
  const prefs = usePrefs();
  const { logButtonSide, setLogButtonSide } = useDisplay();

  return (
    <Screen header={<Header title="Appearance" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Theme">
        {THEMES.map((t) => (
          <ListRow
            key={t}
            label={THEME_LABEL[t]}
            {...(t === "system" ? { detail: "Light or dark with your phone" } : {})}
            selected={prefs.theme === t}
            onPress={() => {
              if (prefs.theme === t) return;
              haptic.selection();
              setPrefs({ theme: t });
            }}
          />
        ))}
      </ListGroup>
      <ListGroup title="+ Log button">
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
      <ListGroup title="Feel">
        <ListRow label="Haptics" detail="Small taps when you log and save" toggle={{ value: prefs.haptics, onChange: (v) => { setPrefs({ haptics: v }); if (v) haptic.selection(); } }} />
        <ListRow label="Reduce animations" detail="Fades instead of movement" toggle={{ value: prefs.reduceAnimations, onChange: (v) => setPrefs({ reduceAnimations: v }) }} />
        <ListRow label="Celebration sounds" detail="For levels, streaks, badges and promotions" toggle={{ value: sound, onChange: setCelebrationSound }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Reduce animations works on top of Reduce Motion in your phone’s settings. Either one turns animation down.</Text>
    </Screen>
  );
}
