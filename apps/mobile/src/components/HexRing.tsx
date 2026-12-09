import { hexPath, hexPerimeter } from "@4core/core/hex";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

type TrackProps = { radius: number; centreX: number; centreY: number; stroke: number; colour: string; value: number; delay?: number };

/** One hexagon track: a faint full outline and the filled share drawn clockwise from the top, animated. */
export function HexTrack({ radius, centreX, centreY, stroke, colour, value, delay = 0 }: TrackProps) {
  const d = hexPath(radius, centreX, centreY);
  const perimeter = hexPerimeter(radius);
  const progress = useSharedValue(0);

  useEffect(() => {
    const target = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)) / 100;
    progress.value = withDelay(delay, withTiming(target, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [value, delay, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: perimeter * (1 - progress.value),
    strokeOpacity: progress.value > 0.002 ? 1 : 0,
  }));

  return (
    <>
      <Path d={d} fill="none" stroke={colour} strokeOpacity={0.18} strokeWidth={stroke} strokeLinejoin="round" />
      <AnimatedPath
        d={d}
        fill="none"
        stroke={colour}
        strokeWidth={stroke}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={[perimeter, perimeter]}
        animatedProps={animatedProps}
      />
    </>
  );
}

type RingProps = { colour: string; value: number; size?: number; stroke?: number; children?: ReactNode; label?: string };

/** A single core as a hexagon, as the web HexRing (72 unit box, radius 29). */
export function HexRing({ colour, value, size = 56, stroke = 5.5, children, label }: RingProps) {
  const scale = size / 72;
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <HexTrack radius={29 * scale} centreX={size / 2} centreY={size / 2} stroke={stroke * scale} colour={colour} value={value} />
      </Svg>
      {children}
    </View>
  );
}
