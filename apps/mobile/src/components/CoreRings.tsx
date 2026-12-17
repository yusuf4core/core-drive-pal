import { t } from "@/lib/i18n";
import { View } from "react-native";
import Svg from "react-native-svg";
import { HexTrack } from "@/components/HexRing";
import { RingLabel } from "@/components/RingLabel";
import { CORE_RINGS, coreRingRadii } from "@/lib/ring-label";
import { useColours, type CoreKey } from "@/ui";

export const CORE_ORDER: Array<{ key: CoreKey; name: string }> = [
  { key: "energy", get name() { return t("screens:components.coreRings.energy"); } },
  { key: "performance", get name() { return t("screens:components.coreRings.performance"); } },
  { key: "hydration", get name() { return t("screens:components.coreRings.hydration"); } },
  { key: "recovery", get name() { return t("screens:components.coreRings.recovery"); } },
];

type Props = { values: Record<CoreKey, number>; size?: number; /** False while today’s logs are still loading. */ settled?: boolean };

/** The 4 Cores as nested hexagon tracks, outside in: Energy, Performance, Hydration, Recovery. */
export function CoreRings({ values, size = 240, settled = true }: Props) {
  const c = useColours();
  const stroke = CORE_RINGS.stroke;
  const centre = size / 2;
  const radii = coreRingRadii(size, CORE_ORDER.length);
  const closed = CORE_ORDER.filter(({ key }) => values[key] >= 100).length;
  const label = CORE_ORDER.map(({ key, name }) => t("screens:components.coreRings.percent", { name, value: Math.round(values[key]) })).join(", ");

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("screens:components.coreRings.n4CoresOf4Closed", { closed, label })} style={{ width: size, height: size, alignSelf: "center" }}>
      <Svg width={size} height={size}>
        {CORE_ORDER.map(({ key }, i) => (
          <HexTrack key={key} radius={radii[i]!} centreX={centre} centreY={centre} stroke={stroke} colour={c.core[key]} value={values[key]} delay={i * 90} settled={settled} />
        ))}
      </Svg>
      <RingLabel radius={radii[radii.length - 1]!} stroke={stroke} lines={[{ text: t("screens:components.coreRings.count", { closed }), variant: "title" }, { text: t("screens:components.coreRings.closed"), variant: "caption", tone: "muted" }]} />
    </View>
  );
}
