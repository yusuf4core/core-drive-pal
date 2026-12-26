// The figure at the top of the exercise sheet: the approved stills crossfading in order, or one still with Reduce Motion.
// An exercise with no approved figure has no figure block at all (showsFigureBlock in core): the name leads. What to
// show is decided in core (sheetFigure); this only draws it.
import type { SheetFigure as Figure } from "@4core/core/exercise-sheet-view";
import { SHEET_FIGURE_FADE_MS, SHEET_FIGURE_HOLD_MS, showsFigureBlock } from "@4core/core/exercise-sheet-view";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useColours } from "@/ui/theme";
import { radius } from "@/ui/tokens";

/** The figure's box: a true square, as the stills are, never wider than this so the sheet's words start high enough. */
export const FIGURE_SIDE = 220;

/**
 * The box's size: width and height both FIGURE_SIDE, so it is square. (An aspect ratio worked out from a full width
 * before maxWidth clamped it drew a tall rectangle.) maxWidth keeps it inside a narrow screen.
 */
export const FIGURE_BOX = { width: FIGURE_SIDE, height: FIGURE_SIDE, maxWidth: "100%" as const, alignSelf: "center" as const };

export function SheetFigure({ figure, images }: { figure: Figure; images: Readonly<Record<string, number>> }) {
  const c = useColours();
  if (!showsFigureBlock(figure) || figure.kind !== "frames") return null;
  const box = { ...FIGURE_BOX, borderRadius: radius.inner, borderCurve: "continuous" as const, overflow: "hidden" as const, backgroundColor: c.surface2 };
  return (
    <View testID="sheet-figure" style={box} accessible accessibilityRole="image" accessibilityLabel={figure.spoken}>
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
