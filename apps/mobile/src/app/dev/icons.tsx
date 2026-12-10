// Development only: every tab icon and the + Log icon, inactive and selected, on light and dark, from the same
// PNG template images the tab bar uses. Open fourcore://dev/icons in a development build.
import { Redirect, Stack } from "expo-router";
import { Image, ScrollView, View, type ImageSourcePropType } from "react-native";
import { Text } from "@/ui";
import { palette } from "@/ui/tokens";

export const ICONS: Array<{ name: string; outline: ImageSourcePropType; filled: ImageSourcePropType }> = [
  { name: "Today", outline: require("../../../assets/icons/png/today.png"), filled: require("../../../assets/icons/png/today-filled.png") },
  { name: "Fuel", outline: require("../../../assets/icons/png/fuel.png"), filled: require("../../../assets/icons/png/fuel-filled.png") },
  { name: "Train", outline: require("../../../assets/icons/png/train.png"), filled: require("../../../assets/icons/png/train-filled.png") },
  { name: "Squad", outline: require("../../../assets/icons/png/squad.png"), filled: require("../../../assets/icons/png/squad-filled.png") },
];
const PLUS: ImageSourcePropType = require("../../../assets/icons/png/plus.png");

// Close to the system tab bar's unselected grey in each mode.
const INACTIVE = { light: "#8a8a8e", dark: "#98989f" };

function Panel({ mode }: { mode: "light" | "dark" }) {
  const p = palette[mode];
  const row = (label: string, selected: boolean) => (
    <View style={{ gap: 6 }}>
      <Text variant="caption" style={{ color: p.textMuted }}>{label}</Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        {ICONS.map((icon) => (
          <View key={icon.name} style={{ alignItems: "center", gap: 4, width: 52 }}>
            <Image source={selected ? icon.filled : icon.outline} style={{ width: 25, height: 25, tintColor: selected ? p.accentText : INACTIVE[mode] }} />
            <Text variant="caption" style={{ color: selected ? p.accentText : INACTIVE[mode], fontSize: 10 }}>{icon.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, borderRadius: 20, padding: 14, gap: 16 }}>
      <Text variant="subheading" style={{ color: p.text }}>{mode === "light" ? "Light" : "Dark"}</Text>
      {row("Inactive", false)}
      {row("Selected", true)}
      <View style={{ gap: 6 }}>
        <Text variant="caption" style={{ color: p.textMuted }}>+ Log</Text>
        <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: p.surface, borderWidth: 1, borderColor: p.border }}>
            <Image source={PLUS} style={{ width: 28, height: 28, tintColor: p.accentText }} />
          </View>
          <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: p.accent }}>
            <Image source={PLUS} style={{ width: 28, height: 28, tintColor: "#ffffff" }} />
          </View>
        </View>
      </View>
    </View>
  );
}

export default function IconPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, paddingTop: 70, gap: 12 }} style={{ backgroundColor: "#7a7a7a" }}>
      <Stack.Screen options={{ headerShown: false }} />
      <Panel mode="light" />
      <Panel mode="dark" />
      <Text variant="caption" style={{ color: "#ffffff", textAlign: "center" }}>Large, at 3x</Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {(["light", "dark"] as const).map((mode) => (
          <View key={mode} style={{ flex: 1, backgroundColor: palette[mode].bg, borderRadius: 20, padding: 12, flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            {ICONS.map((icon) => (
              <View key={icon.name} style={{ gap: 6 }}>
                <Image source={icon.outline} style={{ width: 34, height: 34, tintColor: INACTIVE[mode] }} />
                <Image source={icon.filled} style={{ width: 34, height: 34, tintColor: palette[mode].accentText }} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
