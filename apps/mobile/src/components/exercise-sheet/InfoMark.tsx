// A small info mark after an exercise's name, in the muted colour, showing the name opens its sheet
// (FEATURES.exerciseSheet). Drawn inside the name's own Text, so it follows the last word and the line is no taller.
// The name's button already says what it does to a screen reader, so the mark is hidden from it.
import { Info } from "lucide-react-native";
import { View } from "react-native";
import { Text } from "@/ui/Text";
import { useColours } from "@/ui/theme";

export function InfoMark({ size = 15 }: { size?: number }) {
  const c = useColours();
  return (
    <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {" "}
      <View testID="info-mark" style={{ width: size, height: size, transform: [{ translateY: 2 }] }}>
        <Info size={size} color={c.textMuted} strokeWidth={2} />
      </View>
    </Text>
  );
}
