// The exercise's flat figure, for the member's chosen body: start and end positions crossfading, or side by side when
// motion is reduced. Exercises without stills show nothing here (the screen keeps its muscles and cues).
import { t } from "@/lib/i18n";
import { figureFor, figureKey, figureLoop, FIGURE_FADE_MS, FIGURE_HOLD_MS, type FigurePosition } from "@4core/core/exercise-figures";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useBodyMap } from "@/data/progress";
import { FIGURE_IMAGES } from "@/lib/exercise-figure-images";
import { useReduceMotion } from "@/lib/motion";
import { space, Text } from "@/ui";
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
            <Image source={s.source} style={{ width: "100%", aspectRatio: 1 }} contentFit="contain" accessible accessibilityLabel={positionLabel(name, s.position)} />
            <Text variant="caption" tone="muted" importantForAccessibility="no">{t(`screens:library.id.figure.short.${s.position}`)}</Text>
          </View>
        ))}
      </View>
    );
  }
  return <Crossfade name={name} clip={figure.clip} positions={figure.positions} stills={stills} />;
}

function Crossfade({ name, positions, stills }: { name: string; clip: string; positions: readonly FigurePosition[]; stills: { position: FigurePosition; source: number }[] }) {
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
        <Layer key={s.position} source={s.source} on={s.position === showing} />
      ))}
    </View>
  );
}

function Layer({ source, on }: { source: number; on: boolean }) {
  const opacity = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    opacity.value = withTiming(on ? 1 : 0, { duration: FIGURE_FADE_MS });
  }, [on, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, style]} importantForAccessibility="no-hide-descendants">
      <Image source={source} style={{ width: "100%", height: "100%" }} contentFit="contain" />
    </Animated.View>
  );
}
