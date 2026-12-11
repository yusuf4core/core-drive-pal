import { hexPath, hexPerimeter } from "@4core/core/hex";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

type TrackProps = { radius: number; centreX: number; centreY: number; stroke: number; colour: string; value: number; delay?: number; /** Where the ring starts from, out of 100. */ start?: number };

/** One hexagon track: a faint full outline and the filled share drawn clockwise from the top, animated. */
export function HexTrack({ radius, centreX, centreY, stroke, colour, value, delay = 0, start = 0 }: TrackProps) {
  const d = hexPath(radius, centreX, centreY);
  const perimeter = hexPerimeter(radius);
  const progress = useSharedValue(start / 100);
  const still = useReduceMotion();

  useEffect(() => {
    const target = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)) / 100;
    progress.value = still ? target : withDelay(delay, withTiming(target, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [value, delay, progress, still]);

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

type RingProps = { colour: string; value: number; size?: number; stroke?: number; start?: number; children?: ReactNode; label?: string };

/** A single core as a hexagon, as the web HexRing (72 unit box, radius 29). */
export function HexRing({ colour, value, size = 56, stroke = 5.5, start = 0, children, label }: RingProps) {
  const scale = size / 72;
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <HexTrack radius={29 * scale} centreX={size / 2} centreY={size / 2} stroke={stroke * scale} colour={colour} value={value} start={start} />
      </Svg>
      {children}
    </View>
  );
}
