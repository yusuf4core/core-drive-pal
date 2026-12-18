import { t } from "@/lib/i18n";
import { Flame } from "lucide-react-native";
import { View } from "react-native";
import { radius, space, Text, useColours } from "@/ui";

/** The streak as number then flame. In a native header the system glass is its background. */
export function StreakBadge({ days, bare = false }: { days: number; bare?: boolean }) {
  const c = useColours();
  const active = days > 0;
  return (
    <View
      accessible={!bare}
      accessibilityLabel={t("screens:components.streakBadge.dayStreak", { days })}
      style={{ flexDirection: "row", alignItems: "center", gap: space.xs, height: 44, paddingHorizontal: bare ? space.sm : space.md, borderRadius: radius.pill, backgroundColor: bare ? "transparent" : c.surface }}
    >
      <Text variant="data" maxFontSizeMultiplier={bare ? 1.2 : undefined} style={{ fontSize: 18 }}>{days}</Text>
      <Flame size={20} color={active ? c.core.energy : c.textMuted} fill={active ? c.core.energy : "transparent"} />
    </View>
  );
}
