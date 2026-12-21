// The exercise's flat figure, for the member's chosen body: its positions (start, any middle, end) crossfading in order,
// or side by side when motion is reduced. A small movement (a shrug, a calf raise) has a direction arrow over the end
// still. Exercises without stills show nothing here (the screen keeps its muscles and cues).
import { t } from "@/lib/i18n";
import { figureArrow, figureFor, figureKey, figureLoop, FIGURE_FADE_MS, FIGURE_HOLD_MS, type FigureArrow, type FigurePosition } from "@4core/core/exercise-figures";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Line, Polygon } from "react-native-svg";
import { useBodyMap } from "@/data/progress";
import { FIGURE_IMAGES } from "@/lib/exercise-figure-images";
import { useReduceMotion } from "@/lib/motion";
import { space, Text, useColours } from "@/ui";
import { useScheme } from "@/ui/theme";

const positionLabel = (name: string, p: FigurePosition) => t(`screens:library.id.figure.${p}`, { name });

export function hasExerciseFigure(exerciseId: string): boolean {
  return figureFor(exerciseId) !== null;
}

export function ExerciseFigure({ exerciseId, name, body: forBody }: { exerciseId: string; name: string; body?: "male" | "female" }) {
  const chosen = useBodyMap();
  const body = forBody ?? chosen;
  const scheme = useScheme();
  const still = useReduceMotion();
  const figure = figureFor(exerciseId);
  const arrow = figureArrow(exerciseId, body);
  const stills = useMemo(() => {
    if (!figure) return [];
    return figureLoop(figure.positions)
      .filter((p, i, all) => all.indexOf(p) === i)
      .map((p) => ({ position: p, source: FIGURE_IMAGES[figureKey(figure.clip, body, p, scheme)] }))
      .filter((s) => s.source !== undefined);
  }, [figure, body, scheme]);
  if (!figure || stills.length < 2) return null;

  if (still) {
    return (
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {stills.map((s) => (
          <View key={s.position} style={{ flex: 1, gap: space.xs, alignItems: "center" }}>
            <View style={{ width: "100%", aspectRatio: 1 }} accessible accessibilityRole="image" accessibilityLabel={positionLabel(name, s.position)}>
              <Image source={s.source} style={{ width: "100%", height: "100%" }} contentFit="contain" />
              {s.position === "end" && arrow ? <Arrow arrow={arrow} /> : null}
            </View>
            <Text variant="caption" tone="muted" importantForAccessibility="no">{t(`screens:library.id.figure.short.${s.position}`)}</Text>
          </View>
        ))}
      </View>
    );
  }
  return <Crossfade name={name} clip={figure.clip} positions={figure.positions} stills={stills} arrow={arrow} />;
}

function Crossfade({ name, positions, stills, arrow }: { name: string; clip: string; positions: readonly FigurePosition[]; stills: { position: FigurePosition; source: number }[]; arrow: FigureArrow | null }) {
  const loop = useMemo(() => figureLoop(positions), [positions]);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setStep((s) => (s + 1) % loop.length), FIGURE_HOLD_MS + FIGURE_FADE_MS);
    return () => clearTimeout(id);
  }, [step, loop.length]);
  const showing = loop[step];
  return (
    <View
      style={{ width: "100%", aspectRatio: 1 }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={stills.map((s) => positionLabel(name, s.position)).join(". ")}
    >
      {stills.map((s) => (
        <Layer key={s.position} source={s.source} on={s.position === showing} arrow={s.position === "end" ? arrow : null} />
      ))}
    </View>
  );
}

function Layer({ source, on, arrow }: { source: number; on: boolean; arrow: FigureArrow | null }) {
  const opacity = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    opacity.value = withTiming(on ? 1 : 0, { duration: FIGURE_FADE_MS });
  }, [on, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, style]} importantForAccessibility="no-hide-descendants">
      <Image source={source} style={{ width: "100%", height: "100%" }} contentFit="contain" />
      {arrow ? <Arrow arrow={arrow} /> : null}
    </Animated.View>
  );
}

/** The direction arrow for a small movement, in the brand purple, drawn over the end still. Its place comes from the
 * render (fractions of the picture), so it sits beside the moving joint on either body. */
function Arrow({ arrow }: { arrow: FigureArrow }) {
  const c = useColours();
  const { x, tip, tail, width, head } = arrow;
  const base = tip < tail ? tip + head : tip - head;
  return (
    <Svg viewBox="0 0 1 1" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      <Line x1={x} y1={tail} x2={x} y2={base} stroke={c.accent} strokeWidth={width} />
      <Polygon points={`${x},${tip} ${x - head * 0.8},${base} ${x + head * 0.8},${base}`} fill={c.accent} />
    </Svg>
  );
}
