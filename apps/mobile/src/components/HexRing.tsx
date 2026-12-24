import { hexPath, hexPerimeter } from "@4core/core/hex";
import { saysHowFar } from "@4core/core/progress-role";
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
import { RingLabel, type RingLabelLine } from "@/components/RingLabel";
import { useReduceMotion } from "@/lib/motion";
import { hexRingTrack } from "@/lib/ring-label";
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
  // 0 when a pulse starts, 1 at rest (nothing drawn).
  const pulse = useSharedValue(1);
  const wasClosed = useRef<boolean | null>(null);
  const still = useReduceMotion();

  useEffect(() => {
    const target = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)) / 100;
    const landed = progress.get() >= target;
    // From wherever the ring is now, so a change mid-fill carries on instead of jumping.
    progress.set(
      still
        ? target
        : withDelay(
            delay,
            withTiming(target, { duration: FILL_MS, easing: Easing.out(Easing.cubic) }),
          ),
    );
    // Not settled (still loading, or covered by a sheet): wait, and pulse once the ring is back in view.
    if (!settled) return;
    const closed = target >= 1;
    // Closing while on screen: once the fill lands, a ring of light goes out from it and fades.
    if (wasClosed.current === false && closed && !still) {
      pulse.set(
        withDelay(
          landed ? delay + 150 : delay + FILL_MS,
          withSequence(
            withTiming(0, { duration: 0 }),
            withTiming(1, { duration: PULSE_MS * 2, easing: Easing.linear }),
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
    // A band of the ring's colour that swells to nearly three times the stroke as it fades.
    // The swell eases out while the fade stays even, so the band is still there to see as it grows.
    strokeOpacity: (1 - pulse.get()) * 0.55,
    strokeWidth: stroke * (1 + (1 - (1 - pulse.get()) ** 3) * 1.8),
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
  /** Words and numbers in the middle, fitted inside the track at every text size. */
  lines?: RingLabelLine[];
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
  lines,
  label,
}: RingProps) {
  const track = hexRingTrack(size, stroke);
  return (
    <View
      accessible={!!label}
      // A ring is progress when its label says how far (saysHowFar in core); no value is added (iOS would read it again).
      accessibilityRole={saysHowFar(label) ? "progressbar" : undefined}
      accessibilityLabel={label}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <HexTrack
          radius={track.radius}
          centreX={size / 2}
          centreY={size / 2}
          stroke={track.stroke}
          colour={colour}
          value={value}
          start={start}
        />
      </Svg>
      {children}
      {lines ? <RingLabel radius={track.radius} stroke={track.stroke} lines={lines} /> : null}
    </View>
  );
}
