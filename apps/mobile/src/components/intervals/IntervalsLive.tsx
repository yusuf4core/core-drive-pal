// The intervals timer while it runs: what to do now (a word and a colour, never colour alone), time left in this part,
// round n of N, what comes next, and pause, skip and finish early. It draws an IntervalMoment from core; the clock
// and the cues live in the screen (app/intervals). The ring restarts with each part, and is still for Reduce Motion
// (HexTrack reads useReduceMotion).
import { t } from "@/lib/i18n";
import { nextLine, phaseLine, phaseWord, roundLine, type IntervalMoment } from "@4core/core/intervals";
import { spokenDuration } from "@4core/core/run-cues";
import { formatClock } from "@4core/core/workout-session";
import { useKeepAwake } from "expo-keep-awake";
import { Pause, Play, SkipForward } from "lucide-react-native";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HexRing } from "@/components/HexRing";
import { Button, space, Text, useColours } from "@/ui";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";

export function IntervalsLive({ moment, paused, cue, onPause, onSkip, onFinish }: {
  moment: IntervalMoment;
  paused: boolean;
  /** The line a screen reader says at each change, once. */
  cue: Cue | null;
  onPause: () => void;
  onSkip: () => void;
  onFinish: () => void;
}) {
  useKeepAwake();
  const c = useColours();
  const insets = useSafeAreaInsets();
  // The ring takes what the screen can spare, so the next part stays in view on the smallest phone.
  const { height, width, fontScale } = useWindowDimensions();
  const big = fontScale >= 1.35;
  const size = big ? 140 : Math.round(Math.max(150, Math.min(240, height * 0.27, width - space.lg * 2)));
  const work = moment.phase === "work";
  const ring = paused ? c.textMuted : work ? c.core.performance : c.core.recovery;
  const word = paused ? c.textMuted : work ? c.coreText.performance : c.coreText.recovery;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <SpokenCue cue={cue} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ flexGrow: 1, padding: space.lg, gap: space.md, justifyContent: "center", alignItems: "center" }}>
        <Text variant="label" tone="muted" align="center">{roundLine(moment)}</Text>
        {/* The part in a word, in its colour. Read with the time left in the ring's label below. */}
        <Text variant="figure" align="center" maxFontSizeMultiplier={1.15} accessibilityElementsHidden importantForAccessibility="no" style={{ color: word }}>
          {paused ? t("intervals:run.paused") : phaseWord(moment.phase)}
        </Text>
        {/* A clock, read in words when focused. Never a live region: the cue says each change once. */}
        <View accessible accessibilityRole="timer" accessibilityLabel={t("intervals:run.leftInPart", { phase: paused ? t("intervals:run.paused") : phaseWord(moment.phase), left: spokenDuration(moment.leftSec), round: roundLine(moment) })}>
          <HexRing
            key={`${moment.phase}-${moment.round}`}
            colour={ring}
            value={moment.share * 100}
            size={size}
            stroke={10}
            lines={[{ text: formatClock(moment.leftSec), variant: "display" }]}
          />
        </View>
        <Text variant="bodyStrong" align="center">{phaseLine(moment.phase)}</Text>
        <Text tone="muted" align="center">{nextLine(moment)}</Text>
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.sm, borderTopWidth: 1, borderTopColor: c.border }}>
        {/* At large text sizes the two buttons take a line each, so no label breaks inside a word. */}
        <View style={{ flexDirection: big ? "column" : "row", gap: space.sm }}>
          <Button
            label={paused ? t("intervals:run.resume") : t("intervals:run.pause")}
            variant={paused ? "primary" : "secondary"}
            icon={paused ? <Play size={18} color={c.onAccent} /> : <Pause size={18} color={c.text} />}
            onPress={onPause}
            style={big ? undefined : { flex: 1 }}
          />
          <Button label={t("intervals:run.skip")} variant="secondary" icon={<SkipForward size={18} color={c.text} />} onPress={onSkip} style={big ? undefined : { flex: 1 }} />
        </View>
        <Button label={t("intervals:run.finishEarly")} variant="ghost" onPress={onFinish} />
      </View>
    </View>
  );
}
