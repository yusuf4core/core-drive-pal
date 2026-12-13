// The small rounded tile at the start of a Settings row, like iOS Settings. Decorative: the row's label says it all.
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";
import { fixed, useColours } from "@/ui";

export function SettingsIcon({ icon: Icon }: { icon: LucideIcon }) {
  const c = useColours();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 30, height: 30, borderRadius: 7, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
      <Icon size={18} color={fixed.white} strokeWidth={2.2} />
    </View>
  );
}
