import { hexPath, hexPerimeter } from "@4core/core/hex";
import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ease } from "@/ui/motion";
import { useReduceMotion } from "@/lib/motion";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

type TrackProps = {
  radius: number;
  centreX: number;
  centreY: number;
  stroke: number;
  colour: string;
  value: number;
  delay?: number;
  /** Where the ring starts from, out of 100. */
  start?: number;
  /** False while the value is still loading, so a ring that loads already closed is not greeted as closing. */
  settled?: boolean;
};

const FILL_MS = 900;
const PULSE_MS = 350;

/** One hexagon track: a faint full outline and the filled share drawn clockwise from the top, animated. */
export function HexTrack({
  radius,
  centreX,
  centreY,
  stroke,
  colour,
  value,
  delay = 0,
  start = 0,
  settled = true,
}: TrackProps) {
  const d = hexPath(radius, centreX, centreY);
  const perimeter = hexPerimeter(radius);
  const progress = useSharedValue(start / 100);
  const pulse = useSharedValue(0);
  const wasClosed = useRef<boolean | null>(null);
  const still = useReduceMotion();

  useEffect(() => {
    const target = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)) / 100;
    // From wherever the ring is now, so a change mid-fill carries on instead of jumping.
    progress.set(
      still
        ? target
        : withDelay(
            delay,
            withTiming(target, { duration: FILL_MS, easing: Easing.out(Easing.cubic) }),
          ),
    );
    if (!settled) return;
    const closed = target >= 1;
    // Closing while on screen: once the fill lands, a ring of light goes out from it and fades.
    if (wasClosed.current === false && closed && !still) {
      pulse.set(
        withDelay(
          delay + FILL_MS,
          withSequence(
            withTiming(1, { duration: 0 }),
            withTiming(0, { duration: PULSE_MS * 2, easing: ease.out }),
          ),
        ),
      );
    }
    wasClosed.current = closed;
  }, [value, delay, progress, pulse, still, settled]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: perimeter * (1 - progress.get()),
    strokeOpacity: progress.get() > 0.002 ? 1 : 0,
  }));
  const pulseProps = useAnimatedProps(() => ({
    strokeOpacity: pulse.get() * 0.5,
    strokeWidth: stroke + (1 - pulse.get()) * stroke,
  }));

  return (
    <>
      <Path
        d={d}
        fill="none"
        stroke={colour}
        strokeOpacity={0.18}
        strokeWidth={stroke}
        strokeLinejoin="round"
      />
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
      <AnimatedPath
        d={d}
        fill="none"
        stroke={colour}
        strokeLinejoin="round"
        strokeOpacity={0}
        animatedProps={pulseProps}
      />
    </>
  );
}

type RingProps = {
  colour: string;
  value: number;
  size?: number;
  stroke?: number;
  start?: number;
  children?: ReactNode;
  label?: string;
};

/** A single core as a hexagon, as the web HexRing (72 unit box, radius 29). */
export function HexRing({
  colour,
  value,
  size = 56,
  stroke = 5.5,
  start = 0,
  children,
  label,
}: RingProps) {
  const scale = size / 72;
  return (
    <View
      accessible={!!label}
      accessibilityLabel={label}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <HexTrack
          radius={29 * scale}
          centreX={size / 2}
          centreY={size / 2}
          stroke={stroke * scale}
          colour={colour}
          value={value}
          start={start}
        />
      </Svg>
      {children}
    </View>
  );
}
