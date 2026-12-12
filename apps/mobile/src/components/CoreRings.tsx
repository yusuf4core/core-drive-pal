import { View } from "react-native";
import Svg from "react-native-svg";
import { HexTrack } from "@/components/HexRing";
import { Text, useColours, type CoreKey } from "@/ui";

export const CORE_ORDER: Array<{ key: CoreKey; name: string }> = [
  { key: "energy", name: "Energy" },
  { key: "performance", name: "Performance" },
  { key: "hydration", name: "Hydration" },
  { key: "recovery", name: "Recovery" },
];

type Props = { values: Record<CoreKey, number>; size?: number; /** False while today’s logs are still loading. */ settled?: boolean };

/** The 4 Cores as nested hexagon tracks, outside in: Energy, Performance, Hydration, Recovery. */
export function CoreRings({ values, size = 240, settled = true }: Props) {
  const c = useColours();
  const stroke = 13;
  const gap = 4;
  const centre = size / 2;
  // Hexagon sides sit cos(30) of the radius apart, so step the radius up to keep an even gap.
  const step = (stroke + gap) / 0.8660254;
  const outer = centre - stroke / 2 - 1;
  const closed = CORE_ORDER.filter(({ key }) => values[key] >= 100).length;
  const label = CORE_ORDER.map(({ key, name }) => `${name} ${Math.round(values[key])} percent`).join(", ");

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`4 Cores. ${closed} of 4 closed. ${label}.`} style={{ width: size, height: size, alignSelf: "center" }}>
      <Svg width={size} height={size}>
        {CORE_ORDER.map(({ key }, i) => (
          <HexTrack key={key} radius={outer - i * step} centreX={centre} centreY={centre} stroke={stroke} colour={c.core[key]} value={values[key]} delay={i * 90} settled={settled} />
        ))}
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
        <Text variant="title" maxFontSizeMultiplier={1.2}>{closed}/4</Text>
        <Text variant="caption" tone="muted" maxFontSizeMultiplier={1.2}>closed</Text>
      </View>
    </View>
  );
}
