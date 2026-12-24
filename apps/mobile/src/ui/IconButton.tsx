import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";
import { PressableScale } from "./PressableScale";
import { useColours } from "./theme";
import { radius, touch } from "./tokens";

type Props = {
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  variant?: "plain" | "filled" | "accent";
  size?: number;
  style?: ViewStyle;
  /** An on/off control (show password): read as a switch, on or off, with a label that stays the same. */
  toggled?: boolean;
};

/** A circular button. label is read by screen readers, since there is no visible text. Disabled ones are faded. */
export function IconButton({ icon, label, onPress, disabled = false, variant = "filled", size = touch, style, toggled }: Props) {
  const c = useColours();
  const bg = { plain: "transparent", filled: c.surface2, accent: c.accent }[variant];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={toggled === undefined ? "button" : "switch"}
      accessibilityState={toggled === undefined ? { disabled } : { disabled, checked: toggled }}
      accessibilityLabel={label}
      visualSize={size}
      scale={0.92}
      style={[{ width: size, height: size, borderRadius: radius.pill, backgroundColor: bg, alignItems: "center", justifyContent: "center" }, style, disabled ? { opacity: 0.35 } : null]}
    >
      {icon}
    </PressableScale>
  );
}
