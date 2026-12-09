import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, G } from "react-native-svg";
import { Text, useColours, type CoreKey } from "@/ui";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const CORE_ORDER: Array<{ key: CoreKey; name: string }> = [
  { key: "energy", name: "Energy" },
  { key: "performance", name: "Performance" },
  { key: "hydration", name: "Hydration" },
  { key: "recovery", name: "Recovery" },
];

type Props = { values: Record<CoreKey, number>; size?: number };

function Ring({ radius, stroke, centre, colour, track, value, delay }: { radius: number; stroke: number; centre: number; colour: string; track: string; value: number; delay: number }) {
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(delay, withTiming(Math.max(0, Math.min(100, value)) / 100, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [value, delay, progress]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - progress.value) }));

  return (
    <>
      <Circle cx={centre} cy={centre} r={radius} stroke={track} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={centre}
        cy={centre}
        r={radius}
        stroke={colour}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference} ${circumference}`}
        animatedProps={animatedProps}
      />
    </>
  );
}

/** The 4 Cores as concentric rings, outside in: Energy, Performance, Hydration, Recovery. */
export function CoreRings({ values, size = 232 }: Props) {
  const c = useColours();
  const stroke = 16;
  const gap = 5;
  const centre = size / 2;
  const closed = CORE_ORDER.filter(({ key }) => values[key] >= 100).length;
  const label = CORE_ORDER.map(({ key, name }) => `${name} ${Math.round(values[key])} percent`).join(", ");

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`4 Cores. ${closed} of 4 closed. ${label}.`} style={{ width: size, height: size, alignSelf: "center" }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${centre}, ${centre}`}>
          {CORE_ORDER.map(({ key }, i) => (
            <Ring key={key} radius={centre - stroke / 2 - i * (stroke + gap)} stroke={stroke} centre={centre} colour={c.core[key]} track={c.track} value={values[key]} delay={i * 90} />
          ))}
        </G>
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
        <Text variant="title">{closed}/4</Text>
        <Text variant="caption" tone="muted">closed</Text>
      </View>
    </View>
  );
}
