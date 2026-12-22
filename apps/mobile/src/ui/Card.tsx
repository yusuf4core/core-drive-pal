import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { PressableScale } from "./PressableScale";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Props = { children: ReactNode; onPress?: () => void; style?: ViewStyle; accessibilityLabel?: string; accessibilityHint?: string };

export function Card({ children, onPress, style, accessibilityLabel, accessibilityHint }: Props) {
  const c = useColours();
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.card, padding: space.xl, gap: space.md };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} scale={0.98} style={[base, style]}>
      {children}
    </PressableScale>
  );
}
