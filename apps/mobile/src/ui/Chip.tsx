import { Pressable } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Props = { label: string; selected?: boolean; onPress?: () => void };

export function Chip({ label, selected = false, onPress }: Props) {
  const c = useColours();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        {
          minHeight: 36,
          paddingHorizontal: space.md,
          borderRadius: radius.pill,
          justifyContent: "center",
          backgroundColor: selected ? c.accentSoft : c.surface2,
          borderWidth: 1,
          borderColor: selected ? c.accentText : "transparent",
        },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text variant="label" style={{ color: selected ? c.accentText : c.text }}>{label}</Text>
    </Pressable>
  );
}
