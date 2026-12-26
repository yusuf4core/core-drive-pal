import { Pressable, type GestureResponderEvent } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space, touch } from "./tokens";

const CHIP_HEIGHT = 36;

/**
 * accessibilityLabel: what VoiceOver says when it differs from the label, such as "8 fluid ounces" for "8 fl oz".
 * onPress gets the press event, as Pressable has always passed it (a water entry reads when it was touched).
 */
type Props = { label: string; selected?: boolean; onPress?: (e: GestureResponderEvent) => void; accessibilityHint?: string; accessibilityLabel?: string };

export function Chip({ label, selected = false, onPress, accessibilityHint, accessibilityLabel }: Props) {
  const c = useColours();
  return (
    <Pressable
      onPress={onPress}
      // Not disabled when it has no onPress: a chip only shown is text, and a disabled one is read as dimmed.
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={{ selected }}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      // 36 tall to look light in a row of filters; the touch area reaches the 48 the app uses everywhere.
      hitSlop={{ top: (touch - CHIP_HEIGHT) / 2, bottom: (touch - CHIP_HEIGHT) / 2 }}
      style={({ pressed }) => [
        {
          minHeight: CHIP_HEIGHT,
          paddingHorizontal: space.md,
          borderRadius: radius.pill,
          justifyContent: "center",
          backgroundColor: selected ? c.accentSoft : c.surface2,
          borderWidth: 1,
          borderColor: selected ? c.accentMark : "transparent",
        },
        pressed && onPress && { opacity: 0.7 },
      ]}
    >
      <Text variant="label" style={{ color: selected ? c.accentText : c.text }}>{label}</Text>
    </Pressable>
  );
}
