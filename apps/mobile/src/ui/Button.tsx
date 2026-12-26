import type { ReactNode } from "react";
import { ActivityIndicator, View, type ViewStyle } from "react-native";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";
import { useColours } from "./theme";
import { control, disabledOpacity, radius, space } from "./tokens";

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
  /** What tapping does, or why it cannot be tapped yet, for VoiceOver and TalkBack. */
  accessibilityHint?: string;
  style?: ViewStyle;
  /** What VoiceOver says when it differs from the label, such as "Add 8 fluid ounces" for "Add 8 fl oz". */
  accessibilityLabel?: string;
  /** How far the label grows with the phone's text size, for a small control beside other content (as Text's large variants, 1.5). */
  maxFontSizeMultiplier?: number;
};

/** A pill button, 52pt high like the web app's .fc-btn. */
export function Button({ label, onPress, variant = "primary", icon, loading = false, disabled = false, waiting = false, style, accessibilityLabel, accessibilityHint, maxFontSizeMultiplier }: Props) {
  const c = useColours();
  const bg = { primary: c.accent, secondary: c.surface2, ghost: "transparent", danger: c.dangerSolid }[variant];
  const fg = variant === "primary" ? c.onAccent : variant === "danger" ? c.onDanger : c.text;
  const inactive = disabled || loading || waiting;
  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading || waiting }}
      style={[
        { minHeight: control, paddingVertical: space.md, borderRadius: radius.pill, backgroundColor: bg, paddingHorizontal: space.xxl, alignItems: "center", justifyContent: "center" },
        disabled && { opacity: disabledOpacity },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          {icon}
          <Text variant="bodyStrong" align="center" maxFontSizeMultiplier={maxFontSizeMultiplier} style={{ color: fg, flexShrink: 1 }}>{label}</Text>
        </View>
      )}
    </PressableScale>
  );
}
