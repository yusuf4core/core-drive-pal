import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type ViewStyle } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Props = {
  label: string;
  onPress?: () => void;
  /** danger: red, for an action that can't be undone. Confirm it first. */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** Cannot be pressed yet, and its label says why ("Preparing..."). It keeps its full colour. */
  waiting?: boolean;
  style?: ViewStyle;
};

/** A pill button, 52pt high like the web app's .fc-btn. */
export function Button({ label, onPress, variant = "primary", icon, loading = false, disabled = false, waiting = false, style }: Props) {
  const c = useColours();
  const bg = { primary: c.accent, secondary: c.surface2, ghost: "transparent", danger: c.dangerSolid }[variant];
  const fg = variant === "primary" ? c.onAccent : variant === "danger" ? c.onDanger : c.text;
  const inactive = disabled || loading || waiting;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading || waiting }}
      style={({ pressed }) => [
        { minHeight: 52, paddingVertical: space.md, borderRadius: radius.pill, backgroundColor: bg, paddingHorizontal: space.xxl, alignItems: "center", justifyContent: "center" },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          {icon}
          <Text variant="bodyStrong" align="center" style={{ color: fg, flexShrink: 1 }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
