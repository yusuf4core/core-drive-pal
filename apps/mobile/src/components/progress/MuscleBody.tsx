// The body diagram, from react-native-body-highlighter (MIT, see THIRD_PARTY_NOTICES.md), in 4Core colours.
// Levels run from a soft to a full brand purple; regions without a level stay grey. Tapping a part opens its region.
import { partForRegion, regionForPart } from "@4core/core/muscle-map";
import type { MuscleRegion } from "@4core/core/muscle-regions";
import Body, { type ExtendedBodyPart, type Slug } from "react-native-body-highlighter";
import { View } from "react-native";
import { useColours, useScheme, type Scheme } from "@/ui";

/** Shades for Beginner, Intermediate, Advanced and Elite. */
export function levelShades(scheme: Scheme): [string, string, string, string] {
  return scheme === "dark" ? ["#3b2063", "#5a2f99", "#8048d6", "#b78bff"] : ["#e2d0fa", "#b48ae8", "#8040cc", "#5802ae"];
}

export type Shade = { region: MuscleRegion; color: string };

type Props = {
  side: "front" | "back";
  gender: "male" | "female";
  shades: Shade[];
  /** Grey everything, for a map with not enough data yet. */
  muted?: boolean;
  onPress?: (region: MuscleRegion) => void;
  scale?: number;
};

export function MuscleBody({ side, gender, shades, muted = false, onPress, scale = 1.1 }: Props) {
  const c = useColours();
  const empty = useScheme() === "dark" ? "#2c2c2c" : "#dedede";
  const data: ExtendedBodyPart[] = muted
    ? []
    : shades.flatMap(({ region, color }) => {
        const p = partForRegion(region);
        if (!p || (p.side !== "both" && p.side !== side)) return [];
        return [{ slug: p.part as Slug, color }];
      });
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignItems: "center" }}>
      <Body
        data={data}
        side={side}
        gender={gender}
        scale={scale}
        border={c.borderStrong}
        defaultFill={empty}
        defaultStroke={c.borderStrong}
        defaultStrokeWidth={0.6}
        hiddenParts={side === "front" ? ["hair"] : []}
        onBodyPartPress={(part) => {
          const region = part.slug ? regionForPart(part.slug, side) : null;
          if (region && onPress) onPress(region);
        }}
      />
    </View>
  );
}
