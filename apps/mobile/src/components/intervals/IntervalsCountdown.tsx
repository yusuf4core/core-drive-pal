// Get ready: 3, 2, 1 between Start and the first Go, so a member who taps Start and looks away is not caught out. It
// draws a number from core (countdownLeft) in the Performance colour, with the word “Get ready” and what the first
// part is. Each number fades in from a little smaller (once a second, 200 ms ease-out, transform and opacity only);
// with Reduce Motion it simply changes. The screen buzzes once a second (a selection tap) and says one line to a
// screen reader at the start; the Go itself is the normal part change.
import { t } from "@/lib/i18n";
import { View } from "react-native";
import Animated, { Easing, Keyframe } from "react-native-reanimated";
import { useKeepAwake } from "expo-keep-awake";
import { useReduceMotion } from "@/lib/motion";
import { space, Text, useColours } from "@/ui";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.92 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
}).duration(200);

export function IntervalsCountdown({ left, firstLine, cue }: { left: number; firstLine: string; cue: Cue | null }) {
  useKeepAwake();
  const c = useColours();
  const still = useReduceMotion();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, gap: space.md, justifyContent: "center", alignItems: "center" }}>
      <SpokenCue cue={cue} />
      <Text variant="title" align="center">{t("intervals:ready.title")}</Text>
      <View accessible accessibilityRole="timer" accessibilityLabel={t("intervals:ready.label", { seconds: left })} style={{ minHeight: 120, justifyContent: "center" }}>
        {/* Keyed on the number, so each one enters on its own. */}
        <Animated.View key={left} entering={still ? undefined : ENTER}>
          <Text variant="figure" align="center" maxFontSizeMultiplier={1.5} style={{ color: c.coreText.performance, fontVariant: ["tabular-nums"] }}>
            {String(left)}
          </Text>
        </Animated.View>
      </View>
      <Text variant="bodyStrong" align="center">{firstLine}</Text>
    </View>
  );
}
