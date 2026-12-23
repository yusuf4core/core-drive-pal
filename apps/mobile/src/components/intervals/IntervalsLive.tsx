// The intervals timer while it runs: what to do now (a word and a colour, never colour alone), time left in this part,
// round n of N, what comes next, and pause, skip and finish early. It draws an IntervalMoment from core; the clock
// and the cues live in the screen (app/intervals). The ring restarts with each part, and is still for Reduce Motion
// (HexTrack reads useReduceMotion).
//
// Pause is the one big button. Skip and Finish early are quiet buttons on a line of their own below it, so a sweaty
// tap meant for Pause does not skip a part. Skip is not offered in the last part: ending the session goes through
// Finish early, which asks first, then the finish summary.
import { t } from "@/lib/i18n";
import { canSkip, nextLine, pausedLine, phaseLine, phaseWord, roundLine, type IntervalMoment } from "@4core/core/intervals";
import { spokenDuration } from "@4core/core/run-cues";
import { formatClock } from "@4core/core/workout-session";
import { useKeepAwake } from "expo-keep-awake";
import { Pause, Play } from "lucide-react-native";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HexRing } from "@/components/HexRing";
import { Button, space, Text, useColours } from "@/ui";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";

export function IntervalsLive({ moment, paused, cue, notice = null, onPause, onSkip, onFinish }: {
  moment: IntervalMoment;
  paused: boolean;
  /** One line after coming back to switches missed (awayLine in core), until the next change. */
  notice?: string | null;
  /** The line a screen reader says at each change, once. */
  cue: Cue | null;
  onPause: () => void;
  onSkip: () => void;
  onFinish: () => void;
}) {
  useKeepAwake();
  const c = useColours();
  const insets = useSafeAreaInsets();
  // The ring takes what the screen can spare, so the next part stays in view on the smallest phone. At large text
  // sizes there is no ring: the time left is drawn as the biggest text on the screen, and the other lines are held
  // smaller so nothing needs a scroll.
  const { height, width, fontScale } = useWindowDimensions();
  const big = fontScale >= 1.35;
  const size = Math.round(Math.max(150, Math.min(240, height * 0.27, width - space.lg * 2)));
  const work = moment.phase === "work";
  const ring = paused ? c.textMuted : work ? c.core.performance : c.core.recovery;
  const word = paused ? c.textMuted : work ? c.coreText.performance : c.coreText.recovery;
  const skippable = canSkip(moment);
  const clock = formatClock(moment.leftSec);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <SpokenCue cue={cue} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ flexGrow: 1, padding: space.lg, gap: big ? space.sm : space.md, justifyContent: "center", alignItems: "center" }}>
        <Text variant="label" tone="muted" align="center" maxFontSizeMultiplier={big ? 1.3 : undefined}>{roundLine(moment)}</Text>
        {/* The part in a word, in its colour. Read with the time left in the timer's label below. */}
        <Text variant={big ? "title" : "figure"} align="center" maxFontSizeMultiplier={big ? 1.2 : 1.15} accessibilityElementsHidden importantForAccessibility="no" style={{ color: word }}>
          {paused ? t("intervals:run.paused") : phaseWord(moment.phase)}
        </Text>
        {/* A clock, read in words when focused. Never a live region: the cue says each change once. */}
        <View accessible accessibilityRole="timer" accessibilityLabel={t("intervals:run.leftInPart", { phase: paused ? t("intervals:run.paused") : phaseWord(moment.phase), left: spokenDuration(moment.leftSec), round: roundLine(moment) })}>
          {big ? (
            // In the part's text colour, so the colour cue stays with the biggest thing on screen (the word says it too).
            <Text variant="figure" align="center" maxFontSizeMultiplier={1.5} style={{ color: word, fontVariant: ["tabular-nums"] }}>{clock}</Text>
          ) : (
            <HexRing key={`${moment.phase}-${moment.round}`} colour={ring} value={moment.share * 100} size={size} stroke={10} lines={[{ text: clock, variant: "display" }]} />
          )}
        </View>
        <Text variant="bodyStrong" align="center" maxFontSizeMultiplier={big ? 1.3 : undefined}>{paused ? pausedLine(moment.phase) : phaseLine(moment.phase)}</Text>
        <Text tone="muted" align="center" maxFontSizeMultiplier={big ? 1.3 : undefined}>{nextLine(moment)}</Text>
        {notice ? <Text variant="caption" tone="muted" align="center" maxFontSizeMultiplier={big ? 1.3 : undefined}>{notice}</Text> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.md), gap: space.xs, borderTopWidth: 1, borderTopColor: c.border }}>
        <Button
          label={paused ? t("intervals:run.resume") : t("intervals:run.pause")}
          variant={paused ? "primary" : "secondary"}
          icon={paused ? <Play size={18} color={c.onAccent} /> : <Pause size={18} color={c.text} />}
          onPress={onPause}
        />
        <View style={{ flexDirection: "row", justifyContent: skippable ? "space-between" : "center", gap: space.sm }}>
          {skippable ? <Button label={t("intervals:run.skip")} variant="ghost" onPress={onSkip} style={{ paddingHorizontal: space.md, flexShrink: 1 }} /> : null}
          <Button label={t("intervals:run.finishEarly")} variant="ghost" onPress={onFinish} style={{ paddingHorizontal: space.md, flexShrink: 1 }} />
        </View>
      </View>
    </View>
  );
}
