// The quiet line at the end of the ideas in Log food (X10, behind FEATURES.dietSetting): which diet the ideas follow,
// and Change, which opens the Diet picker as a sheet on top. Words from dietIdeasLink in core.
import { dietIdeasLink } from "@4core/core/diet";
import { Pressable } from "react-native";
import { space, Text, useColours } from "@/ui";

export function DietIdeasLink({ diet, onPress }: { diet: string | null | undefined; onPress: () => void }) {
  const c = useColours();
  const line = dietIdeasLink(diet);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${line.text} ${line.action}`}
      style={({ pressed }) => [{ minHeight: 44, justifyContent: "center", paddingHorizontal: space.xs, borderRadius: space.sm }, pressed && { backgroundColor: c.pressed }]}
    >
      <Text variant="caption" tone="muted">
        {line.text} <Text variant="caption" tone="accent">{line.action}</Text>
      </Text>
    </Pressable>
  );
}
