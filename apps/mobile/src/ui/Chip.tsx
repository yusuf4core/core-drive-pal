import { Pressable } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space, touch } from "./tokens";

const CHIP_HEIGHT = 36;

type Props = { label: string; selected?: boolean; onPress?: () => void; accessibilityHint?: string };

export function Chip({ label, selected = false, onPress, accessibilityHint }: Props) {
  const c = useColours();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={{ selected }}
      accessibilityHint={accessibilityHint}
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
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text variant="label" style={{ color: selected ? c.accentText : c.text }}>{label}</Text>
    </Pressable>
  );
}
