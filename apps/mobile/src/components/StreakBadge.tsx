import { Flame } from "lucide-react-native";
import { View } from "react-native";
import { radius, space, Text, useColours } from "@/ui";

/** The streak as number then flame. */
export function StreakBadge({ days }: { days: number }) {
  const c = useColours();
  const active = days > 0;
  return (
    <View
      accessible
      accessibilityLabel={`${days} day streak`}
      style={{ flexDirection: "row", alignItems: "center", gap: space.xs, height: 44, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: c.surface }}
    >
      <Text variant="data" style={{ fontSize: 18 }}>{days}</Text>
      <Flame size={20} color={active ? c.core.energy : c.textMuted} fill={active ? c.core.energy : "transparent"} />
    </View>
  );
}
