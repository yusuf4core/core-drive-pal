// The body diagram, from react-native-body-highlighter (MIT, see THIRD_PARTY_NOTICES.md), in 4Core colours.
// Colours come from packages/core/src/muscle-colours.ts; regions without a level stay grey. Tapping a part picks it.
import { MUSCLE_SHADES } from "@4core/core/muscle-colours";
import { partForRegion, regionForPart } from "@4core/core/muscle-map";
import type { MuscleRegion } from "@4core/core/muscle-regions";
import Body, { type ExtendedBodyPart, type Slug } from "react-native-body-highlighter";
import { View } from "react-native";
// From the theme itself, not "@/ui", so a component test can draw the map (tests/README.md).
import { useColours, useScheme } from "@/ui/theme";

export type Shade = { region: MuscleRegion; color: string };

type Props = {
  side: "front" | "back";
  gender: "male" | "female";
  shades: Shade[];
  /** Grey everything, for a map with not enough data yet. */
  muted?: boolean;
  /** Outlined, to show which muscle was tapped. */
  selected?: MuscleRegion | null;
  onPress?: (region: MuscleRegion) => void;
  scale?: number;
};

// "hair" too: the diagram's own hair fill is a dark charcoal, which on the back view read as a worked muscle.
export const ALL_PARTS: Slug[] = ["abs", "adductors", "ankles", "biceps", "calves", "chest", "deltoids", "feet", "forearm", "gluteal", "hair", "hamstring", "hands", "head", "knees", "lower-back", "neck", "obliques", "quadriceps", "tibialis", "trapezius", "triceps", "upper-back"];

export function MuscleBody({ side, gender, shades, muted = false, selected = null, onPress, scale = 1.1 }: Props) {
  const c = useColours();
  const empty = MUSCLE_SHADES[useScheme()].empty;
  const outline = { stroke: c.text, strokeWidth: 8 };
  const shown = muted ? [] : shades;
  const all = selected && !shown.some((s) => s.region === selected) ? [...shown, { region: selected, color: empty }] : shown;
  const data: ExtendedBodyPart[] = all.flatMap(({ region, color }) => {
    const p = partForRegion(region);
    if (!p || (p.side !== "both" && p.side !== side)) return [];
    // `styles` wins over `color`, so a picked muscle needs both in one place.
    return [{ slug: p.part as Slug, color, ...(region === selected ? { styles: { fill: color, ...outline } } : {}) }];
  });
  // The diagram has colours of its own for every part, which would read as a level. Parts with none get the empty one.
  for (const slug of ALL_PARTS) if (!data.some((d) => d.slug === slug)) data.push({ slug, color: empty });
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
