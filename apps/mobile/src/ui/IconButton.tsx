import type { ReactNode } from "react";
import { Pressable, type ViewStyle } from "react-native";
import { useColours } from "./theme";
import { radius, touch } from "./tokens";

type Props = { icon: ReactNode; label: string; onPress?: () => void; variant?: "plain" | "filled" | "accent"; size?: number; style?: ViewStyle };

/** A circular button. label is read by screen readers, since there is no visible text. */
export function IconButton({ icon, label, onPress, variant = "filled", size = touch, style }: Props) {
  const c = useColours();
  const bg = { plain: "transparent", filled: c.surface2, accent: c.accent }[variant];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={size < touch ? (touch - size) / 2 : undefined}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: radius.pill, backgroundColor: bg, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.7 }, style]}
    >
      {icon}
    </Pressable>
  );
}
