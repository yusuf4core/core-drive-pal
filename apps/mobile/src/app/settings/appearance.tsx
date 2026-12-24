// Appearance: theme, the + Log button's side, haptics, animations and sounds. Every change applies at once.
import { t as tx } from "@/lib/i18n";
import { LOG_BUTTON_SIDE_LABEL, LOG_BUTTON_SIDES } from "@4core/core/display";
import { THEME_LABEL, type ThemeChoice } from "@4core/core/preferences";
import { router } from "expo-router";
import { setCelebrationSound, useCelebrationSound } from "@/lib/celebration-sound";
import { useDisplay } from "@/lib/display";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { setPrefs, usePrefs, useUnits } from "@/lib/prefs";
import { setRunCues, useRunCues } from "@/lib/run-cues";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

const THEMES: ThemeChoice[] = ["system", "light", "dark"];

export default function AppearanceScreen() {
  const c = useColours();
  const toast = useToast();
  const sound = useCelebrationSound();
  const cues = useRunCues();
  const miles = useUnits().distance === "mi";
  const prefs = usePrefs();
  const { logButtonSide, setLogButtonSide } = useDisplay();

  return (
    <Screen header={<Header title={tx("screens:settings.appearance.appearance")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={tx("screens:settings.appearance.back")} onPress={() => router.back()} />} />}>
      <ListGroup title={tx("screens:settings.appearance.theme")}>
        {THEMES.map((t) => (
          <ListRow
            key={t}
            label={THEME_LABEL[t]}
            {...(t === "system" ? { detail: tx("screens:settings.appearance.lightOrDarkWithYour") } : {})}
            selected={prefs.theme === t}
            onPress={() => {
              if (prefs.theme === t) return;
              haptic.selection();
              setPrefs({ theme: t });
            }}
          />
        ))}
      </ListGroup>
      <ListGroup title={tx("screens:settings.appearance.logButton")}>
        {LOG_BUTTON_SIDES.map((side) => (
          <ListRow
            key={side}
            label={LOG_BUTTON_SIDE_LABEL[side]}
            selected={logButtonSide === side}
            onPress={async () => {
              if (side === logButtonSide) return;
              haptic.selection();
              if (!(await setLogButtonSide(side))) toast(tx("screens:settings.appearance.savedOnThisPhoneIt"));
            }}
          />
        ))}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{tx("screens:settings.appearance.theLogButtonFloatsOn")}</Text>
      <ListGroup title={tx("screens:settings.appearance.feel")}>
        <ListRow label={tx("screens:settings.appearance.haptics")} detail={tx("screens:settings.appearance.smallTapsWhenYouLog")} toggle={{ value: prefs.haptics, onChange: (v) => { setPrefs({ haptics: v }); if (v) haptic.selection(); } }} />
        <ListRow label={tx("screens:settings.appearance.reduceAnimations")} detail={tx("screens:settings.appearance.fadesInsteadOfMovement")} toggle={{ value: prefs.reduceAnimations, onChange: (v) => setPrefs({ reduceAnimations: v }) }} />
        <ListRow label={tx("screens:settings.appearance.celebrationSounds")} detail={FEATURES.cardioIntervals ? tx("intervals:settings.celebrationSoundsHint") : tx("screens:settings.appearance.forLevelsStreaksBadgesAnd")} detailWhole={FEATURES.cardioIntervals} toggle={{ value: sound, onChange: setCelebrationSound }} />
        <ListRow label={tx("train:runCues.setting")} detailWhole={FEATURES.cardioIntervals} detail={FEATURES.cardioIntervals ? tx(miles ? "intervals:settings.spokenSplitsHintMiles" : "intervals:settings.spokenSplitsHint") : tx(miles ? "train:runCues.settingHintMiles" : "train:runCues.settingHint")} toggle={{ value: cues, onChange: setRunCues }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{tx("screens:settings.appearance.reduceAnimationsWorksOnTop")}</Text>
    </Screen>
  );
}
