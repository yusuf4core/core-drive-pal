import { t } from "@/lib/i18n";
import { View, type DimensionValue, type ViewStyle } from "react-native";
import Animated, { type CSSStyle } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { useColours } from "./theme";
import { radius as radii, space } from "./tokens";

const pulse = { from: { opacity: 1 }, "50%": { opacity: 0.45 }, to: { opacity: 1 } };

type BoneProps = { width?: DimensionValue; height: number; radius?: number; style?: ViewStyle };

/** A placeholder block in the shape of the content to come. A slow pulse, still with Reduce Motion. */
export function Bone({ width = "100%", height, radius = 8, style }: BoneProps) {
  const c = useColours();
  const still = useReduceMotion();
  return (
    <Animated.View
      style={
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: c.surface2,
          ...(still
            ? {}
            : {
                animationName: pulse,
                animationDuration: "1400ms",
                animationIterationCount: "infinite",
                animationTimingFunction: "ease-in-out",
              }),
          ...style,
        } as CSSStyle<ViewStyle>
      }
    />
  );
}

/** A group of placeholders, hidden from screen readers, which hear “Loading” once instead. */
export function Skeleton({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View
      accessible
      accessibilityLabel={t("screens:ui.skeleton.loading")}
      accessibilityRole="progressbar"
      style={[{ gap: space.md }, style]}
    >
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ gap: space.md }}
      >
        {children}
      </View>
    </View>
  );
}

/** A card-shaped placeholder: a surface with the card radius, for content that arrives in cards. */
export function SkeletonCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const c = useColours();
  return (
    <View
      style={[
        { backgroundColor: c.surface, borderRadius: radii.card, padding: space.xl, gap: space.md },
        style,
      ]}
    >
      {children}
    </View>
  );
}
