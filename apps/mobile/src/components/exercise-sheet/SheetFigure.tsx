// The figure at the top of the exercise sheet: the approved stills crossfading in order, one still with Reduce Motion, or
// a calm placeholder. The box is the same size whichever it shows, so nothing moves when figures arrive. What to show is
// decided in core (sheetFigure); this only draws it.
import type { SheetFigure as Figure } from "@4core/core/exercise-sheet-view";
import { SHEET_FIGURE_FADE_MS, SHEET_FIGURE_HOLD_MS } from "@4core/core/exercise-sheet-view";
import { Image } from "expo-image";
import { PersonStanding } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Text } from "@/ui/Text";
import { useColours } from "@/ui/theme";
import { radius, space } from "@/ui/tokens";

/** The figure's box: square, as the stills are, and never wider than this so the sheet's words start high enough. */
export const FIGURE_SIDE = 220;

export function SheetFigure({ figure, images }: { figure: Figure; images: Readonly<Record<string, number>> }) {
  const c = useColours();
  const box = { width: "100%" as const, maxWidth: FIGURE_SIDE, aspectRatio: 1, alignSelf: "center" as const, borderRadius: radius.inner, borderCurve: "continuous" as const, overflow: "hidden" as const, backgroundColor: c.surface2 };
  if (figure.kind === "placeholder") {
    return (
      <View style={[box, { alignItems: "center", justifyContent: "center", gap: space.sm, padding: space.lg }]} accessible accessibilityRole="image" accessibilityLabel={figure.spoken}>
        <PersonStanding size={40} color={c.textMuted} strokeWidth={1.5} />
        <Text variant="caption" tone="muted" align="center" importantForAccessibility="no">{figure.text}</Text>
      </View>
    );
  }
  return (
    <View style={box} accessible accessibilityRole="image" accessibilityLabel={figure.spoken}>
      {figure.still ? <Still source={images[figure.frames[0]!.key]!} /> : <Crossfade sources={figure.frames.map((f) => images[f.key]!)} />}
    </View>
  );
}

function Still({ source }: { source: number }) {
  return <Image source={source} style={{ width: "100%", height: "100%" }} contentFit="contain" />;
}

/** Each still in turn, held, then faded into the next. */
function Crossfade({ sources }: { sources: number[] }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setStep((s) => (s + 1) % sources.length), SHEET_FIGURE_HOLD_MS + SHEET_FIGURE_FADE_MS);
    return () => clearTimeout(id);
  }, [step, sources.length]);
  return (
    <>
      {sources.map((source, i) => (
        <Layer key={i} source={source} on={i === step} />
      ))}
    </>
  );
}

function Layer({ source, on }: { source: number; on: boolean }) {
  const opacity = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    opacity.set(withTiming(on ? 1 : 0, { duration: SHEET_FIGURE_FADE_MS }));
  }, [on, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0 }, style]} importantForAccessibility="no-hide-descendants">
      <Still source={source} />
    </Animated.View>
  );
}
