import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";
import { PressableScale } from "./PressableScale";
import { useColours } from "./theme";
import { radius, touch } from "./tokens";

type Props = { icon: ReactNode; label: string; onPress?: () => void; variant?: "plain" | "filled" | "accent"; size?: number; style?: ViewStyle };

/** A circular button. label is read by screen readers, since there is no visible text. */
export function IconButton({ icon, label, onPress, variant = "filled", size = touch, style }: Props) {
  const c = useColours();
  const bg = { plain: "transparent", filled: c.surface2, accent: c.accent }[variant];
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      visualSize={size}
      scale={0.92}
      style={[{ width: size, height: size, borderRadius: radius.pill, backgroundColor: bg, alignItems: "center", justifyContent: "center" }, style]}
    >
      {icon}
    </PressableScale>
  );
}
